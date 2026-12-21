"""
Build the river table from the Ministry of Water Resources PDF.
Usage: python scripts/rivers/parse_rivers.py <rivers.pdf> <Nikosh.ttf> <out.json>
"""
import json
import re
import sys

from pypdf import PdfReader

sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from decode_pdf import PRE_BASE, VIRAMA, glyph_map, is_consonant  # noqa: E402

PHALA = set("রবযমনল")
BN_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
HEADERS = ["ক্রম", "নদ-নদীর নাম", "বিভাগের নাম", "জেলার নাম", "উপজেলার নাম", "উৎস মুখ", "পতন মুখ", "দৈর্ঘ্য", "স্থানীয় নাম"]


VOWEL_SIGNS = set(chr(c) for c in range(0x09BE, 0x09CD)) | {"\u09d7", "\u0981", "\u0982", "\u0983"}


def split_prebase(unit):
    """A fused glyph like 'িট' (i-kar drawn with the next consonant) -> ('ি', 'ট')."""
    if len(unit) > 1 and unit[0] in PRE_BASE and is_consonant(unit[1]):
        return [unit[0], unit[1:]]
    return [unit]


def to_text(glyphs):
    """glyphs: [(x, unit, is_reph)] for one cell line -> logical Unicode text."""
    units = []
    unit_x = []
    reph_x = []
    for x, unit, is_reph in sorted(glyphs, key=lambda g: g[0]):
        if is_reph:
            reph_x.append(x)
            continue
        for piece in split_prebase(unit):
            units.append(piece)
            unit_x.append(x)
    # A reph is drawn at the right edge of its syllable, which can tie with the next glyph.
    reph_at = [sum(1 for ux in unit_x if ux < rx - 1.5) for rx in reph_x]
    # Insert each reph before the syllable drawn just before it.
    for position in sorted(reph_at, reverse=True):
        k = position - 1
        while k > 0 and (units[k] in VOWEL_SIGNS or units[k].startswith(VIRAMA) or units[k] == "\u09bc"):
            k -= 1
        while k > 0 and units[k - 1].endswith(VIRAMA):
            k -= 1
        # A pre-base vowel drawn before the syllable belongs after the reph too.
        if k > 0 and units[k - 1] in PRE_BASE:
            k -= 1
        units.insert(max(k, 0), "\u09b0\u09cd")
    out = []
    i = 0
    while i < len(units):
        unit = units[i]
        if unit in PRE_BASE:
            j = i + 1
            cluster = ""
            # A reph can sit between the pre-base vowel and its consonant.
            while j < len(units):
                piece = units[j]
                starts_cons = bool(piece) and is_consonant(piece[0])
                if not cluster and piece == "\u09b0\u09cd":
                    cluster += piece
                elif (not cluster or cluster.endswith("\u09b0\u09cd")) and starts_cons:
                    cluster += piece
                elif cluster and (piece.startswith(VIRAMA) or (cluster.endswith(VIRAMA) and starts_cons) or piece == "\u09bc"):
                    cluster += piece
                else:
                    break
                j += 1
            if cluster and not cluster.endswith("\u09b0\u09cd"):
                vowel = unit
                if unit == "\u09c7" and j < len(units) and units[j] == "\u09be":
                    vowel, j = "\u09cb", j + 1
                elif unit == "\u09c7" and j < len(units) and units[j] == "\u09d7":
                    vowel, j = "\u09cc", j + 1
                out.append(cluster + vowel)
                i = j
                continue
        out.append(unit)
        i += 1
    text = "".join(out).replace("\u09cd\u09b0\u09cd\u09b0", "\u09cd\u09b0")
    text = re.sub("\u0981([\u09be-\u09cc\u09d7])", "\\1\u0981", text)  # candrabindu after vowel signs
    # Use the precomposed letters common in Bangladeshi text (য়, ড়, ঢ়).
    text = text.replace("\u09af\u09bc", "\u09df").replace("\u09a1\u09bc", "\u09dc").replace("\u09a2\u09bc", "\u09dd")
    return re.sub(r"\s+", " ", text).strip()


