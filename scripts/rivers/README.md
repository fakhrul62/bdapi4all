# Official river list import

The Ministry of Water Resources publishes the river list as a PDF set in the Nikosh
font with no Unicode mapping, so copying text from it gives scrambled Bengali.
These scripts decode it exactly (no OCR):

1. `decode_pdf.py` maps every glyph id back to characters using the full Nikosh
   font's `cmap` and GSUB tables (conjuncts, below-base and reph forms).
2. `parse_rivers.py` restores logical order (pre-base vowels, split ো/ৌ, reph),
   splits the table into columns by the header positions, and joins wrapped lines.

```sh
pip install pypdf fonttools
# Nikosh.ttf: the free government Bangla font (same build as embedded in the PDF)
python scripts/rivers/parse_rivers.py rivers.pdf Nikosh.ttf rivers-rows.json
```

The published dataset is `data/reference/river-registry.json`. When a new list is
published, rerun the parser and check that every division and district validates.
