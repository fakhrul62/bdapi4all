"""Download and normalize the public DGHS facility registry report to JSONL.

Only facility names, types, public/private status, and administrative areas are
retained. The report's contact fields are deliberately not requested.
"""

import json
import re
import sys
import tempfile
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path


REPORT_URL = (
    "https://hris.mohfw.gov.bd/public/facility-registry/reports/organization-list"
    "?columns_csv=id%2Cname%2Cname_bn%2Ccode%2Cfacility_type_name%2Cdivision_name"
    "%2Cdistrict_name%2Cupazila_name%2Cis_private&is_active=1&submit=Run&ret=excel"
)
SOURCE_URL = "https://hrm.dghs.gov.bd/index.php/public/facility-registry"
NAMESPACE = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
FACILITY_TYPE = re.compile(
    r"hospital|clinic|health (?:care )?cent(?:er|re)|health sub cent(?:er|re)|"
    r"health & family welfare|blood bank|dispensary|family planning|private practice",
    re.IGNORECASE,
)


def column_index(reference):
    index = 0
    for char in re.sub(r"[^A-Z]", "", reference.upper()):
        index = index * 26 + ord(char) - ord("A") + 1
    return index - 1


def main():
    target = Path(sys.argv[1] if len(sys.argv) > 1 else "data/health-facilities.jsonl")
    target.parent.mkdir(parents=True, exist_ok=True)
    request = urllib.request.Request(REPORT_URL, headers={"User-Agent": "BDApi4All-data-import/1.0"})

    with tempfile.NamedTemporaryFile(suffix=".xlsx", delete=False) as temporary:
        temp_path = Path(temporary.name)
    try:
        with urllib.request.urlopen(request, timeout=60) as response, temp_path.open("wb") as output:
            if response.status != 200:
                raise RuntimeError(f"Registry export returned HTTP {response.status}")
            total = 0
            while chunk := response.read(1024 * 1024):
                total += len(chunk)
                if total > 20 * 1024 * 1024:
                    raise RuntimeError("Registry export exceeded the 20 MB safety limit")
                output.write(chunk)

        with zipfile.ZipFile(temp_path) as workbook:
            if "xl/worksheets/sheet1.xml" not in workbook.namelist():
                raise RuntimeError("Unexpected workbook: first worksheet is missing")
            shared_strings = []
            if "xl/sharedStrings.xml" in workbook.namelist():
                string_root = ET.fromstring(workbook.read("xl/sharedStrings.xml"))
                shared_strings = [
                    "".join(node.text or "" for node in item.findall(".//m:t", NAMESPACE))
                    for item in string_root.findall("m:si", NAMESPACE)
                ]
            sheet = ET.fromstring(workbook.read("xl/worksheets/sheet1.xml"))

        row_count = 0
        written = 0
        seen_codes = set()
        with target.open("w", encoding="utf-8", newline="") as output:
            for row in sheet.findall(".//m:sheetData/m:row", NAMESPACE):
                values = {}
                for cell in row.findall("m:c", NAMESPACE):
                    value_node = cell.find("m:v", NAMESPACE)
                    value = value_node.text if value_node is not None else ""
                    if cell.attrib.get("t") == "s" and value:
                        value = shared_strings[int(value)]
                    values[column_index(cell.attrib["r"])] = value.strip()
                if row_count == 0:
                    row_count += 1
                    continue
                row_count += 1
                if len(values) < 9:
                    continue
                name_en, name_bn, code, facility_type = (values.get(i, "") for i in (1, 2, 3, 4))
                if not code or not name_en or not FACILITY_TYPE.search(facility_type):
                    continue
                if code in seen_codes:
                    raise RuntimeError(f"Duplicate registry code {code}; export was not imported")
                seen_codes.add(code)
                private_value = values.get(8, "").lower()
                record = {
                    "facility_code": code,
                    "name_en": name_en,
                    "name_bn": name_bn,
                    "facility_type": facility_type,
                    "division_name": values.get(5) or None,
                    "district_name": values.get(6) or None,
                    "upazila_name": values.get(7) or None,
                    "is_private": private_value in {"1", "true", "yes"},
                    "source_url": SOURCE_URL,
                }
                output.write(json.dumps(record, ensure_ascii=False) + "\n")
                written += 1

        if row_count < 100 or written < 100:
            target.unlink(missing_ok=True)
            raise RuntimeError(f"Registry export looked incomplete ({row_count - 1} rows, {written} facilities)")
        print(f"Normalized {written} facilities from {row_count - 1} registry rows into {target}.")
        print("Imported rows contain facility details only; contact fields are excluded.")
    finally:
        temp_path.unlink(missing_ok=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"Health facility download failed: {error}", file=sys.stderr)
        sys.exit(1)
