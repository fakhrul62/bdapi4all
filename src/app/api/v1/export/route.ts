import { z } from "zod";
import { prisma } from "@/lib/db";
import { getEncyclopediaCategory } from "@/lib/encyclopedia";

import { handleApi } from "@/lib/api-handler";
import { errorResponse } from "@/lib/response";
import { optionsResponse } from "@/lib/response";

export const runtime = "nodejs";

type ExportFormat = "json" | "csv" | "xml";

const VALID_FORMATS: ExportFormat[] = ["json", "csv", "xml"];

const GEO_MODELS: Record<string, keyof typeof prisma> = {
  divisions: "division",
  districts: "district",
  upazilas: "upazila",
  unions: "union",
  holidays: "holiday",
};

function escapeXml(text: unknown): string {
  if (text === null || text === undefined) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toXml(records: Record<string, unknown>[], rootName: string): string {
  const items = records
    .map((record) => {
      const fields = Object.entries(record)
        .map(([key, value]) => {
          if (value === null || value === undefined) return "";
          if (Array.isArray(value)) {
            const items = value.map((v) => `<item>${escapeXml(v)}</item>`).join("");
            return `<${key}>${items}</${key}>`;
          }
          if (typeof value === "object") {
            return `<${key}>${escapeXml(JSON.stringify(value))}</${key}>`;
          }
          return `<${key}>${escapeXml(value)}</${key}>`;
        })
        .join("");
      return `<record>${fields}</record>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<${rootName}>${items}</${rootName}>`;
}

function toCsv(records: Record<string, unknown>[]): string {
  if (records.length === 0) return "";
  const headers = new Set<string>();
  for (const record of records) {
    for (const key of Object.keys(record)) {
      headers.add(key);
    }
  }
  const headerList = Array.from(headers);
  const lines = [headerList.join(",")];

  for (const record of records) {
    const values = headerList.map((header) => {
      const value = record[header];
      if (value === null || value === undefined) return "";
      let str = Array.isArray(value) ? value.join(";") : typeof value === "object" ? JSON.stringify(value) : String(value);
      if (/^[\s]*[=+@-]/.test(str) && typeof value !== "number") str = "'" + str;
      if (/[\r\n,"]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    });
    lines.push(values.join(","));
  }

  return lines.join("\n");
}

const EXPORT_MAX_ROWS = 5000;
const EXPORT_CACHE = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

export async function GET(request: Request) {
  return handleApi(request, async () => {
  const url = new URL(request.url);
  const category = url.searchParams.get("category");
  const format = (url.searchParams.get("format") ?? "json") as ExportFormat;

  if (!category) {
    throw errorResponse("MISSING_PARAMETER", "Parameter 'category' is required. Use ?category=<name>&format=<json|csv|xml>", 400, { docsPath: "/docs/export" });
  }
  if (!VALID_FORMATS.includes(format)) {
    throw errorResponse("INVALID_PARAMETER", `Unsupported format '${String(format).slice(0, 20).replace(/[^a-z0-9_-]/gi, "")}'. Supported: ${VALID_FORMATS.join(", ")}`, 400, { docsPath: "/docs/export" });
  }
  const { page, limit } = z.object({
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(EXPORT_MAX_ROWS).default(EXPORT_MAX_ROWS),
  }).parse({ page: url.searchParams.get("page") ?? undefined, limit: url.searchParams.get("limit") ?? undefined });

  let records: Record<string, unknown>[] = [];
  // Set only from the known-category tables below, never from the raw query value.
  let rootName = "";
  // Stable order so pages never overlap; fetch one extra row to detect truncation.
  const query = { orderBy: { id: "asc" }, skip: (page - 1) * limit, take: limit + 1 };

  const encCategory = getEncyclopediaCategory(category);
  if (encCategory) {
    const delegate = (prisma as unknown as Record<string, { findMany: (args: unknown) => Promise<Record<string, unknown>[]> }>)[encCategory.model];
    records = await delegate.findMany(query);
    rootName = encCategory.slug;
  } else if (Object.hasOwn(GEO_MODELS, category)) {
    rootName = Object.keys(GEO_MODELS).find((name) => name === category)!;
    const modelName = GEO_MODELS[rootName] as keyof typeof prisma;
    const delegate = prisma[modelName] as unknown as { findMany: (args: unknown) => Promise<Record<string, unknown>[]> };
    records = await delegate.findMany(query);
  } else {
    throw errorResponse("NOT_FOUND", `Category '${category.slice(0, 60).replace(/[^a-z0-9_-]/gi, "")}' not found. Available: divisions, districts, upazilas, unions, holidays, or any encyclopedia category.`, 404, { docsPath: "/docs/export" });
  }

  const safeName = rootName.replace(/[^a-z0-9-]/g, "");
  const truncated = records.length > limit;
  if (truncated) records = records.slice(0, limit);
  const nextUrl = truncated
    ? (() => { const next = new URL(url); next.searchParams.set("page", String(page + 1)); next.searchParams.set("limit", String(limit)); return next.toString(); })()
    : null;
  const pagingHeaders: Record<string, string> = {
    "X-Total-Returned": String(records.length),
    "X-Truncated": String(truncated),
    ...(nextUrl ? { Link: `<${nextUrl}>; rel="next"` } : {}),
  };

  if (format === "json") {
    return Response.json(
      {
        success: true,
        version: "v1",
        timestamp: new Date().toISOString(),
        data: records,
        meta: { category: safeName, count: records.length, format: "json", page, limit, truncated, next: nextUrl },
      },
      {
        headers: {
          ...pagingHeaders,
          "Content-Disposition": `attachment; filename="${safeName}${page > 1 ? `-page-${page}` : ""}.json"`,
          "Cache-Control": EXPORT_CACHE,
        },
      },
    );
  }

  if (format === "csv") {
    return new Response(toCsv(records), {
      headers: {
        ...pagingHeaders,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeName}${page > 1 ? `-page-${page}` : ""}.csv"`,
        "Cache-Control": EXPORT_CACHE,
      },
    });
  }

  return new Response(toXml(records, safeName), {
    headers: {
      ...pagingHeaders,
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeName}${page > 1 ? `-page-${page}` : ""}.xml"`,
      "Cache-Control": EXPORT_CACHE,
    },
  });
  });
}

export function OPTIONS() {
  return optionsResponse();
}
