import { handleApi } from "@/lib/api-handler";
import { loadBanks, splitRouting } from "@/lib/banks";
import { errorResponse, optionsResponse } from "@/lib/response";

export const runtime = "nodejs";

/** GET /bank-branches/{routing}: look up a 9-digit BEFTN routing number. */
export async function GET(request: Request, ctx: RouteContext<"/api/v1/bank-branches/[routing]">) {
  return handleApi(request, async () => {
    const { routing } = await ctx.params;
    if (!/^\d{9}$/.test(routing)) throw errorResponse("INVALID_PARAMETER", "Routing numbers have 9 digits.", 400, { docsPath: "/docs/bank-branch" });
    const { byRouting, source } = await loadBanks();
    const branch = byRouting.get(routing);
    if (!branch) throw errorResponse("RECORD_NOT_FOUND", "No branch has that routing number in the snapshot. It may be new; confirm with the bank.", 404, { docsPath: "/docs/bank-branch" });
    return { data: { ...branch, parts: splitRouting(routing) }, meta: { source }, cacheControl: "public, s-maxage=604800, stale-while-revalidate=86400" };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
