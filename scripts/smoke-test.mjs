/**
 * Read-only smoke test. Runs in CI against the freshly built server and after every
 * production deployment against the live site:
 *   SMOKE_BASE_URL=https://bdapi4all.vercel.app SMOKE_PRODUCTION_DATA=1 node scripts/smoke-test.mjs
 */
import assert from "node:assert/strict";

const base = (process.env.SMOKE_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const productionData = process.env.SMOKE_PRODUCTION_DATA === "1";
let failures = 0;

async function check(name, fn) {
  try {
    await fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL ${name}: ${error.message}`);
  }
}

const get = (path, init) => fetch(base + path, { ...init, signal: AbortSignal.timeout(20_000) });

for (let attempt = 0; attempt < 30; attempt++) {
  try {
    const response = await get("/api/v1/health");
    if (response.ok) break;
  } catch {}
  if (attempt === 29) throw new Error("Server did not become healthy.");
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

for (const path of ["/", "/docs", "/playground", "/dashboard", "/status", "/openapi.json", "/robots.txt", "/sitemap.xml", "/llms.txt", "/.well-known/security.txt", "/api/v1", "/api/v1/health", "/districts", "/deprecation", "/changes.atom", "/api/v1/changes", "/api/data/area", "/api/v1/divisions", "/api/v1/export?category=divisions&format=csv"]) {
  await check(`GET ${path} is 200`, async () => assert.equal((await get(path)).status, 200));
}

await check("public data is CDN-cacheable with an ETag and answers 304 on revalidation", async () => {
  const first = await get("/api/v1/divisions");
  assert.match(first.headers.get("cache-control") ?? "", /public/);
  assert.match(first.headers.get("cdn-cache-control") ?? "", /s-maxage=\d+/);
  const etag = first.headers.get("etag");
  assert.ok(etag, "ETag header missing");
  const second = await get("/api/v1/divisions", { headers: { "If-None-Match": etag } });
  assert.equal(second.status, 304);
});

await check("security headers are present", async () => {
  const page = await get("/");
  assert.match(page.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
  assert.equal(page.headers.get("x-content-type-options"), "nosniff");
  const api = await get("/api/v1/divisions");
  assert.equal(api.headers.get("x-content-type-options"), "nosniff");
});

await check("validators are never cached by shared caches", async () => {
  const response = await get("/api/v1/validate/mobile?number=01711111111");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
});

await check("invalid input returns 400 with an error envelope", async () => {
  const response = await get("/api/v1/districts?page=0");
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, "INVALID_PARAMETER");
});

await check("an unknown API key returns 401", async () => {
  // A non-cacheable endpoint, so the answer always comes from the server.
  assert.equal((await get("/api/v1/validate/mobile?number=01711111111", { headers: { "X-API-Key": "bdapi_invalid_smoke_test_key" } })).status, 401);
});

await check("search works and paginates", async () => {
  const response = await get("/api/v1/search?q=Dhaka&limit=2");
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.ok(Array.isArray(body.data));
  assert.ok(body.meta.pagination.total >= body.data.length);
});

await check("CORS preflight allows API keys", async () => {
  const preflight = await get("/api/v1/divisions", { method: "OPTIONS", headers: { Origin: "https://example.com", "Access-Control-Request-Headers": "X-API-Key" } });
  assert.match(preflight.headers.get("access-control-allow-headers") ?? "", /X-API-Key/);
});

for (const path of ["/api/admin/keys", "/api/v1/events", "/api/cron/exchange-rates", "/api/cron/data-quality", "/api/cron/encyclopedia-enrichment", "/api/cron/keepalive", "/api/cron/maintenance"]) {
  await check(`${path} requires authentication`, async () => assert.equal((await get(path)).status, 401));
}

await check("GraphQL rejects bad queries and projects fields", async () => {
  const invalid = await get("/api/v1/graphql", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: "{ ! }" }) });
  assert.equal(invalid.status, 400);
  const valid = await get("/api/v1/graphql", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: "{ divisions(limit: 2) { id name_en } }" }) });
  assert.equal(valid.status, 200);
  const payload = await valid.json();
  assert.equal(payload.data.divisions.length, 2);
  assert.deepEqual(Object.keys(payload.data.divisions[0]).sort(), ["id", "name_en"]);
});

if (productionData) {
  await check("health ?deep=1 reports the database healthy", async () => {
    const body = await (await get("/api/v1/health?deep=1")).json();
    assert.equal(body.checks.find((check) => check.name === "database")?.status, "healthy");
  });
  await check("search finds Padma", async () => {
    const body = await (await get("/api/v1/search?q=Padma")).json();
    assert.ok(body.data.some((item) => item.name_en === "Padma"));
  });
  await check("census figures are real (Rangamati 6,116 km²)", async () => {
    const body = await (await get("/api/v1/districts?limit=100")).json();
    const rangamati = body.data.find((district) => district.name_en === "Rangamati");
    assert.equal(rangamati.area, 6116);
  });
  await check("district pages render real data", async () => {
    const html = await (await get("/districts/rangamati")).text();
    assert.match(html, /6,116/);
  });
  await check("upazila census figures are loaded", async () => {
    const body = await (await get("/api/v1/upazilas?district_id=47&limit=100")).json();
    assert.ok(body.data.some((upazila) => upazila.population > 0));
  });
  await check("next year's holidays are published", async () => {
    const year = new Date().getUTCFullYear() + (new Date().getUTCMonth() === 11 ? 1 : 0);
    const body = await (await get(`/api/v1/holidays?year=${year}`)).json();
    assert.ok(body.data.holidays.length > 0, `no holidays for ${year}`);
  });
}

if (failures) {
  console.error(`${failures} smoke check(s) failed against ${base}`);
  process.exit(1);
}
console.log(`All smoke checks passed against ${base}`);
