import { handleApi } from "@/lib/api-handler";
import { loadDiskDataset, queryReference } from "@/lib/reference";
import { optionsResponse } from "@/lib/response";

export const runtime = "nodejs";

/** GET /river-registry: the official list of 1,415 rivers (Ministry of Water Resources, 2025). */
export async function GET(request: Request) {
  return handleApi(request, async () => ({
    ...queryReference("river-registry", new URL(request.url), await loadDiskDataset("river-registry")),
    cacheControl: "public, s-maxage=604800, stale-while-revalidate=86400",
  }));
}

export function OPTIONS() {
  return optionsResponse();
}
