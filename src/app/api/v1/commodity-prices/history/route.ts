import { z } from "zod";
import { handleApi } from "@/lib/api-handler";
import { CACHE_TTL, withCache } from "@/lib/cache";
import { DAM_SOURCE } from "@/lib/commodity";
import { prisma } from "@/lib/db";
import { optionsResponse } from "@/lib/response";
import { dateSchema, parseSearchParams } from "@/lib/validators";

export const runtime = "nodejs";

const querySchema = z.object({
  item: z.string().trim().min(2).max(60),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
});

/** GET /commodity-prices/history?item=rice-coarse: weekly price series for one item. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const query = parseSearchParams(request, querySchema);
    const { data } = await withCache(`commodity:history:${query.item}:${query.from ?? ""}:${query.to ?? ""}`, CACHE_TTL.exchange, () =>
      prisma.commodityPrice.findMany({
        where: {
          item: query.item,
          report_date: {
            ...(query.from ? { gte: new Date(`${query.from}T00:00:00.000Z`) } : {}),
            ...(query.to ? { lte: new Date(`${query.to}T00:00:00.000Z`) } : {}),
          },
        },
        orderBy: { report_date: "asc" },
        select: { report_date: true, price_bdt: true, name_en: true, name_bn: true, unit_en: true },
      }),
    );
    const first = data[0];
    return {
      data: data.map((row) => ({ date: row.report_date.toISOString().slice(0, 10), price_bdt: row.price_bdt })),
      meta: { item: query.item, name_en: first?.name_en ?? null, name_bn: first?.name_bn ?? null, unit_en: first?.unit_en ?? null, points: data.length, source: DAM_SOURCE },
      cacheControl: "public, s-maxage=3600, stale-while-revalidate=3600",
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
