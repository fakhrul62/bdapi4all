"""
Download the Department of Agricultural Marketing's weekly Dhaka retail price
reports listed on its monthly-reports page and parse each into JSON.

Usage: python scripts/prices/fetch_dam.py <Nikosh.ttf> <out.json> [max_reports]
"""
import json
import os
import re
import sys
import tempfile
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "rivers"))
from decode_pdf import glyph_map  # noqa: E402
from parse_dam import parse_report  # noqa: E402
from catalog import UNITS, match  # noqa: E402

PAGE = "https://dam.gov.bd/pages/monthly-reports/retail-market-prices-in-dhaka-city-ol414e-6a6ade32c202d618dd59d411"
ALLOWED_PREFIX = "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-dam/"
HEADERS = {"User-Agent": "BDApi4All data refresh (+https://bdapi4all.vercel.app)"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=60) as response:
        return response.read()


def main():
    font_path, out_path = sys.argv[1:3]
    limit = int(sys.argv[3]) if len(sys.argv) > 3 else 12
    html = get(PAGE).decode("utf-8", errors="replace")
    links = []
    for link in re.findall(r'href="(https://[^"]+\.pdf)"', html):
        if link.startswith(ALLOWED_PREFIX) and link not in links:
            links.append(link)
    mapping, reph_ids = glyph_map(font_path, with_roles=True)
    reports = []
    with tempfile.TemporaryDirectory() as tmp:
        for link in links[:limit]:
            path = os.path.join(tmp, "report.pdf")
            with open(path, "wb") as handle:
                handle.write(get(link))
            try:
                report = parse_report(path, mapping, reph_ids)
            except Exception as error:  # one bad file must not stop the rest
                print(f"skip {link}: {error}")
                continue
            if report["report_date"] and len(report["items"]) >= 20:
                report["source_url"] = link
                for item in report["items"]:
                    entry = match(item["name_bn"])
                    if entry:
                        item["item"], item["name_bn"], item["name_en"] = entry
                    else:
                        item["item"], item["name_en"] = None, None
                        print(f"  unmatched name: {item['name_bn']}")
                    item["unit_en"] = UNITS.get(item["unit_bn"])
                reports.append(report)
                print(f"{report['report_date']}: {len(report['items'])} items")
            else:
                print(f"skip {link}: not a price table")
    json.dump(reports, open(out_path, "w", encoding="utf-8"), ensure_ascii=False)
    print(f"{len(reports)} reports")


if __name__ == "__main__":
    main()
