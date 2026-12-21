import { z } from "zod";
import airports from "../../data/reference/airports.json";
import constituencies from "../../data/reference/constituencies.json";
import fuelPrices from "../../data/reference/fuel-prices.json";
import universities from "../../data/reference/universities.json";
import electionResults from "../../data/reference/election-results.json";
import railwayStations from "../../data/reference/railway-stations.json";
import postOffices from "../../data/reference/post-offices.json";
import trains from "../../data/reference/trains.json";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { errorResponse } from "@/lib/response";

/**
 * Small reference datasets shipped as JSON in the repository (each file records its
 * source and licence). They are bundled with the code: no database round trip.
 */
type Dataset = {
  dataset: string;
  title: string;
  source: Record<string, string>;
  notes?: string;
  records: Array<Record<string, unknown> & { id: number }>;
};

type Definition = {
  data: Dataset;
  /** Fields searched by ?q= */
  searchFields: string[];
  /** Exact-match filters (case-insensitive) allowed as query parameters. */
  filters: string[];
};

export const referenceDatasets: Record<string, Definition> = {
  airports: { data: airports as Dataset, searchFields: ["name", "municipality", "iata", "icao"], filters: ["iata", "icao", "type", "scheduled_service"] },
  constituencies: { data: constituencies as Dataset, searchFields: ["name", "district", "area"], filters: ["district"] },
  universities: { data: universities as Dataset, searchFields: ["name", "acronym", "location"], filters: ["type", "division", "category", "acronym"] },
  "fuel-prices": { data: fuelPrices as Dataset, searchFields: ["fuel", "name_en"], filters: ["fuel"] },
  "post-offices": { data: postOffices as Dataset, searchFields: ["post_office", "thana", "district", "postcode"], filters: ["postcode", "district", "division", "thana", "office_type"] },
  trains: { data: trains as Dataset, searchFields: ["name", "origin", "destination"], filters: ["origin", "destination", "off_day", "zone", "train_number"] },
  "railway-stations": { data: railwayStations as Dataset, searchFields: ["name", "district"], filters: ["district", "division", "status", "junction"] },
  "election-results": { data: electionResults as unknown as Dataset, searchFields: ["constituency", "district", "winner.candidate", "runner_up.candidate"], filters: ["election_year", "district", "constituency_number", "constituency", "winner.party"] },
};

const pagingSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

function read(record: Record<string, unknown>, field: string): unknown {
  return field.split(".").reduce<unknown>((value, key) => (value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined), record);
}

/** Large datasets stay out of the bundle and are read from disk once per instance. */
const diskDatasets: Record<string, { file: string; searchFields: string[]; filters: string[] }> = {
  "river-registry": { file: "river-registry.json", searchFields: ["name_bn", "local_names_bn", "districts", "districts_bn", "upazilas_bn"], filters: ["serial", "divisions", "districts", "districts_bn"] },
};
const diskCache = new Map<string, Promise<Definition>>();

export function loadDiskDataset(name: string) {
  const entry = diskDatasets[name];
  if (!entry) throw errorResponse("NOT_FOUND", "Unknown dataset.", 404);
  let loaded = diskCache.get(name);
  if (!loaded) {
    loaded = readFile(path.join(process.cwd(), "data", "reference", entry.file), "utf8").then((text) => ({
      data: JSON.parse(text) as Dataset,
      searchFields: entry.searchFields,
      filters: entry.filters,
    }));
    diskCache.set(name, loaded);
  }
  return loaded;
}

export function queryReference(name: string, url: URL, loaded?: Definition) {
  const definition = loaded ?? referenceDatasets[name];
  if (!definition) throw errorResponse("NOT_FOUND", "Unknown dataset.", 404);
  const { page, limit } = pagingSchema.parse({ page: url.searchParams.get("page") ?? undefined, limit: url.searchParams.get("limit") ?? undefined });
  const q = url.searchParams.get("q")?.trim().toLowerCase();

  let records = definition.data.records;
  for (const filter of definition.filters) {
    // Dotted filters (winner.party) are also accepted by their last part (?party=BNP).
    const value = url.searchParams.get(filter) ?? (filter.includes(".") ? url.searchParams.get(filter.split(".").pop()!) : null);
    if (value === null || value === "") continue;
    const wanted = value.trim().toLowerCase();
    records = records.filter((record) => {
      const found = read(record, filter);
      return Array.isArray(found) ? found.some((item) => String(item).toLowerCase() === wanted) : String(found ?? "").toLowerCase() === wanted;
    });
  }
  if (q) {
    records = records.filter((record) => definition.searchFields.some((field) => String(read(record, field) ?? "").toLowerCase().includes(q)));
  }

  const total = records.length;
  return {
    data: records.slice((page - 1) * limit, page * limit),
    meta: {
      pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
      dataset: definition.data.title,
      filters: definition.filters,
      source: definition.data.source,
      ...(definition.data.notes ? { notes: definition.data.notes } : {}),
    },
  };
}

export function findReference(name: string, id: number, loaded?: Definition) {
  return (loaded ?? referenceDatasets[name])?.data.records.find((record) => record.id === id) ?? null;
}
