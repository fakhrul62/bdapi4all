"""
Table OCR: detect a scanned/printed table's grid, erase the grid lines, OCR the
clean page once with Tesseract (TSV word boxes), then put every word in the grid
cell that contains it. Writes <out>/<page>.json = {"rows": [[cell text, ...], ...]}.

Usage: python scripts/ocr/table_ocr.py <pdf> <out-dir> [dpi]
Requires: poppler-utils, tesseract-ocr(-ben), opencv-python-headless, numpy.
"""
import csv
import json
import os
import subprocess
import sys
import tempfile

import cv2
import numpy as np


def line_positions(mask, axis, min_gap=8):
    """Centre positions of grid lines along one axis from a line mask."""
    profile = mask.sum(axis=axis)
    threshold = profile.max() * 0.3 if profile.max() else 0
    idx = np.where(profile > threshold)[0]
    positions, group = [], []
    for i in idx:
        if group and i - group[-1] > min_gap:
            positions.append(int(np.mean(group)))
            group = []
        group.append(i)
    if group:
        positions.append(int(np.mean(group)))
    return positions


def process_page(image_path, out_json):
    gray = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
    binary = cv2.adaptiveThreshold(~gray, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY, 15, -2)
    h, w = binary.shape
    horizontal = cv2.morphologyEx(binary, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (max(40, w // 30), 1)))
    vertical = cv2.morphologyEx(binary, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, max(40, h // 40))))
    rows_y = line_positions(horizontal, axis=1)
    cols_x = line_positions(vertical, axis=0)

    # Erase grid lines so they do not become OCR noise.
    grid = cv2.dilate(cv2.bitwise_or(horizontal, vertical), np.ones((5, 5), np.uint8))
    clean = gray.copy()
    clean[grid > 0] = 255

    with tempfile.TemporaryDirectory() as tmp:
        clean_path = os.path.join(tmp, "clean.png")
        cv2.imwrite(clean_path, clean)
        base = os.path.join(tmp, "ocr")
        subprocess.run(["tesseract", clean_path, base, "-l", "ben+eng", "--psm", "6", "tsv"], check=True, capture_output=True)
        with open(base + ".tsv", encoding="utf-8") as handle:
            words = [r for r in csv.DictReader(handle, delimiter="\t", quoting=csv.QUOTE_NONE) if r.get("text", "").strip() and float(r.get("conf", -1)) > 10]

    def index(value, bounds):
        for i in range(len(bounds) - 1):
            if bounds[i] <= value < bounds[i + 1]:
                return i
        return None

    cells = {}
    for word in words:
        cx = int(word["left"]) + int(word["width"]) / 2
        cy = int(word["top"]) + int(word["height"]) / 2
        r, c = index(cy, rows_y), index(cx, cols_x)
        if r is None or c is None:
            continue
        cells.setdefault((r, c), []).append((int(word["line_num"]) + int(word["block_num"]) * 1000 + int(word["par_num"]) * 100, int(word["left"]), word["text"]))

    table = []
    for r in range(max(0, len(rows_y) - 1)):
        row = []
        for c in range(max(0, len(cols_x) - 1)):
            parts = sorted(cells.get((r, c), []), key=lambda p: (round(p[0]), p[1]))
            row.append(" ".join(text for _, _, text in parts).strip())
        if any(row):
            table.append(row)
    with open(out_json, "w", encoding="utf-8") as handle:
        json.dump({"columns": len(cols_x) - 1, "rows": table}, handle, ensure_ascii=False)


def main():
    pdf, out = sys.argv[1], sys.argv[2]
    dpi = sys.argv[3] if len(sys.argv) > 3 else "300"
    os.makedirs(out, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftoppm", "-r", dpi, "-gray", "-png", pdf, os.path.join(tmp, "page")], check=True)
        pages = sorted(name for name in os.listdir(tmp) if name.endswith(".png"))
        for number, name in enumerate(pages, start=1):
            process_page(os.path.join(tmp, name), os.path.join(out, f"page-{number:03d}.json"))
            print(f"page {number}/{len(pages)}", flush=True)


if __name__ == "__main__":
    main()
