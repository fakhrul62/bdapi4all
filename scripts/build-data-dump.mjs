/**
 * Download every dataset from a running BDApi4All into ./data-dump as JSON and CSV,
 * plus boundary GeoJSON and a manifest. Used by the weekly "Data snapshot" workflow.
 *   DUMP_BASE_URL=https://bdapi4all.vercel.app node scripts/build-data-dump.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const base = (process.env.DUMP_BASE_URL || "https://bdapi4all.vercel.app").replace(/\/$/, "");
const out = path.resolve("data-dump");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url, attempt = 0) {
  const response = await fetch(url, { headers: { "User-Agent": "bdapi4all-data-dump" } });
  if (response.status === 429 && attempt < 5) {
    await sleep((Number(response.headers.get("retry-after")) || 10) * 1000);
    return get(url, attempt + 1);
  }
  if (!response.ok) throw new Error(`${url} -> HTTP ${response.status}`);
  return response;
}

async function exportAll(category, format) {
  const parts = [];
  let url = `${base}/api/v1/export?category=${category}&format=${format}`;
  let rows = 0;
  while (url) {
    const response = await get(url);
    if (format === "json") {
      const body = await response.json();
      parts.push(...body.data);
      rows += body.data.length;
    } else {
      const text = await response.text();
      parts.push(parts.length ? text.split("\n").slice(1).join("\n") : text);
      rows += Number(response.headers.get("x-total-returned") || 0);
    }
    url = /<([^>]+)>;\s*rel="next"/.exec(response.headers.get("link") || "")?.[1] ?? null;
  }
  return { content: format === "json" ? JSON.stringify(parts, null, 1) : parts.join("\n"), rows };
}

await mkdir(path.join(out, "json"), { recursive: true });
await mkdir(path.join(out, "csv"), { recursive: true });
await mkdir(path.join(out, "geo"), { recursive: true });

const graph = await (await get(`${base}/api/v1/graphql?query=${encodeURIComponent("{ encyclopediaCategories { slug } }")}`)).json();
// Category slugs become file names: accept only plain slugs from the API.
const categories = ["divisions", "districts", "upazilas", "unions", "holidays", ...graph.data.encyclopediaCategories.map((c) => c.slug)]
  .filter((slug) => typeof slug === "string" && /^[a-z0-9-]{1,60}$/.test(slug));
const manifest = { source: base, generated_at: new Date().toISOString(), licence_note: "Each dataset keeps the licence and attribution listed at /sources.", datasets: [] };

for (const category of categories) {
  const json = await exportAll(category, "json");
  await writeFile(path.join(out, "json", `${category}.json`), json.content);
  const csv = await exportAll(category, "csv");
  await writeFile(path.join(out, "csv", `${category}.csv`), csv.content);
  manifest.datasets.push({ category, rows: json.rows });
  console.log(`${category}: ${json.rows} rows`);
}
for (const dataset of ["airports", "constituencies", "universities", "fuel-prices"]) {
  const body = await (await get(`${base}/api/v1/${dataset}?limit=500`)).json();
  await writeFile(path.join(out, "json", `${dataset}.json`), JSON.stringify({ source: body.meta?.source, records: body.data }, null, 1));
  manifest.datasets.push({ category: dataset, rows: body.data.length });
}
for (const level of ["divisions", "districts", "upazilas"]) {
  await writeFile(path.join(out, "geo", `${level}.geojson`), await (await get(`${base}/geo/${level}.geojson`)).text());
}
await writeFile(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`Wrote ${manifest.datasets.length} datasets to ${out}`);
