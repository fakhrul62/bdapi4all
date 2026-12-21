#!/usr/bin/env bash
# OCR a PDF into per-page TSV (word boxes) and plain text with Tesseract (Bengali + English).
# Usage: scripts/ocr/ocr-pdf.sh <pdf> <out-dir> [first-page] [last-page]
set -euo pipefail
pdf="$1"; out="$2"; first="${3:-1}"; last="${4:-}"
mkdir -p "$out"
if [ -n "$last" ]; then range=(-f "$first" -l "$last"); else range=(-f "$first"); fi
pdftoppm -r 300 -gray "${range[@]}" -png "$pdf" "$out/page"
for image in "$out"/page-*.png; do
  base="${image%.png}"
  tesseract "$image" "$base" -l ben+eng --psm 6 tsv txt >/dev/null 2>&1
done
rm -f "$out"/page-*.png
