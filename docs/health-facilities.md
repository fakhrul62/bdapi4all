# Health facilities

The API supports searchable health facility records from the public DGHS Facility
Registry report. Records include English and Bengali names, facility type,
division, district, upazila, public/private status, source URL, and import time.
Personal contact fields are not collected. Imported records start with
`verified: false`; the directory can contain incomplete or stale information.

## Import

The downloader uses Python's standard library and writes a local JSONL snapshot
that is ignored by Git:

```sh
npm run data:download-health-facilities
npx prisma migrate deploy
npm run data:import-health-facilities
```

The import is additive and idempotent. It inserts missing facility codes and
preserves all existing records, including manually reviewed records. It does
not delete facilities that disappear from a later source snapshot; review
changes before retiring records. The importer rejects incomplete exports and
duplicate registry codes before writing anything.

The registry's documented bulk API requires credentials. The downloader uses
the public report export, requests only directory fields, and filters out
administrative offices and non-service organizations. The registry report does
not specify a reuse license. The public deployment imported 27,901 records on 2026-12-21 at the
project owner's direction; remove them if DGHS objects. The source is always
included in API responses.

## API

```http
GET /api/v1/health-facilities?q=clinic&district_name=Dhaka&page=1&limit=20
GET /api/v1/health-facilities?facility_type=Community%20Clinic&is_private=false
GET /api/v1/health-facilities/search?q=health
```

Supported exact filters are `facility_type`, `division_name`,
`district_name`, `upazila_name`, and `is_private`. Results use the standard
pagination and sparse-fieldset controls.