def main():
    pdf_path, font_path, out_path = sys.argv[1:4]
    mapping, reph_ids = glyph_map(font_path, with_roles=True)
    reader = PdfReader(pdf_path)
    rows = []
    for page_number, page in enumerate(reader.pages, start=1):
        fonts = {name: ref.get_object() for name, ref in page["/Resources"]["/Font"].items()}
        glyphs = []
        state = {"font": None}

        def before(op, args, cm, tm):
            if op == b"Tf":
                state["font"] = args[0]
            if op not in (b"Tj", b"TJ"):
                return
            items = args[0] if op == b"TJ" else [args[0]]
            raw = b"".join(getattr(item, "original_bytes", b"") if not isinstance(item, (int, float)) else b"" for item in items)
            font = fonts.get(state["font"])
            x = cm[4] + tm[4] * cm[0]
            y = cm[5] + tm[5] * cm[3]
            if font is not None and font.get("/Subtype") == "/Type0":
                for k in range(0, len(raw) - 1, 2):
                    code = int.from_bytes(raw[k:k + 2], "big")
                    glyphs.append([x + k, y, mapping.get(code, "\ufffd"), code in reph_ids])
            else:
                glyphs.append([x, y, raw.decode("cp1252", errors="replace"), False])

        page.extract_text(visitor_operand_before=before)
        # Group into visual lines; a lone reph is drawn ~0.2pt above its line.
        lines = []
        for x, y, unit, is_reph in sorted(glyphs, key=lambda g: -g[1]):
            if lines and abs(lines[-1]["y"] - y) <= 1.0:
                lines[-1]["glyphs"].append((x, unit, is_reph))
            else:
                lines.append({"y": y, "glyphs": [(x, unit, is_reph)]})
        # Column edges from the header line.
        header = next((line for line in lines if "ক্রম" in to_text(line["glyphs"]) and "নাম" in to_text(line["glyphs"])), None)
        if header is None:
            continue
        edges = []
        head_glyphs = sorted(header["glyphs"])
        text_so_far = ""
        for title in HEADERS:
            first = None
            for x, unit, _ in head_glyphs:
                pass
            edges.append(None)
        # Find header column starts by gaps between words in the header line.
        xs = sorted(x for x, unit, _ in header["glyphs"] if unit.strip())
        starts = [xs[0]] + [b for a, b in zip(xs, xs[1:]) if b - a > 18]
        edges = starts[:len(HEADERS)]
        for line in lines:
            if line is header or line["y"] >= header["y"]:
                continue
            cells = [[] for _ in edges]
            for x, unit, is_reph in line["glyphs"]:
                col = max(k for k, edge in enumerate(edges) if x >= edge - 6) if x >= edges[0] - 6 else 0
                cells[col].append((x, unit, is_reph))
            values = [to_text(cell) for cell in cells]

            serial = values[0].translate(BN_DIGITS)
            if re.fullmatch(r"\d{1,4}", serial):
                rows.append({"serial": int(serial), "page": page_number, "cells": values})
            elif rows and any(values):
                for k, value in enumerate(values):
                    if value:
                        rows[-1]["cells"][k] = (rows[-1]["cells"][k] + " " + value).strip()
    for row in rows:
        cells = row["cells"] + [""] * (9 - len(row["cells"]))
        # Length and local names can share one detected column; drop page footers ("12/53").
        tail = re.sub(r"\b\d+/\d+\b", "", " ".join(c for c in cells[7:] if c)).strip()
        match = re.match(r"^([০-৯]+(?:\.[০-৯]+)?)\s*(.*)$", tail)
        row["cells"] = cells[:7] + ([match.group(1), match.group(2).strip()] if match else ["", tail])
    json.dump(rows, open(out_path, "w", encoding="utf-8"), ensure_ascii=False)
    print(f"{len(rows)} rows; serials {min(r['serial'] for r in rows)}..{max(r['serial'] for r in rows)}")


if __name__ == "__main__":
    main()
