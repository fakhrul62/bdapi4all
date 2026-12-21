import { handleApi } from "@/lib/api-handler";
import { findReference, loadDiskDataset } from "@/lib/reference";
import { errorResponse, optionsResponse } from "@/lib/response";

export const runtime = "nodejs";

/** GET /river-registry/{serial}: one river from the official list. */
export async function GET(request: Request, ctx: RouteContext<"/api/v1/river-registry/[id]">) {
  return handleApi(request, async () => {
    const { id } = await ctx.params;
    const record = /^\d+$/.test(id) ? findReference("river-registry", Number(id), await loadDiskDataset("river-registry")) : null;
    if (!record) throw errorResponse("RECORD_NOT_FOUND", "No river with that serial number (1-1415).", 404);
    return { data: record, cacheControl: "public, s-maxage=604800, stale-while-revalidate=86400" };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
