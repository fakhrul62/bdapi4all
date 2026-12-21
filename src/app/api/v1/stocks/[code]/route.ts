import { handleApi } from "@/lib/api-handler";
import { DSE_SOURCE, loadQuotes } from "@/lib/dse";
import { errorResponse, optionsResponse } from "@/lib/response";

export const runtime = "nodejs";

/** GET /stocks/{code}: latest DSE price for one trading code, e.g. GP or SQURPHARMA. */
export async function GET(request: Request, ctx: RouteContext<"/api/v1/stocks/[code]">) {
  return handleApi(request, async () => {
    const { code } = await ctx.params;
    const { quotes, fetched_at } = await loadQuotes();
    const quote = quotes.find((item) => item.code === code.toUpperCase());
    if (!quote) throw errorResponse("RECORD_NOT_FOUND", "No DSE instrument with that trading code.", 404, { docsPath: "/docs/stocks" });
    return { data: quote, meta: { fetched_at, source: DSE_SOURCE }, cacheControl: "public, s-maxage=900, stale-while-revalidate=300" };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
