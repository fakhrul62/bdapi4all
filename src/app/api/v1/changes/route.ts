import { handleApi } from "@/lib/api-handler";
import { recentChanges } from "@/lib/changes";
import { optionsResponse } from "@/lib/response";
import { SITE_URL } from "@/lib/site";

export const runtime = "nodejs";

/** GET /changes: recent data updates (also as Atom at /changes.atom). */
export async function GET(request: Request) {
  return handleApi(request, async () => ({
    data: await recentChanges(),
    meta: { atom: `${SITE_URL}/changes.atom`, note: "Poll this (cached 15 minutes) or subscribe to the Atom feed to learn when datasets change." },
    cacheControl: "public, s-maxage=900, stale-while-revalidate=900",
  }));
}

export function OPTIONS() {
  return optionsResponse();
}
