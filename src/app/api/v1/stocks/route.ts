import { z } from "zod";
import { handleApi } from "@/lib/api-handler";
import { DSE_SOURCE, loadQuotes } from "@/lib/dse";
import { optionsResponse } from "@/lib/response";
import { parseSearchParams } from "@/lib/validators";

export const runtime = "nodejs";

const querySchema = z.object({
  q: z.string().trim().max(20).optional(),
  direction: z.enum(["up", "down", "flat"]).optional(),
  sort: z.enum(["code", "ltp", "-ltp", "change_percent", "-change_percent"]).default("code"),
});

/** GET /stocks: latest DSE prices for every listed instrument. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const query = parseSearchParams(request, querySchema);
    const { quotes, fetched_at } = await loadQuotes();
    let data = quotes;
    if (query.q) data = data.filter((quote) => quote.code.includes(query.q!.toUpperCase()));
    if (query.direction) data = data.filter((quote) => quote.direction === query.direction);
    const key = query.sort.replace("-", "") as "code" | "ltp" | "change_percent";
    const descending = query.sort.startsWith("-");
    data = [...data].sort((a, b) => (key === "code" ? a.code.localeCompare(b.code) : (a[key] - b[key]) * (descending ? -1 : 1)));
    return {
      data,
      meta: { count: data.length, fetched_at, exchange: "DSE", currency: "BDT", source: DSE_SOURCE },
      cacheControl: "public, s-maxage=900, stale-while-revalidate=300",
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
