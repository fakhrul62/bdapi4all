import { z } from "zod";
import airports from "../../data/reference/airports.json";
import constituencies from "../../data/reference/constituencies.json";
import fuelPrices from "../../data/reference/fuel-prices.json";
import universities from "../../data/reference/universities.json";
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
};

const pagingSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export function queryReference(name: string, url: URL) {
  const definition = referenceDatasets[name];
  if (!definition) throw errorResponse("NOT_FOUND", "Unknown dataset.", 404);
  const { page, limit } = pagingSchema.parse({ page: url.searchParams.get("page") ?? undefined, limit: url.searchParams.get("limit") ?? undefined });
  const q = url.searchParams.get("q")?.trim().toLowerCase();

  let records = definition.data.records;
  for (const filter of definition.filters) {
    const value = url.searchParams.get(filter);
    if (value === null || value === "") continue;
    records = records.filter((record) => String(record[filter] ?? "").toLowerCase() === value.trim().toLowerCase());
  }
  if (q) {
    records = records.filter((record) => definition.searchFields.some((field) => String(record[field] ?? "").toLowerCase().includes(q)));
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

export function findReference(name: string, id: number) {
  return referenceDatasets[name]?.data.records.find((record) => record.id === id) ?? null;
}
