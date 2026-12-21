import { endpointDefinitions, endpointGroups } from "@/lib/developer-content";
import { REPOSITORY_URL, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/** https://llmstxt.org: a plain-text map of the API for AI assistants and agents. */
export function GET() {
  const sections = endpointGroups.map((group) => {
    const lines = endpointDefinitions
      .filter((endpoint) => endpoint.group === group)
      .map((endpoint) => `- [${endpoint.title}](${SITE_URL}/docs/${endpoint.slug}): ${endpoint.method} /api/v1${endpoint.path}. ${endpoint.summary}`);
    return `## ${group}\n\n${lines.join("\n")}`;
  });

  const body = `# BDApi4All

> Free, open-source REST API for Bangladesh data: geography (divisions, districts, upazilas, unions, postcodes), 2022 census figures, prayer times, public holidays, Bangladesh Bank exchange rates, mobile operators, validators, Bengali utilities, and an encyclopedia of people, places, culture, nature, history and sports. No API key is needed for normal use.

Base URL: ${SITE_URL}/api/v1
OpenAPI: ${SITE_URL}/openapi.json
Source code: ${REPOSITORY_URL}

Responses use one envelope: {"success": true, "version": "v1", "timestamp", "data", "meta"}. Errors use {"success": false, "error": {"code", "message", "docs"}}. Lists accept page, limit (max 100), fields and sort. Anonymous clients get 100 requests per minute; cached responses are free.

${sections.join("\n\n")}

## Optional

- [Data sources and licences](${SITE_URL}/sources)
- [Rate limits](${SITE_URL}/limits)
- [Status](${SITE_URL}/status)
`;

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=86400" },
  });
}
