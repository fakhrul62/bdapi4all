import { prisma } from "@/lib/db";
import { getEncyclopediaCategory, encyclopediaCategories } from "@/lib/encyclopedia";

export const runtime = "nodejs";

import { parseReadQuery, projectGraphQL, QueryError, type ReadField } from "@/lib/graphql-query";
import { handleApi } from "@/lib/api-handler";
import { optionsResponse } from "@/lib/response";
import { checkApiKey } from "@/lib/api-key";
import { checkKey, DEFAULT_RATE_LIMIT, getClientIp } from "@/lib/rate-limit";
import { searchIndex } from "@/lib/search";
import { z } from "zod";

async function resolveField(field: ReadField): Promise<unknown> {
  const name = field.name;
  const args = field.arguments;

  if (name === "divisions") {
    return prisma.division.findMany({ take: Number(args.limit ?? 100), orderBy: { id: "asc" } });
  }
  if (name === "division" && args.id) {
    return prisma.division.findUnique({ where: { id: Number(args.id) } });
  }
  if (name === "districts") {
    return prisma.district.findMany({
      where: args.division_id ? { division_id: Number(args.division_id) } : undefined,
      take: Number(args.limit ?? 100),
      orderBy: { id: "asc" },
    });
  }
  if (name === "district" && args.id) {
    return prisma.district.findUnique({ where: { id: Number(args.id) } });
  }
  if (name === "upazilas") {
    return prisma.upazila.findMany({
      where: args.district_id ? { district_id: Number(args.district_id) } : undefined,
      take: Number(args.limit ?? 100),
      orderBy: { id: "asc" },
    });
  }
  if (name === "upazila" && args.id) {
    return prisma.upazila.findUnique({ where: { id: Number(args.id) } });
  }
  if (name === "unions") {
    return prisma.union.findMany({
      where: args.upazila_id ? { upazila_id: Number(args.upazila_id) } : undefined,
      take: Number(args.limit ?? 100),
      orderBy: { id: "asc" },
    });
  }
  if (name === "holidays") {
    return prisma.holiday.findMany({ take: Number(args.limit ?? 100), orderBy: { date: "asc" } });
  }
  if (name === "encyclopedia" && args.category) {
    const category = getEncyclopediaCategory(args.category);
    if (!category) return [];
    const delegate = (prisma as unknown as Record<string, { findMany: (a: unknown) => Promise<unknown[]> }>)[category.model];
    return delegate.findMany({ take: Number(args.limit ?? 50), orderBy: { id: "asc" } });
  }
  if (name === "encyclopediaCategories") {
    return encyclopediaCategories.map((c) => ({
      slug: c.slug,
      title: c.title,
      group: c.group,
      description: c.description,
    }));
  }
  if (name === "search" && args.q) {
    const { items } = await searchIndex({ q: String(args.q), limit: Math.min(Number(args.limit ?? 20), 50), offset: 0 });
    return items.map((item) => ({ ...item, _category: item.category }));
  }

  return null;
}

const bodySchema = z.object({ query: z.string().min(1).max(10_000), variables: z.record(z.string(), z.unknown()).default({}), operationName: z.string().optional() });

/** Each root field costs one request; search costs three. The first unit is charged by handleApi. */
function queryCost(fields: ReadField[]) {
  return fields.reduce((sum, field) => sum + (field.name === "search" ? 3 : 1), 0);
}

async function chargeExtra(request: Request, units: number) {
  if (units <= 0) return null;
  const key = await checkApiKey(request);
  const limit = key.status === "valid"
    ? await checkKey(`key:${key.apiKeyId}`, key.rateLimit, 60_000, units)
    : await checkKey(`ip:${getClientIp(request)}`, DEFAULT_RATE_LIMIT, 60_000, units);
  return limit.success ? null : Response.json(
    { errors: [{ message: `This query costs ${units + 1} requests and exceeds your remaining rate limit. Split it or retry after ${limit.retryAfter}s.` }] },
    { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
  );
}

async function execute(request: Request, query: string, variables: Record<string, unknown>, operationName: string | undefined, cacheControl: string) {
  try {
    const fields = parseReadQuery(query, variables, operationName);
    const rejected = await chargeExtra(request, queryCost(fields) - 1);
    if (rejected) return rejected;
    const data: Record<string, unknown> = Object.create(null);
    const resolved = await Promise.all(fields.map((field) => resolveField(field)));
    fields.forEach((field, index) => { data[field.alias ?? field.name] = projectGraphQL(resolved[index], field.fields); });
    return Response.json({ data }, { headers: { "Cache-Control": cacheControl, ...(cacheControl.startsWith("public") ? { "CDN-Cache-Control": cacheControl } : {}) } });
  } catch (error) {
    if (error instanceof QueryError) return Response.json({ errors: [{ message: error.message }] }, { status: 400 });
    throw error;
  }
}

export async function POST(request: Request) {
  return handleApi(request, async () => {
    const body = bodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ errors: [{ message: "Send a query string of at most 10,000 characters and an optional variables object." }] }, { status: 400 });
    return execute(request, body.data.query, body.data.variables, body.data.operationName, "no-store");
  });
}

/** GET /graphql?query=...&variables={...}: same as POST, but cacheable by the CDN. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const url = new URL(request.url);
    const query = url.searchParams.get("query");
    if (!query) {
      return { data: { message: "Send ?query= (GET, cacheable) or a POST body with a query field.", example: { query: "{ divisions { id name_en name_bn } }" } } };
    }
    let variables: Record<string, unknown> = {};
    try {
      variables = JSON.parse(url.searchParams.get("variables") || "{}");
    } catch {
      return Response.json({ errors: [{ message: "variables must be a JSON object." }] }, { status: 400 });
    }
    const body = bodySchema.safeParse({ query, variables, operationName: url.searchParams.get("operationName") ?? undefined });
    if (!body.success) return Response.json({ errors: [{ message: "The query must be at most 10,000 characters." }] }, { status: 400 });
    return execute(request, body.data.query, body.data.variables, body.data.operationName, "public, max-age=60, s-maxage=3600, stale-while-revalidate=600");
  });
}

export function OPTIONS() { return optionsResponse(); }
