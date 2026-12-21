"""
Decode the Ministry of Water Resources river list PDF (Nikosh font, Identity-H, no
ToUnicode) into Unicode text, using the full Nikosh font's cmap and GSUB rules to
map every glyph (including conjuncts) back to characters, then undoing Bengali
visual reordering (pre-base vowel signs, split o/au vowels, reph).

Usage: python scripts/rivers/decode_pdf.py <rivers.pdf> <Nikosh.ttf> <out.json>
Output: [{"page": n, "y": y, "cells": [[x, text], ...]}, ...] one entry per text line.
"""
import json
import sys

from fontTools.ttLib import TTFont
from pypdf import PdfReader

PRE_BASE = {"\u09bf", "\u09c7", "\u09c8"}
VIRAMA = "\u09cd"


REPH_LOOKUP_FEATURES = {"rphf"}
BELOW_FEATURES = {"blwf", "pstf"}


def glyph_map(font_path, with_roles=False):
    """gid -> Unicode text (logical order inside the glyph). With with_roles, also the
    set of reph glyph ids (drawn after the syllable they logically precede)."""
    font = TTFont(font_path)
    order = font.getGlyphOrder()
    gid = {name: i for i, name in enumerate(order)}
    text = {}
    for code, name in font.getBestCmap().items():
        text.setdefault(gid[name], chr(code))
    table = font["GSUB"].table
    lookup_features = {}
    for record in table.FeatureList.FeatureRecord:
        for index in record.Feature.LookupListIndex:
            lookup_features.setdefault(index, set()).add(record.FeatureTag)
    reph = set()
    for _ in range(10):  # substitutions chain: iterate to a fixed point
        changed = False
        for index, lookup in enumerate(table.LookupList.Lookup):
            features = lookup_features.get(index, set())
            for sub in lookup.SubTable:
                if sub.LookupType == 7:
                    sub = sub.ExtSubTable
                kind = type(sub).__name__
                if kind == "LigatureSubst":
                    for first, ligatures in sub.ligatures.items():
                        for lig in ligatures:
                            parts = [first, *lig.Component]
                            target = gid[lig.LigGlyph]
                            if target in text or not all(gid[p] in text for p in parts):
                                continue
                            value = "".join(text[gid[p]] for p in parts)
                            if features & BELOW_FEATURES and value.endswith(VIRAMA) and len(value) == 2:
                                value = VIRAMA + value[0]  # below/post-base form: logically "্X"
                            if features & REPH_LOOKUP_FEATURES:
                                reph.add(target)
                            text[target] = value
                            changed = True
                elif kind == "SingleSubst":
                    for src, dst in sub.mapping.items():
                        if gid[src] in text and gid[dst] not in text:
                            text[gid[dst]] = text[gid[src]]
                            if gid[src] in reph:
                                reph.add(gid[dst])
                            changed = True
        if not changed:
            break
    return (text, reph) if with_roles else text


def is_consonant(ch):
    return "\u0995" <= ch <= "\u09b9" or ch in "\u09dc\u09dd\u09df\u09ce"


def reorder(units):
    """Turn glyph-order units (each a decoded string) into logical Unicode order."""
    out = []
    i = 0
    while i < len(units):
        unit = units[i]
        if unit in PRE_BASE and i + 1 < len(units):
            # Collect the following consonant cluster: C (virama C)* plus nukta.
            j = i + 1
            cluster = ""
            while j < len(units):
                piece = units[j]
                if not cluster:
                    if not piece or not is_consonant(piece[0]):
                        break
                    cluster += piece
                    j += 1
                    continue
                if cluster.endswith(VIRAMA) and piece and is_consonant(piece[0]):
                    cluster += piece
                    j += 1
                    continue
                if piece == "\u09bc":
                    cluster += piece
                    j += 1
                    continue
                break
            if not cluster:
                out.append(unit)
                i += 1
                continue
            vowel = unit
            if unit == "\u09c7" and j < len(units) and units[j] == "\u09be":
                vowel, j = "\u09cb", j + 1
            elif unit == "\u09c7" and j < len(units) and units[j] == "\u09d7":
                vowel, j = "\u09cc", j + 1
            out.append(cluster + vowel)
            i = j
            continue
        if unit == "\u09b0\u09cd" and out:
            # Reph is drawn after the syllable it belongs in front of.
            out.insert(len(out) - 1, unit)
            i += 1
            continue
        out.append(unit)
        i += 1
    return "".join(out)


def main():
    pdf_path, font_path, out_path = sys.argv[1:4]
    mapping = glyph_map(font_path)
    reader = PdfReader(pdf_path)
    lines = []
    unknown = 0
    for number, page in enumerate(reader.pages, start=1):
        fonts = {name: ref.get_object() for name, ref in page["/Resources"]["/Font"].items()}
        runs = []
        state = {"font": None}

        def before(op, args, cm, tm):
            nonlocal unknown
            if op == b"Tf":
                state["font"] = args[0]
            if op not in (b"Tj", b"TJ"):
                return
            items = args[0] if op == b"TJ" else [args[0]]
            raw = b"".join(getattr(item, "original_bytes", b"") if not isinstance(item, (int, float)) else b"" for item in items)
            font = fonts.get(state["font"])
            if font is not None and font.get("/Subtype") == "/Type0":
                units = []
                for k in range(0, len(raw) - 1, 2):
                    g = int.from_bytes(raw[k:k + 2], "big")
                    if g not in mapping:
                        unknown += 1
                    units.append(mapping.get(g, "\ufffd"))
                text = reorder(units)
            else:
                text = raw.decode("cp1252", errors="replace")
            x = cm[4] + tm[4] * cm[0]
            y = cm[5] + tm[5] * cm[3]
            runs.append((round(y, 1), x, text))

        page.extract_text(visitor_operand_before=before)
        by_line = {}
        for y, x, text in runs:
            by_line.setdefault(y, []).append([round(x, 1), text])
        for y in sorted(by_line, reverse=True):
            lines.append({"page": number, "y": y, "cells": sorted(by_line[y])})
    json.dump(lines, open(out_path, "w", encoding="utf-8"), ensure_ascii=False)
    print(f"{len(lines)} lines, {unknown} glyphs without a mapping")


if __name__ == "__main__":
    main()
