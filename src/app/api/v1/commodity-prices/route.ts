import { z } from "zod";
import { handleApi } from "@/lib/api-handler";
import { CACHE_TTL, withCache } from "@/lib/cache";
import { COMMODITY_SELECT, DAM_SOURCE } from "@/lib/commodity";
import { prisma } from "@/lib/db";
import { errorResponse, optionsResponse } from "@/lib/response";
import { dateSchema, parseSearchParams } from "@/lib/validators";

export const runtime = "nodejs";

const querySchema = z.object({
  date: dateSchema.optional(),
  item: z.string().trim().max(60).optional(),
  q: z.string().trim().max(60).optional(),
});

/** GET /commodity-prices: the latest (or ?date=) weekly Dhaka retail prices. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const query = parseSearchParams(request, querySchema);
    const { data } = await withCache(`commodity:${query.date ?? "latest"}:${query.item ?? ""}:${query.q ?? ""}`, CACHE_TTL.exchange, async () => {
      const latest = query.date
        ? await prisma.commodityPrice.findFirst({ where: { report_date: { lte: new Date(`${query.date}T00:00:00.000Z`) } }, orderBy: { report_date: "desc" }, select: { report_date: true } })
        : await prisma.commodityPrice.findFirst({ orderBy: { report_date: "desc" }, select: { report_date: true } });
      if (!latest) return null;
      const q = query.q?.toLowerCase();
      const rows = await prisma.commodityPrice.findMany({
        where: { report_date: latest.report_date, ...(query.item ? { item: query.item } : {}) },
        orderBy: { serial: "asc" },
        select: COMMODITY_SELECT,
      });
      const items = q ? rows.filter((row) => row.item.includes(q) || (row.name_en ?? "").toLowerCase().includes(q) || row.name_bn.includes(query.q!)) : rows;
      return { report_date: latest.report_date.toISOString().slice(0, 10), items };
    });
    if (!data) throw errorResponse("RECORD_NOT_FOUND", "No price report on or before that date.", 404, { docsPath: "/docs/commodity-prices" });
    return {
      data: data.items,
      meta: { report_date: data.report_date, count: data.items.length, currency: "BDT", source: DAM_SOURCE },
      cacheControl: query.date ? "public, s-maxage=604800, stale-while-revalidate=86400" : "public, s-maxage=3600, stale-while-revalidate=3600",
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
