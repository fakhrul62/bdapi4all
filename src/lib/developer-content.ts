import { encyclopediaEndpointDefinitions } from "@/lib/encyclopedia-content";

export type EndpointParameter = {
  name: string;
  label: string;
  type: "string" | "integer" | "number";
  location: "path" | "query";
  required: boolean;
  description: string;
  example: string;
};

export type EndpointDefinition = {
  slug: string;
  group: string;
  title: string;
  method: "GET";
  path: string;
  summary: string;
  description: string;
  cacheTtl: string;
  parameters: EndpointParameter[];
  availableFields?: string[];
  sampleResponse: unknown;
  recipes: string[];
};

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://bdapi4all.vercel.app/api/v1";

const paginationParameters: EndpointParameter[] = [
  { name: "page", label: "Page", type: "integer", location: "query", required: false, description: "Page number for pagination (default 1).", example: "1" },
  { name: "limit", label: "Limit", type: "integer", location: "query", required: false, description: "Items per page, max 100 (default 20).", example: "20" },
  { name: "fields", label: "Fields", type: "string", location: "query", required: false, description: "Comma-separated sparse fieldset selection.", example: "id,name_en" },
  { name: "sort", label: "Sort", type: "string", location: "query", required: false, description: "Comma-separated sort fields, prefix with - for descending.", example: "-name_en" },
  { name: "lang", label: "Language", type: "string", location: "query", required: false, description: "bn or en: adds name, title and description fields in that language (originals are kept).", example: "bn" },
];

function listEndpointParameters(base: EndpointParameter[]): EndpointParameter[] {
  return [...base, ...paginationParameters];
}

