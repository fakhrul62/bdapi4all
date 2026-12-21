import { handleApi } from "@/lib/api-handler";
import { queryReference } from "@/lib/reference";
import { optionsResponse } from "@/lib/response";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleApi(request, async () => ({
    ...queryReference("railway-stations", new URL(request.url)),
    cacheControl: "public, s-maxage=86400, stale-while-revalidate=604800",
  }));
}

export function OPTIONS() {
  return optionsResponse();
}
