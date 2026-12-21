# Data Sources

BDApi4All aggregates public information about Bangladesh from primary and curated sources. Each record in the encyclopedia carries `source` and `source_url` fields so consumers can trace provenance.

## Source Registry

| Source | Type | Used For | Notes |
| ------ | ---- | -------- | ----- |
| [Bangladesh Bureau of Statistics (BBS)](https://bbs.gov.bd) | Government | Divisions, Districts, Upazilas, Unions, Postcodes | Administrative geography and census data |
| [Banglapedia (Asiatic Society of Bangladesh)](https://en.banglapedia.org) | Encyclopedia | Historical places, events, notable people | Editorial overviews and cross-references |
| [Wikipedia](https://en.wikipedia.org) | Encyclopedia | Encyclopedia categories (rivers, foods, people, sports, etc.) | Imported via MediaWiki API; always flagged `verified: false` until source-backed |
| [Bangladesh Bank](https://www.bb.org.bd) | Government | Exchange rates | Daily reference rates via official publications |
| Bangladesh Post Office | Government | Postcodes | 4-digit postal code directory |
| [DGHS Facility Registry](https://hrm.dghs.gov.bd/index.php/public/facility-registry) | Government registry | Health facilities (27,901 imported 2026-12-21) | Unverified directory records with source attribution; facility contacts are excluded. The public report states no reuse licence: imported at the project owner's direction. Remove on request from DGHS. |
| BBS Population and Housing Census 2022 | Government | Division and district area and population (`data/census-2022.json`) | Retrieved via Wikipedia tables citing BBS; `verified: false` until checked against the BBS PDF tables |
| [geoBoundaries](https://www.geoboundaries.org) (BBS, OCHA ROAP) | Open data, CC BY 3.0 IGO (divisions CC0) | Boundary GeoJSON, reverse geocoding, upazila coordinates | Attribution required: "BBS, OCHA ROAP via geoBoundaries" |
| Ministry of Public Administration gazette | Government | Public holidays (`data/holidays-<year>.json`) | Moon-dependent dates are flagged and may move by a day |
| Energy and Mineral Resources Division | Government | Fuel prices (`data/reference/fuel-prices.json`) | Monthly notice; update the file each month |
| [Open-Meteo](https://open-meteo.com) | Open data, CC BY 4.0 | Weather forecasts and modelled air quality | Model output, not official BMD warnings or DoE station readings |
| [OurAirports](https://ourairports.com) | Public domain | Airports | IATA/ICAO codes and coordinates |
| Wikipedia (CC BY-SA 4.0) | Encyclopedia | Parliamentary constituencies, universities, election results (2018/2024/2026), railway stations, 54 extra rivers | Attribution and share-alike apply to these lists |
| Bangladesh Bank BEFTN routing list via [sbsatter/bangladesh-bank-branch-info](https://github.com/sbsatter/bangladesh-bank-branch-info) | Apache-2.0 compilation | Banks, branches and routing numbers (`data/reference/bank-branches.json`) | 2021 snapshot; confirm routing numbers with the bank |
| [GeoNames](https://www.geonames.org) | CC BY 4.0 | Post offices and postcodes (`data/reference/post-offices.json`) | 1,349 offices with approximate coordinates |
| [clockplot](https://github.com/mahmudstat/clockplot) `brintcity` | MIT | Intercity train timetable (`data/reference/trains.json`) | 84 express services; confirm current times on eticket.railway.gov.bd |
| [Ministry of Water Resources](https://mowr.gov.bd/pages/files/694031d3a31054345f0d1641) | Government publication | Official river list, 1,415 rivers (`data/reference/river-registry.json`) | Decoded from the PDF's embedded Nikosh glyphs with `scripts/rivers/` (not OCR); all divisions and districts validated |
| [Department of Agricultural Marketing](https://dam.gov.bd) | Government publication | Weekly Dhaka retail commodity prices (`commodity_prices` table) | Decoded from DAM's weekly PDFs with `scripts/prices/`; refreshed every Wednesday by `.github/workflows/commodity-prices.yml` |
| [Dhaka Stock Exchange](https://www.dse.com.bd/markets/latest-share-price) | Exchange website (robots.txt allows) | Latest share prices | Read at most every 15 minutes; not investment advice |
| [DPP / IMED](https://imed.portal.gov.bd) | Government | Development projects (future) | Planning & implementation tracking |

## How Verification Works

Each record has three provenance fields:

- `source` — short identifier of the originating source (`wikipedia`, `bbs`, `banglapedia`, `bb`, `postoffice`)
- `source_url` — direct URL to the reference when available
- `verified` — `true` when the record is source-backed and reviewed; `false` for auto-imported candidates

Auto-imported Wikipedia records are intentionally not verified. They are useful for discovery but should be treated as untrusted until confirmed.

## Data Quality Pipeline

1. **Import** — `scripts/search-import-encyclopedia.ts` pulls candidates from Wikipedia search.
2. **Normalize** — `npm run data:normalize` cleans names, dedupes, and standardizes fields.
3. **Enrich** — `npm run data:bn-map` fills Bengali names and cross-table mappings.
4. **Validate** — `npm run data:quality` reports missing names, duplicates, and verified-without-source issues into the `data_quality_issues` table.
5. **Backfill** — `npm run data:backfill-verified` (with `BACKFILL_CONFIRM=yes`) marks records verified when they carry a source and reference URL.

## Scheduled Maintenance

| Job | Schedule | Command / Endpoint |
| --- | -------- | ------------------ |
| Database keep-alive | daily 04:17 UTC (Vercel) and every 8 hours (GitHub) | `/api/cron/keepalive`, `.github/workflows/keepalive.yml` |
| Data quality check | daily 01:30 UTC | `/api/cron/data-quality` |
| Encyclopedia enrichment | daily 02:00 UTC | `/api/cron/encyclopedia-enrichment` |
| Exchange rates | daily 06:00 UTC | `/api/cron/exchange-rates` |
| Maintenance (log retention) | Sundays 03:45 UTC | `/api/cron/maintenance` |
| Data snapshot release | Mondays 06:15 UTC | `.github/workflows/data-snapshot.yml` |

Every job records its last run in the `system_jobs` table; `GET /api/v1/health?deep=1` reports failed or stale jobs.

## Yearly and monthly updates

- **Holidays:** when the gazette for next year is published (usually November), add `data/holidays-<year>.json` and run `npm run data:seed-holidays <year>`. The deep health check warns from November if next year is missing.
- **Fuel prices:** update `data/reference/fuel-prices.json` after each monthly notice.

## Contributing Data

Open a **Data Correction / Addition** issue using the template. Include the record, the corrected value, and a reliable source link. Verified records with citations are preferred.

## Not available as open data (checked 2026-12-21)

- **Schools (EIIN):** BANBEIS search runs on an internal API that its robots.txt disallows.
- **Train timetables (official, all services):** Bangladesh Railway publishes no open timetable data; the API carries an 84-train intercity compilation instead.

