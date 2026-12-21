/**
 * Write every dataset to ./data-dump as JSON and CSV, plus the boundary GeoJSON and
 * reference files already in the repository. Reads Postgres directly (no HTTP), so
 * the snapshot matches the database exactly. Used by the weekly "Data snapshot" workflow.
 *   npx tsx scripts/build-data-dump.ts
 */
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../src/lib/db";
import { encyclopediaCategories } from "../src/lib/encyclopedia";

type Delegate = { findMany(args: Record<string, unknown>): Promise<Array<Record<string, unknown>>> };

const out = path.resolve("data-dump");
const PAGE = 5000;
const tables: Array<[name: string, model: string, orderBy: Record<string, "asc">]> = [
  ["divisions", "division", { id: "asc" }],
  ["districts", "district", { id: "asc" }],
  ["upazilas", "upazila", { id: "asc" }],
  ["unions", "union", { id: "asc" }],
  ["postcodes", "postcode", { id: "asc" }],
  ["holidays", "holiday", { id: "asc" }],
  ["exchange-rates", "exchangeRate", { id: "asc" }],
  ...encyclopediaCategories.map((category): [string, string, Record<string, "asc">] => [category.slug, category.model, { id: "asc" }]),
];

function csvCell(value: unknown) {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString() : Array.isArray(value) ? value.join(";") : typeof value === "object" ? JSON.stringify(value) : String(value);
  // Spreadsheet formula injection guard.
  if (/^\s*[=+@-]/.test(text) && typeof value !== "number") text = `'${text}`;
  return /[\r\n,"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(rows: Array<Record<string, unknown>>) {
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return [headers.join(","), ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(","))].join("\n");
}

async function readAll(model: string, orderBy: Record<string, "asc">) {
  const delegate = (prisma as unknown as Record<string, Delegate>)[model];
  const rows: Array<Record<string, unknown>> = [];
  for (let skip = 0; ; skip += PAGE) {
    const page = await delegate.findMany({ orderBy, skip, take: PAGE });
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

async function main() {
  for (const folder of ["json", "csv", "geo", "reference"]) await mkdir(path.join(out, folder), { recursive: true });
  const manifest = { generated_at: new Date().toISOString(), licence_note: "Each dataset keeps the licence and attribution listed at /sources and in docs/data-sources.md.", datasets: [] as Array<{ dataset: string; rows: number }> };

  for (const [name, model, orderBy] of tables) {
    const rows = await readAll(model, orderBy);
    await writeFile(path.join(out, "json", `${name}.json`), JSON.stringify(rows, null, 1));
    await writeFile(path.join(out, "csv", `${name}.csv`), toCsv(rows));
    manifest.datasets.push({ dataset: name, rows: rows.length });
    console.log(`${name}: ${rows.length} rows`);
  }

  for (const file of await readdir(path.join("public", "geo"))) await copyFile(path.join("public", "geo", file), path.join(out, "geo", file));
  for (const file of await readdir(path.join("data", "reference"))) await copyFile(path.join("data", "reference", file), path.join(out, "reference", file));

  await writeFile(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log(`Wrote ${manifest.datasets.length} datasets to ${out}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
