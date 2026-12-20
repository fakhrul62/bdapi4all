import { endpointDefinitions, endpointGroups } from "@/lib/developer-content";
import { baseHeaders } from "@/lib/response";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/** GET /api/v1: discovery index of every endpoint, grouped. */
export function GET() {
  const body = {
    success: true,
    version: "v1",
    data: {
      name: "BDApi4All",
      description: "Free REST API for Bangladesh data.",
      base_url: `${SITE_URL}/api/v1`,
      documentation: `${SITE_URL}/docs`,
      openapi: `${SITE_URL}/openapi.json`,
      llms_txt: `${SITE_URL}/llms.txt`,
      authentication: "Optional. Send X-API-Key for a higher rate limit. Anonymous limit: 100 requests per minute.",
      groups: endpointGroups.map((group) => ({
        name: group,
        endpoints: endpointDefinitions
          .filter((endpoint) => endpoint.group === group)
          .map((endpoint) => ({
            title: endpoint.title,
            method: endpoint.method,
            path: `/api/v1${endpoint.path}`,
            summary: endpoint.summary,
            docs: `${SITE_URL}/docs/${endpoint.slug}`,
          })),
      })),
    },
  };
  return new Response(JSON.stringify(body), {
    headers: baseHeaders({
      cacheControl: "public, max-age=300, s-maxage=86400, stale-while-revalidate=86400",
      headers: { "Content-Type": "application/json" },
    }),
  });
}
