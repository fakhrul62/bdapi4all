/**
 * Tools exposed by the MCP endpoint. Each one maps to a public REST endpoint, so the
 * MCP server shares the API's caching, limits and data.
 */
export type McpTool = {
  name: string;
  description: string;
  inputSchema: { type: "object"; properties: Record<string, unknown>; required?: string[]; additionalProperties: false };
  path: (args: Record<string, unknown>) => string;
  query: (args: Record<string, unknown>) => Record<string, unknown>;
};

const str = (description: string) => ({ type: "string", description });
const int = (description: string) => ({ type: "integer", description });
const num = (description: string) => ({ type: "number", description });
const pick = (...keys: string[]) => (args: Record<string, unknown>) => Object.fromEntries(keys.filter((key) => args[key] !== undefined).map((key) => [key, args[key]]));

export const mcpTools: McpTool[] = [
  {
    name: "search_bangladesh",
    description: "Search everything in BDApi4All (places, districts, upazilas, rivers, people, books, foods, festivals, history...). Returns ranked matches with their category and id.",
    inputSchema: { type: "object", properties: { q: str("Search text in English or Bengali"), category: str("Optional category slug, e.g. rivers, districts, authors"), limit: int("Max results, 1-50") }, required: ["q"], additionalProperties: false },
    path: () => "/search",
    query: pick("q", "category", "limit"),
  },
  {
    name: "list_districts",
    description: "List Bangladesh districts with Bengali names, coordinates and 2022 census population and area. Filter by division_id.",
    inputSchema: { type: "object", properties: { division_id: int("Division id (1-8)"), limit: int("1-100, default 100") }, additionalProperties: false },
    path: () => "/districts",
    query: (args) => ({ limit: 100, ...pick("division_id", "limit")(args) }),
  },
  {
    name: "list_upazilas",
    description: "List upazilas (sub-districts) of a district.",
    inputSchema: { type: "object", properties: { district_id: int("District id"), limit: int("1-100") }, required: ["district_id"], additionalProperties: false },
    path: () => "/upazilas",
    query: (args) => ({ limit: 100, ...pick("district_id", "limit")(args) }),
  },
  {
    name: "reverse_geocode",
    description: "Find the division, district and upazila containing a latitude/longitude in Bangladesh.",
    inputSchema: { type: "object", properties: { lat: num("Latitude"), lng: num("Longitude") }, required: ["lat", "lng"], additionalProperties: false },
    path: () => "/reverse-geocode",
    query: pick("lat", "lng"),
  },
  {
    name: "prayer_times",
    description: "Daily prayer times for a district (Karachi method, Hanafi Asr, Asia/Dhaka).",
    inputSchema: { type: "object", properties: { district_id: int("District id"), date: str("YYYY-MM-DD, default today in Dhaka") }, required: ["district_id"], additionalProperties: false },
    path: () => "/prayer-times",
    query: pick("district_id", "date"),
  },
  {
    name: "public_holidays",
    description: "Bangladesh public holidays for a year, with general/executive-order category and moon-sighting flags.",
    inputSchema: { type: "object", properties: { year: int("Year, default current") }, additionalProperties: false },
    path: () => "/holidays",
    query: pick("year"),
  },
  {
    name: "exchange_rates",
    description: "Latest Bangladesh Bank BDT exchange rates.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    path: () => "/exchange-rates",
    query: () => ({}),
  },
  {
    name: "bangla_date",
    description: "Convert a Gregorian date to the Bangla (Bongabdo) and Hijri calendars.",
    inputSchema: { type: "object", properties: { date: str("YYYY-MM-DD, default today in Dhaka") }, additionalProperties: false },
    path: () => "/bn/calendar",
    query: pick("date"),
  },
  {
    name: "taka_in_words",
    description: "Write a taka amount in words (English and Bengali), as on cheques and invoices.",
    inputSchema: { type: "object", properties: { amount: str("Amount, e.g. 120050.75") }, required: ["amount"], additionalProperties: false },
    path: () => "/bn/taka-in-words",
    query: pick("amount"),
  },
  {
    name: "weather",
    description: "Current weather and 7-day forecast for a district (Open-Meteo).",
    inputSchema: { type: "object", properties: { district_id: int("District id") }, required: ["district_id"], additionalProperties: false },
    path: () => "/weather",
    query: pick("district_id"),
  },
  {
    name: "reference_data",
    description: "Look up a reference dataset: airports, constituencies (300 parliament seats), universities, fuel-prices (taka per litre), election-results (2018/2024/2026 by seat), railway-stations, post-offices (postcodes), trains (timetable), or river-registry (official list of 1,415 rivers).",
    inputSchema: { type: "object", properties: { dataset: { type: "string", enum: ["airports", "constituencies", "universities", "fuel-prices", "election-results", "railway-stations", "post-offices", "trains", "river-registry"] }, q: str("Optional search text"), district: str("District name"), type: str("Universities: public/private; airports: large/medium/small"), election_year: int("Election results: 2018, 2024 or 2026") }, required: ["dataset"], additionalProperties: false },
    path: (args) => `/${["airports", "constituencies", "universities", "fuel-prices", "election-results", "railway-stations", "post-offices", "trains", "river-registry"].includes(String(args.dataset)) ? String(args.dataset) : "airports"}`,
    query: pick("q", "district", "type", "election_year"),
  },
  {
    name: "bank_routing",
    description: "Find a bank branch's 9-digit routing number, or the branch for a routing number. Pass routing to look one up, or q/bank_code/district to search.",
    inputSchema: { type: "object", properties: { routing: str("9-digit routing number"), q: str("Branch or bank name"), bank_code: str("3-digit bank code"), district: str("District name") }, additionalProperties: false },
    path: (args) => (args.routing ? `/bank-branches/${String(args.routing).replace(/\D/g, "")}` : "/bank-branches"),
    query: (args) => (args.routing ? {} : { limit: 50, ...pick("q", "bank_code", "district")(args) }),
  },
  {
    name: "dse_stock_prices",
    description: "Latest Dhaka Stock Exchange prices. Pass code for one instrument (e.g. GP), or sort=-change_percent for top gainers.",
    inputSchema: { type: "object", properties: { code: str("DSE trading code"), sort: str("code, ltp, -ltp, change_percent, -change_percent") }, additionalProperties: false },
    path: (args) => (args.code ? `/stocks/${encodeURIComponent(String(args.code))}` : "/stocks"),
    query: (args) => (args.code ? {} : pick("sort")(args)),
  },
  {
    name: "commodity_prices",
    description: "Weekly Dhaka retail prices (rice, flour, lentils, oil, onion, fish, chicken, eggs, sugar, vegetables) from the Department of Agricultural Marketing. Pass item for one item, or history=true with item for its weekly series.",
    inputSchema: { type: "object", properties: { item: str("Item key, e.g. rice-coarse"), q: str("Search names"), history: { type: "boolean" } }, additionalProperties: false },
    path: (args) => (args.history ? "/commodity-prices/history" : "/commodity-prices"),
    query: pick("item", "q"),
  },
  {
    name: "get_record",
    description: "Fetch one record by category and id, e.g. category=rivers id=1. Use after search_bangladesh.",
    inputSchema: { type: "object", properties: { category: str("Category slug from a search result"), id: int("Record id") }, required: ["category", "id"], additionalProperties: false },
    path: (args) => `/${encodeURIComponent(String(args.category))}/${Number(args.id)}`,
    query: () => ({}),
  },
];