const coreEndpointDefinitions: EndpointDefinition[] = [
  {
    slug: "divisions",
    group: "Geo & Location",
    title: "Divisions",
    method: "GET",
    path: "/divisions",
    summary: "List all 8 divisions.",
    description: "Returns every administrative division in Bangladesh with English/Bengali names and coordinates. Supports pagination, sparse fieldsets, and sorting.",
    cacheTtl: "24 hours",
    parameters: listEndpointParameters([]),
    sampleResponse: [{ id: 6, name_en: "Dhaka", name_bn: "ঢাকা", lat: 23.8103, lng: 90.4125 }],
    recipes: ["Build a division dropdown", "Browse Bangladesh administrative hierarchy"],
  },
  {
    slug: "division",
    group: "Geo & Location",
    title: "Single Division",
    method: "GET",
    path: "/divisions/{id}",
    summary: "Get one division with districts.",
    description: "Returns one division and the districts under it.",
    cacheTtl: "24 hours",
    parameters: [
      { name: "id", label: "Division ID", type: "integer", location: "path", required: true, description: "Division id.", example: "6" },
    ],
    sampleResponse: { id: 6, name_en: "Dhaka", name_bn: "ঢাকা", districts: [] },
    recipes: ["Load districts after a division is selected"],
  },
  {
    slug: "districts",
    group: "Geo & Location",
    title: "Districts",
    method: "GET",
    path: "/districts",
    summary: "List all 64 districts.",
    description: "Returns district records, optionally filtered by division_id. Supports pagination, sparse fieldsets, and sorting.",
    cacheTtl: "24 hours",
    parameters: listEndpointParameters([
      { name: "division_id", label: "Division ID", type: "integer", location: "query", required: false, description: "Filter districts by division.", example: "6" },
    ]),
    sampleResponse: [{ id: 47, division_id: 6, name_en: "Dhaka", name_bn: "ঢাকা", lat: 23.7115253, lng: 90.4111451 }],
    recipes: ["Build a district dropdown", "Find district ids for prayer-time requests"],
  },
  {
    slug: "district",
    group: "Geo & Location",
    title: "Single District",
    method: "GET",
    path: "/districts/{id}",
    summary: "Get one district with upazilas.",
    description: "Returns one district, its division, and all upazilas under it.",
    cacheTtl: "24 hours",
    parameters: [
      { name: "id", label: "District ID", type: "integer", location: "path", required: true, description: "District id.", example: "47" },
    ],
    sampleResponse: { id: 47, name_en: "Dhaka", name_bn: "ঢাকা", upazilas: [] },
    recipes: ["Load upazilas after district selection"],
  },
  {
    slug: "upazilas",
    group: "Geo & Location",
    title: "Upazilas",
    method: "GET",
    path: "/upazilas",
    summary: "List upazilas.",
    description: "Returns all upazilas or only upazilas under a district. Supports pagination, sparse fieldsets, and sorting.",
    cacheTtl: "24 hours",
    parameters: listEndpointParameters([
      { name: "district_id", label: "District ID", type: "integer", location: "query", required: false, description: "Filter by district.", example: "47" },
    ]),
    sampleResponse: [{ id: 302, district_id: 47, name_en: "Dhamrai", name_bn: "ধামরাই" }],
    recipes: ["Build dependent district/upazila selects"],
  },
  {
    slug: "upazila",
    group: "Geo & Location",
    title: "Single Upazila",
    method: "GET",
    path: "/upazilas/{id}",
    summary: "Get one upazila with unions.",
    description: "Returns one upazila, its district, and unions under it.",
    cacheTtl: "24 hours",
    parameters: [
      { name: "id", label: "Upazila ID", type: "integer", location: "path", required: true, description: "Upazila id.", example: "302" },
    ],
    sampleResponse: { id: 302, name_en: "Dhamrai", name_bn: "ধামরাই", unions: [] },
    recipes: ["Load unions after upazila selection"],
  },
  {
    slug: "unions",
    group: "Geo & Location",
    title: "Unions",
    method: "GET",
    path: "/unions",
    summary: "List unions.",
    description: "Returns unions, optionally filtered by upazila_id. Supports pagination, sparse fieldsets, and sorting.",
    cacheTtl: "24 hours",
    parameters: listEndpointParameters([
      { name: "upazila_id", label: "Upazila ID", type: "integer", location: "query", required: false, description: "Filter by upazila.", example: "302" },
    ]),
    sampleResponse: [{ id: 2794, upazila_id: 302, name_en: "Dhamrai", name_bn: "ধামরাই" }],
    recipes: ["Build full Bangladesh address forms"],
  },
  {
    slug: "postcodes",
    group: "Geo & Location",
    title: "Postcodes",
    method: "GET",
    path: "/postcodes",
    summary: "Search postcodes.",
    description: "Search postcode records by district_id, upazila_id, or postcode. Data expansion is planned after a stable dataset is added.",
    cacheTtl: "24 hours",
    parameters: [
      { name: "district_id", label: "District ID", type: "integer", location: "query", required: false, description: "Filter by district.", example: "47" },
      { name: "upazila_id", label: "Upazila ID", type: "integer", location: "query", required: false, description: "Filter by upazila.", example: "302" },
      { name: "postcode", label: "Postcode", type: "string", location: "query", required: false, description: "Four-digit postcode.", example: "1350" },
    ],
    sampleResponse: [],
    recipes: ["Validate postcode input"],
  },
  {
    slug: "geocode",
    group: "Geo & Location",
    title: "Geocode",
    method: "GET",
    path: "/geocode",
    summary: "Get coordinates for a district or upazila.",
    description: "Finds a district or upazila by English name and returns latitude/longitude.",
    cacheTtl: "24 hours",
    parameters: [
      { name: "district", label: "District", type: "string", location: "query", required: false, description: "District English name.", example: "Dhaka" },
      { name: "upazila", label: "Upazila", type: "string", location: "query", required: false, description: "Upazila English name.", example: "Dhamrai" },
    ],
    sampleResponse: { id: 47, name_en: "Dhaka", name_bn: "ঢাকা", lat: 23.7115253, lng: 90.4111451 },
    recipes: ["Map a district center", "Find coordinates for prayer-time calculation"],
  },
  {
    slug: "prayer-times",
    group: "Prayer Times",
    title: "Daily Prayer Times",
    method: "GET",
    path: "/prayer-times",
    summary: "Calculate daily prayer times.",
    description: "Calculates prayer times using adhan-js from a district id or coordinates.",
    cacheTtl: "1 hour",
    parameters: [
      { name: "district_id", label: "District ID", type: "integer", location: "query", required: false, description: "District id. Required unless coordinates are supplied.", example: "47" },
      { name: "lat", label: "Latitude", type: "number", location: "query", required: false, description: "Latitude in Bangladesh bounds.", example: "23.7115" },
      { name: "lng", label: "Longitude", type: "number", location: "query", required: false, description: "Longitude in Bangladesh bounds.", example: "90.4111" },
      { name: "date", label: "Date", type: "string", location: "query", required: false, description: "YYYY-MM-DD date.", example: "2026-06-02" },
    ],
    sampleResponse: { date: "2026-06-02", timezone: "Asia/Dhaka", times: { fajr: "03:46 AM", sunrise: "05:12 AM", dhuhr: "11:58 AM", asr: "04:42 PM", maghrib: "06:44 PM", isha: "08:10 PM" } },
    recipes: ["Show today prayer times by district"],
  },
  {
    slug: "prayer-times-monthly",
    group: "Prayer Times",
    title: "Monthly Prayer Times",
    method: "GET",
    path: "/prayer-times/monthly",
    summary: "Calculate a full month prayer schedule.",
    description: "Returns daily prayer times for every day in a requested month.",
    cacheTtl: "1 hour",
    parameters: [
      { name: "district_id", label: "District ID", type: "integer", location: "query", required: false, description: "District id. Required unless coordinates are supplied.", example: "47" },
      { name: "year", label: "Year", type: "integer", location: "query", required: true, description: "Gregorian year.", example: "2026" },
      { name: "month", label: "Month", type: "integer", location: "query", required: true, description: "Month number.", example: "6" },
      { name: "lat", label: "Latitude", type: "number", location: "query", required: false, description: "Latitude in Bangladesh bounds.", example: "23.7115" },
      { name: "lng", label: "Longitude", type: "number", location: "query", required: false, description: "Longitude in Bangladesh bounds.", example: "90.4111" },
    ],
    sampleResponse: { year: 2026, month: 6, timezone: "Asia/Dhaka", days: [{ date: "2026-06-01", times: {} }] },
    recipes: ["Render a Ramadan or monthly prayer calendar"],
  },
  {
    slug: "holidays",
    group: "Holidays",
    title: "Holidays",
    method: "GET",
    path: "/holidays",
    summary: "List holidays by year.",
    description: "Returns curated Bangladesh holiday records for a year.",
    cacheTtl: "24 hours",
    parameters: [
      { name: "year", label: "Year", type: "integer", location: "query", required: false, description: "Holiday year.", example: "2026" },
    ],
    sampleResponse: { year: 2026, holidays: [{ date: "2026-02-21T00:00:00.000Z", name_en: "Shaheed Day and International Mother Language Day", name_bn: "শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস", type: "national" }] },
    recipes: ["Check office calendar holidays"],
  },
  {
    slug: "holiday-date",
    group: "Holidays",
    title: "Holiday by Date",
    method: "GET",
    path: "/holidays/{date}",
    summary: "Check whether a date is a holiday.",
    description: "Returns a boolean and holiday details when a date is a known holiday.",
    cacheTtl: "24 hours",
    parameters: [
      { name: "date", label: "Date", type: "string", location: "path", required: true, description: "YYYY-MM-DD date.", example: "2026-02-21" },
    ],
    sampleResponse: { date: "2026-02-21", is_holiday: true, holiday: {} },
    recipes: ["Disable date picker holidays"],
  },
  {
    slug: "holiday-next",
    group: "Holidays",
    title: "Next Holiday",
    method: "GET",
    path: "/holidays/next",
    summary: "Get the next upcoming holiday.",
    description: "Returns the next holiday from today.",
    cacheTtl: "24 hours",
    parameters: [],
    sampleResponse: { date: "2026-12-16T00:00:00.000Z", name_en: "Victory Day", name_bn: "বিজয় দিবস", type: "national" },
    recipes: ["Show upcoming holiday badges"],
  },
  {
    slug: "exchange-rates",
    group: "Exchange Rates",
    title: "Exchange Rates",
    method: "GET",
    path: "/exchange-rates",
    summary: "List latest exchange rates.",
    description: "Returns latest rates imported from Bangladesh Bank or fallback maintained values.",
    cacheTtl: "1 hour",
    parameters: [],
    sampleResponse: { source: "Bangladesh Bank", rates: [{ currency_code: "USD", buying_rate: 117.5, selling_rate: 118.2 }] },
    recipes: ["Show BDT exchange-rate widgets"],
  },
  {
    slug: "exchange-rate-currency",
    group: "Exchange Rates",
    title: "Exchange Rate by Currency",
    method: "GET",
    path: "/exchange-rates/{currency}",
    summary: "Get latest rate for one currency.",
    description: "Returns latest exchange-rate row for a currency code such as USD.",
    cacheTtl: "1 hour",
    parameters: [
      { name: "currency", label: "Currency", type: "string", location: "path", required: true, description: "Three-letter currency code.", example: "USD" },
    ],
    sampleResponse: { currency_code: "USD", currency_name: "US Dollar", buying_rate: 117.5, selling_rate: 118.2 },
    recipes: ["Convert USD display values to BDT"],
  },
  {
    slug: "exchange-rate-history",
    group: "Exchange Rates",
    title: "Exchange Rate History",
    method: "GET",
    path: "/exchange-rates/history",
    summary: "Get rate history for a currency.",
    description: "Returns stored rate rows between from/to dates.",
    cacheTtl: "1 hour",
    parameters: [
      { name: "currency", label: "Currency", type: "string", location: "query", required: true, description: "Three-letter currency code.", example: "USD" },
      { name: "from", label: "From", type: "string", location: "query", required: true, description: "YYYY-MM-DD start date.", example: "2026-06-01" },
      { name: "to", label: "To", type: "string", location: "query", required: true, description: "YYYY-MM-DD end date.", example: "2026-06-02" },
    ],
    sampleResponse: { currency: "USD", from: "2026-06-01", to: "2026-06-02", rates: [] },
    recipes: ["Draw a currency history chart"],
  },
  {
    slug: "mobile-operator",
    group: "Mobile",
    title: "Mobile Operator",
    method: "GET",
    path: "/mobile/operator",
    summary: "Detect operator from a Bangladeshi mobile number.",
    description: "Normalizes a Bangladesh mobile number and returns its operator prefix.",
    cacheTtl: "10 minutes",
    parameters: [
      { name: "number", label: "Mobile Number", type: "string", location: "query", required: true, description: "Bangladesh mobile number.", example: "01712345678" },
    ],
    sampleResponse: { number: "01712345678", normalized: "01712345678", operator: { prefix: "017", operator: "Grameenphone" } },
    recipes: ["Show operator during phone signup"],
  },
  {
    slug: "mobile-operators",
    group: "Mobile",
    title: "Mobile Operators",
    method: "GET",
    path: "/mobile/operators",
    summary: "List all mobile operator prefixes.",
    description: "Returns the maintained Bangladesh mobile operator prefix list.",
    cacheTtl: "24 hours",
    parameters: [],
    sampleResponse: [{ prefix: "017", operator: "Grameenphone", brand: "Grameenphone" }],
    recipes: ["Validate phone prefixes locally"],
  },
  {
    slug: "validate-nid",
    group: "Validators",
    title: "Validate NID",
    method: "GET",
    path: "/validate/nid",
    summary: "Validate NID format.",
    description: "Checks whether an NID matches 10, 13, or 17 digit formats.",
    cacheTtl: "10 minutes",
    parameters: [
      { name: "nid", label: "NID", type: "string", location: "query", required: true, description: "NID number.", example: "1234567890" },
    ],
    sampleResponse: { nid: "1234567890", valid: true, format: "smart-card" },
    recipes: ["Pre-check NID form input"],
  },
  {
    slug: "validate-tin",
    group: "Validators",
    title: "Validate TIN",
    method: "GET",
    path: "/validate/tin",
    summary: "Validate TIN format.",
    description: "Checks whether a TIN matches the 12 digit e-TIN format.",
    cacheTtl: "10 minutes",
    parameters: [
      { name: "tin", label: "TIN", type: "string", location: "query", required: true, description: "TIN number.", example: "123456789012" },
    ],
    sampleResponse: { tin: "123456789012", valid: true, format: "12-digit-e-tin" },
    recipes: ["Validate business profile forms"],
  },
  {
    slug: "validate-mobile",
    group: "Validators",
    title: "Validate Mobile",
    method: "GET",
    path: "/validate/mobile",
    summary: "Validate Bangladesh mobile numbers.",
    description: "Checks mobile number format and returns detected operator.",
    cacheTtl: "10 minutes",
    parameters: [
      { name: "number", label: "Mobile Number", type: "string", location: "query", required: true, description: "Bangladesh mobile number.", example: "01712345678" },
    ],
    sampleResponse: { number: "01712345678", normalized: "01712345678", valid: true, operator: {} },
    recipes: ["Normalize phone registration input"],
  },
  {
    slug: "validate-postcode",
    group: "Validators",
    title: "Validate Postcode",
    method: "GET",
    path: "/validate/postcode",
    summary: "Validate postcode format.",
    description: "Checks Bangladesh four digit postcode format.",
    cacheTtl: "10 minutes",
    parameters: [
      { name: "postcode", label: "Postcode", type: "string", location: "query", required: true, description: "Four digit postcode.", example: "1350" },
    ],
    sampleResponse: { postcode: "1350", valid: true, format: "4-digit" },
    recipes: ["Pre-check shipping address forms"],
  },
  {
    slug: "bn-to-bengali",
    group: "Bengali Utilities",
    title: "English to Bengali Digits",
    method: "GET",
    path: "/bn/to-bengali",
    summary: "Convert English digits to Bengali digits.",
    description: "Converts 0-9 to Bengali numeral characters.",
    cacheTtl: "1 hour",
    parameters: [
      { name: "text", label: "Text", type: "string", location: "query", required: true, description: "Text containing English digits.", example: "2026" },
    ],
    sampleResponse: { original: "2026", converted: "২০২৬" },
    recipes: ["Render Bengali numerals in UI"],
  },
  {
    slug: "bn-to-english",
    group: "Bengali Utilities",
    title: "Bengali to English Digits",
    method: "GET",
    path: "/bn/to-english",
    summary: "Convert Bengali digits to English digits.",
    description: "Converts Bengali numeral characters to 0-9.",
    cacheTtl: "1 hour",
    parameters: [
      { name: "text", label: "Text", type: "string", location: "query", required: true, description: "Text containing Bengali digits.", example: "২০২৬" },
    ],
    sampleResponse: { original: "২০২৬", converted: "2026" },
    recipes: ["Normalize localized number input"],
  },
  {
    slug: "bn-transliterate",
    group: "Bengali Utilities",
    title: "Basic Transliteration",
    method: "GET",
    path: "/bn/transliterate",
    summary: "Basic English to Bengali transliteration.",
    description: "A lightweight transliteration helper for simple text experiments.",
    cacheTtl: "1 hour",
    parameters: [
      { name: "text", label: "Text", type: "string", location: "query", required: true, description: "English text.", example: "bangladesh" },
    ],
    sampleResponse: { original: "bangladesh", transliterated: "বাংলাদেশ" },
    recipes: ["Prototype Bengali text input helpers"],
  },
  {
    slug: "fixtures",
    group: "Developer Tools",
    title: "Fixtures",
    method: "GET",
    path: "/fixtures",
    summary: "Download sample response fixtures for all endpoints.",
    description: "Returns canned sample responses for every endpoint. Useful for offline development, CI testing, and mocking.",
    cacheTtl: "1 hour",
    parameters: [],
    sampleResponse: { total: 50, endpoints: [] },
    recipes: ["Mock API responses in tests", "Offline development without database"],
  },
  {
    slug: "graphql",
    group: "Advanced",
    title: "GraphQL API",
    method: "GET",
    path: "/graphql",
    summary: "GraphQL wrapper for the REST API.",
    description: "Query multiple resources in a single request with a GraphQL query. Supports divisions, districts, upazilas, unions, holidays, encyclopedia categories, and search.",
    cacheTtl: "1 minute",
    parameters: [
      { name: "query", label: "GraphQL query", type: "string", location: "query", required: true, description: "A read-only GraphQL query with selected fields.", example: "{ divisions(limit: 2) { id name_en name_bn } }" },
    ],
    sampleResponse: { data: { divisions: [] } },
    recipes: ["Fetch related data in one request", "Reduce over-fetching with field selection"],
  },
  {
    slug: "export",
    group: "Data Platform",
    title: "Bulk Export",
    method: "GET",
    path: "/export",
    summary: "Bulk export data in JSON, CSV, or XML.",
    description: "Export any encyclopedia category or geo endpoint in bulk. Supports JSON, CSV, and XML formats with downloadable file responses.",
    cacheTtl: "1 hour",
    parameters: [
      { name: "category", label: "Category", type: "string", location: "query", required: true, description: "Data category to export (e.g. rivers, districts, spices).", example: "rivers" },
      { name: "format", label: "Format", type: "string", location: "query", required: false, description: "Export format: json, csv, or xml (default json).", example: "csv" },
    ],
    sampleResponse: { category: "rivers", count: 50, format: "json" },
    recipes: ["Download data snapshots", "Import into spreadsheets or databases", "Sync data to external systems"],
  },
  {
    slug: "health",
    group: "Operations",
    title: "Health Check",
    method: "GET",
    path: "/health",
    summary: "Check API and database health.",
    description: "Returns the health status of the API and its dependencies, including database connectivity and latency.",
    cacheTtl: "no-cache",
    parameters: [],
    sampleResponse: { status: "healthy", commit: "0f5da5c", checks: [{ name: "database", status: "healthy", latency_ms: 5 }] },
    recipes: ["Monitor API uptime", "Health check for load balancers"],
  },
  {
    slug: "metrics",
    group: "Operations",
    title: "API Metrics",
    method: "GET",
    path: "/metrics",
    summary: "Get API usage metrics and statistics.",
    description: "Returns anonymous request counts, average response times, error rates, and per-endpoint statistics from the last 24 hours. Responses served from the CDN cache never reach the server and are not counted.",
    cacheTtl: "1 minute",
    parameters: [],
    sampleResponse: { requests: { last_hour: 100, last_24_hours: 2400 }, endpoints: [] },
    recipes: ["Monitor API usage", "Track performance metrics"],
  },
  {
    slug: "events",
    group: "Operations",
    title: "Event Stream (SSE)",
    method: "GET",
    path: "/events",
    summary: "Admin-only Server-Sent Events stream for operations.",
    description: "Admin only (send the admin bearer token or session cookie). Opens a 60-second SSE connection that streams enrichment status, recent keyed or failed API calls, and heartbeat events.",
    cacheTtl: "no-cache",
    parameters: [],
    sampleResponse: { event: "connected", message: "BDApi4All event stream connected" },
    recipes: ["Build real-time monitoring dashboards", "Track data enrichment progress"],
  },
  {
    slug: "fixture",
    group: "Developer Tools",
    title: "Single Fixture",
    method: "GET",
    path: "/fixtures/{slug}",
    summary: "Download a sample fixture for one endpoint.",
    description: "Returns a downloadable JSON fixture for a specific endpoint slug.",
    cacheTtl: "1 hour",
    parameters: [
      { name: "slug", label: "Endpoint Slug", type: "string", location: "path", required: true, description: "Endpoint slug from the fixtures list.", example: "divisions" },
    ],
    sampleResponse: { id: 6, name_en: "Dhaka", name_bn: "ঢাকা" },
    recipes: ["Download a single endpoint fixture"],
  },
  {
    slug: "bn-calendar",
    group: "Bengali Utilities",
    title: "Bangla & Hijri Calendar",
    method: "GET",
    path: "/bn/calendar",
    summary: "Convert a Gregorian date to the Bangla (Bongabdo) and Hijri calendars.",
    description: "Uses the 2019 Bangla Academy revision followed by the Government of Bangladesh (1 Boishakh is 14 April). Returns month, season, weekday and ready-to-print Bengali text. The Hijri date is calculated (Umm al-Qura); Bangladesh follows local moon sighting, which can be one day later. Defaults to today in Dhaka.",
    cacheTtl: "1 year (with date), until midnight (today)",
    parameters: [
      { name: "date", label: "Date", type: "string", location: "query", required: false, description: "Gregorian date as YYYY-MM-DD. Defaults to today in Dhaka.", example: "2026-12-16" },
    ],
    sampleResponse: { gregorian: "2026-12-16", bangla: { year: 1433, month: 9, day: 1, month_name_bn: "পৌষ", season_bn: "শীত", formatted_bn: "বুধবার, ১ পৌষ ১৪৩৩ বঙ্গাব্দ" }, hijri: { year: 1448, month: 6, day: 27 } },
    recipes: ["Show the Bangla date in a header", "Print Bangla dates on invoices"],
  },
  {
    slug: "bn-to-gregorian",
    group: "Bengali Utilities",
    title: "Bangla Date to Gregorian",
    method: "GET",
    path: "/bn/to-gregorian",
    summary: "Convert a Bangla (Bongabdo) date to a Gregorian date.",
    description: "The reverse of /bn/calendar. Month is 1 (Boishakh) to 12 (Chaitra).",
    cacheTtl: "1 year",
    parameters: [
      { name: "year", label: "Bangla year", type: "integer", location: "query", required: true, description: "Bongabdo year, for example 1433.", example: "1433" },
      { name: "month", label: "Month", type: "integer", location: "query", required: true, description: "1 = Boishakh ... 12 = Chaitra.", example: "1" },
      { name: "day", label: "Day", type: "integer", location: "query", required: true, description: "Day of the month.", example: "1" },
    ],
    sampleResponse: { gregorian: "2026-04-14", bangla: { year: 1433, month: 1, day: 1, month_name_en: "Boishakh" } },
    recipes: ["Schedule events entered in the Bangla calendar"],
  },
  {
    slug: "bn-number-to-words",
    group: "Bengali Utilities",
    title: "Number to Words",
    method: "GET",
    path: "/bn/number-to-words",
    summary: "Spell out a number in English (lakh/crore) and Bengali.",
    description: "Uses South Asian grouping: thousand, lakh (1,00,000) and crore (1,00,00,000). Also returns the number formatted with lakh/crore commas in English and Bengali digits.",
    cacheTtl: "1 year",
    parameters: [
      { name: "number", label: "Number", type: "string", location: "query", required: true, description: "A whole number with up to 15 digits. Commas are ignored.", example: "1234567" },
    ],
    sampleResponse: { number: 1234567, formatted_en: "12,34,567", formatted_bn: "১২,৩৪,৫৬৭", words_en: "twelve lakh thirty-four thousand five hundred sixty-seven", words_bn: "বারো লক্ষ চৌত্রিশ হাজার পাঁচশ সাতষট্টি" },
    recipes: ["Show amounts in words", "Accessibility text for numbers"],
  },
  {
    slug: "bn-taka-in-words",
    group: "Bengali Utilities",
    title: "Taka in Words",
    method: "GET",
    path: "/bn/taka-in-words",
    summary: "Cheque and invoice wording for a taka amount.",
    description: "Returns the amount in words in English (\"Taka ... Only\") and Bengali (\"... টাকা মাত্র\"), including paisa, plus lakh/crore formatting.",
    cacheTtl: "1 year",
    parameters: [
      { name: "amount", label: "Amount", type: "string", location: "query", required: true, description: "Amount in taka, up to 2 decimal places. Commas and ৳ are ignored.", example: "120050.75" },
    ],
    sampleResponse: { taka: 120050, paisa: 75, formatted_en: "1,20,050.75", words_en: "Taka One Lakh Twenty Thousand Fifty and Seventy-Five Paisa Only", words_bn: "এক লক্ষ বিশ হাজার পঞ্চাশ টাকা পঁচাত্তর পয়সা মাত্র" },
    recipes: ["Print invoices and cheques", "Money receipts"],
  },
  {
    slug: "validate-vehicle",
    group: "Validators",
    title: "Validate Vehicle Plate",
    method: "GET",
    path: "/validate/vehicle",
    summary: "Check and parse a Bangladesh vehicle registration plate.",
    description: "Accepts English or Bengali script (\"DHAKA METRO-GA-11-1234\", \"ঢাকা মেট্রো-গ ১১-১২৩৪\") and returns area, metro flag, class letter, series and number. Format check only.",
    cacheTtl: "no-store",
    parameters: [
      { name: "plate", label: "Plate", type: "string", location: "query", required: true, description: "Registration plate text.", example: "DHAKA METRO-GA-11-1234" },
    ],
    sampleResponse: { plate: "DHAKA METRO-GA-11-1234", valid: true, area: "DHAKA", metro: true, class: "GA", series: "11", number: "1234" },
    recipes: ["Validate plate numbers in parking or logistics apps"],
  },
  {
    slug: "weather",
    group: "Environment",
    title: "Weather Forecast",
    method: "GET",
    path: "/weather",
    summary: "Current weather and a 7-day forecast for a district or point.",
    description: "Model forecasts from Open-Meteo (CC BY 4.0), with Bengali condition names. Not official BMD warnings. Pass district_id, or lat and lng inside Bangladesh.",
    cacheTtl: "30 minutes",
    parameters: [
      { name: "district_id", label: "District ID", type: "integer", location: "query", required: false, description: "District id from /districts.", example: "47" },
      { name: "lat", label: "Latitude", type: "number", location: "query", required: false, description: "Latitude (20-27), used with lng.", example: "23.81" },
      { name: "lng", label: "Longitude", type: "number", location: "query", required: false, description: "Longitude (88-93), used with lat.", example: "90.41" },
    ],
    sampleResponse: { current: { description_en: "Mainly clear", description_bn: "প্রায় পরিষ্কার", temperature_c: 15.8 }, daily: [{ date: "2026-12-21", temperature_max_c: 25.1, temperature_min_c: 14.2 }] },
    recipes: ["Weather widgets", "Farming and logistics planning"],
  },
  {
    slug: "air-quality",
    group: "Environment",
    title: "Air Quality",
    method: "GET",
    path: "/air-quality",
    summary: "Current US AQI and pollutant levels for a district or point.",
    description: "Modelled air quality (CAMS via Open-Meteo, CC BY 4.0) with AQI category in English and Bengali. Not readings from DoE monitoring stations.",
    cacheTtl: "30 minutes",
    parameters: [
      { name: "district_id", label: "District ID", type: "integer", location: "query", required: false, description: "District id from /districts.", example: "47" },
      { name: "lat", label: "Latitude", type: "number", location: "query", required: false, description: "Latitude (20-27), used with lng.", example: "23.81" },
      { name: "lng", label: "Longitude", type: "number", location: "query", required: false, description: "Longitude (88-93), used with lat.", example: "90.41" },
    ],
    sampleResponse: { us_aqi: 155, category: { label_en: "Unhealthy", label_bn: "অস্বাস্থ্যকর" }, pollutants_ug_m3: { pm2_5: 73.6 } },
    recipes: ["Air quality alerts", "Health apps"],
  },
  {
    slug: "reverse-geocode",
    group: "Geography",
    title: "Reverse Geocode",
    method: "GET",
    path: "/reverse-geocode",
    summary: "Find the division, district and upazila at a latitude/longitude.",
    description: "Point-in-polygon lookup against official administrative boundaries (BBS / OCHA ROAP via geoBoundaries). Inside Dhaka and Chattogram cities the smallest area can be a city thana, which has no upazila id.",
    cacheTtl: "30 days",
    parameters: [
      { name: "lat", label: "Latitude", type: "number", location: "query", required: true, description: "Latitude between 20 and 27.", example: "24.8949" },
      { name: "lng", label: "Longitude", type: "number", location: "query", required: true, description: "Longitude between 88 and 93.", example: "91.8687" },
    ],
    sampleResponse: { point: { lat: 24.8949, lng: 91.8687 }, division: { id: 5, name_en: "Sylhet" }, district: { id: 36, name_en: "Sylhet" }, upazila: { id: 290, name_en: "Sylhet Sadar" } },
    recipes: ["Fill an address form from GPS", "Tag records with their district"],
  },
  {
    slug: "boundaries",
    group: "Geography",
    title: "Boundary GeoJSON",
    method: "GET",
    path: "/boundaries",
    summary: "Download GeoJSON boundaries for divisions, districts and upazilas.",
    description: "Returns links to CDN-hosted GeoJSON files. Each feature's properties.id matches the record id in /divisions, /districts or /upazilas. Attribution: BBS and OCHA ROAP via geoBoundaries (CC BY 3.0 IGO).",
    cacheTtl: "7 days",
    parameters: [],
    sampleResponse: { levels: [{ level: "districts", url: "https://bdapi4all.vercel.app/geo/districts.geojson" }] },
    recipes: ["Choropleth maps", "Map your own data by district"],
  },
  {
    slug: "keys-me",
    group: "Operations",
    title: "Your API Key Usage",
    method: "GET",
    path: "/keys/me",
    summary: "See your key's limit and last-24-hour usage.",
    description: "Send your key in the X-API-Key header. Get a free key at /get-key (POST /api/v1/keys with a JSON body {\"name\": \"my app\"}). Requests answered from the CDN cache are not counted.",
    cacheTtl: "no-store",
    parameters: [],
    sampleResponse: { name: "self-serve: my app", rate_limit_per_minute: 300, last_24_hours: { requests: 1250, errors: 3, endpoints: [{ endpoint: "/api/v1/districts", requests: 900 }] } },
    recipes: ["Monitor your integration", "Check you are within your limit"],
  },
];

