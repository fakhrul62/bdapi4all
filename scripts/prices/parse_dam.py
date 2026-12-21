"""
Parse a Department of Agricultural Marketing (DAM) weekly "Dhaka city retail
prices" PDF (Nikosh font, no Unicode map) into structured prices.

Usage: python scripts/prices/parse_dam.py <report.pdf> <Nikosh.ttf> <out.json>
"""
import json
import os
import re
import sys

from pypdf import PdfReader

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "rivers"))
from decode_pdf import glyph_map  # noqa: E402
from parse_rivers import to_text  # noqa: E402

BN = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
NUM = r"-?[০-৯]+(?:\.[০-৯]+)?"


def page_lines(page, mapping, reph_ids):
    fonts = {name: ref.get_object() for name, ref in page["/Resources"]["/Font"].items()}
    glyphs = []
    state = {"font": None}

    def before(op, args, cm, tm):
        if op == b"Tf":
            state["font"] = args[0]
        if op not in (b"Tj", b"TJ"):
            return
        items = args[0] if op == b"TJ" else [args[0]]
        raw = b"".join(getattr(item, "original_bytes", b"") for item in items if not isinstance(item, (int, float)))
        font = fonts.get(state["font"])
        x = cm[4] + tm[4] * cm[0]
        y = cm[5] + tm[5] * cm[3]
        if font is not None and font.get("/Subtype") == "/Type0":
            for k in range(0, len(raw) - 1, 2):
                code = int.from_bytes(raw[k:k + 2], "big")
                glyphs.append((x + k * 0.01, y, mapping.get(code, " "), code in reph_ids))
        else:
            glyphs.append((x, y, raw.decode("cp1252", errors="replace"), False))

    page.extract_text(visitor_operand_before=before)
    lines = []
    for x, y, unit, is_reph in sorted((g for g in glyphs if not g[3]), key=lambda g: -g[1]):
        if lines and abs(lines[-1]["y"] - y) <= 1.5:
            lines[-1]["glyphs"].append((x, unit, is_reph))
        else:
            lines.append({"y": y, "glyphs": [(x, unit, is_reph)]})
    # A reph is drawn above its syllable: attach it to the nearest line at or below it.
    for x, y, unit, is_reph in (g for g in glyphs if g[3]):
        below = [line for line in lines if line["y"] <= y + 0.5]
        if below:
            max(below, key=lambda line: line["y"])["glyphs"].append((x, unit, True))
    out = []
    for line in lines:
        # Decode the whole line at once (so syllables split across a gap stay intact);
        # mark wide gaps with a separator space between cells.
        glyph_list = sorted(line["glyphs"])
        with_gaps, last_x = [], None
        for g in glyph_list:
            if last_x is not None and not g[2] and g[0] - last_x > 12:
                with_gaps.append((last_x + 0.001, "  ", False))
            with_gaps.append(g)
            if not g[2]:
                last_x = g[0]
        out.append([to_text(with_gaps)])
    return out


def parse_report(pdf_path, mapping, reph_ids):
    reader = PdfReader(pdf_path)
    items = []
    report_date = None
    for page in reader.pages:
        unit = None
        for cells in page_lines(page, mapping, reph_ids):
            text = re.sub(r"\s+", " ", " ".join(c for c in cells if c)).strip()
            if report_date is None:
                found = re.search(r"\(([০-৯]{2}/[০-৯]{2}/[০-৯]{4})\)", text)
                if found:
                    day, month, year = found.group(1).translate(BN).split("/")
                    report_date = f"{year}-{month}-{day}"
            count = re.fullmatch(r"(?:প্রতি\s+)?([০-৯]+টি)", text)
            if count:
                unit = "প্রতি " + count.group(1)  # eggs are priced per 4 (one hali)
                continue
            if re.fullmatch(r"প্রতি\s+\S+(?:\s\S+)?", text):
                unit = text  # the unit is printed just above its row
                continue
            # serial, name, then 7 numbers: now, last week, %, last month, %, last year, %
            match = re.match(rf"^([০-৯]{{1,3}})\s+(.+?)\s+((?:{NUM}\s+){{6}}{NUM})$", text)
            if not match:
                continue
            values = [float(v.translate(BN)) for v in match.group(3).split()]
            items.append({
                "serial": int(match.group(1).translate(BN)),
                "name_bn": re.sub(r"\s*-\s*", "-", match.group(2)).strip(),
                "unit_bn": unit,
                "price_bdt": values[0],
                "last_week_bdt": values[1],
                "change_vs_last_week_percent": values[2],
                "last_month_bdt": values[3],
                "change_vs_last_month_percent": values[4],
                "last_year_bdt": values[5],
                "change_vs_last_year_percent": values[6],
            })
            unit = None
    return {"report_date": report_date, "items": items}


def main():
    pdf_path, font_path, out_path = sys.argv[1:4]
    mapping, reph_ids = glyph_map(font_path, with_roles=True)
    report = parse_report(pdf_path, mapping, reph_ids)
    json.dump(report, open(out_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{report['report_date']}: {len(report['items'])} items")


if __name__ == "__main__":
    main()
