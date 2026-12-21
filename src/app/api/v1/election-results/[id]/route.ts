import { handleApi } from "@/lib/api-handler";
import { findReference } from "@/lib/reference";
import { errorResponse, optionsResponse } from "@/lib/response";

export const runtime = "nodejs";

export async function GET(request: Request, ctx: RouteContext<"/api/v1/election-results/[id]">) {
  return handleApi(request, async () => {
    const { id } = await ctx.params;
    const record = /^\d+$/.test(id) ? findReference("election-results", Number(id)) : null;
    if (!record) throw errorResponse("RECORD_NOT_FOUND", "No record with that id.", 404);
    return { data: record, cacheControl: "public, s-maxage=86400, stale-while-revalidate=604800" };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