export const endpointDefinitions: EndpointDefinition[] = [
  ...coreEndpointDefinitions,
  ...encyclopediaEndpointDefinitions,
];

export const endpointGroups = Array.from(
  new Set(endpointDefinitions.map((endpoint) => endpoint.group)),
);

export function findEndpoint(slug: string) {
  return endpointDefinitions.find((endpoint) => endpoint.slug === slug);
}

export function getApiBaseUrl() {
  // Keep examples canonical and identical during server and client rendering.
  // Interactive requests use the current site's relative API route.
  return API_BASE_URL;
}

export function buildUrl(endpoint: EndpointDefinition, values: Record<string, string>) {
  let path = endpoint.path;
  for (const parameter of endpoint.parameters.filter((item) => item.location === "path")) {
    path = path.replace(`{${parameter.name}}`, encodeURIComponent(values[parameter.name] || parameter.example));
  }

  const search = new URLSearchParams();
  for (const parameter of endpoint.parameters.filter((item) => item.location === "query")) {
    const value = values[parameter.name] || (parameter.required ? parameter.example : "");
    if (value) search.set(parameter.name, value);
  }

  const baseUrl = getApiBaseUrl();
  return `${baseUrl}${path}${search.toString() ? `?${search.toString()}` : ""}`;
}

export function codeSamples(endpoint: EndpointDefinition, values = Object.fromEntries(endpoint.parameters.map((param) => [param.name, param.example]))) {
  const url = buildUrl(endpoint, values);

  return {
    curl: `curl "${url}"`,
    javascript: `const response = await fetch("${url}");\nconst payload = await response.json();\nconsole.log(payload.data);`,
    python: `import requests\n\nresponse = requests.get("${url}")\nprint(response.json()["data"])`,
    php: `$response = file_get_contents("${url}");\n$data = json_decode($response, true);\nprint_r($data["data"]);`,
    laravel: `$response = Http::get("${url}");\n$data = $response->json("data");`,
    nextjs: `export default async function Page() {\n  const res = await fetch("${url}", { next: { revalidate: 3600 } });\n  const payload = await res.json();\n  return <pre>{JSON.stringify(payload.data, null, 2)}</pre>;\n}`,
  };
}
