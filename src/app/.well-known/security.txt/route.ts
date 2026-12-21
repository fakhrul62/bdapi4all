import { REPOSITORY_URL, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/** RFC 9116 security contact. Reports go through GitHub private vulnerability reporting. */
export function GET() {
  const expires = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
  const body = [
    `Contact: ${REPOSITORY_URL}/security/advisories/new`,
    `Policy: ${REPOSITORY_URL}/blob/main/SECURITY.md`,
    `Expires: ${expires}`,
    "Preferred-Languages: en, bn",
    `Canonical: ${SITE_URL}/.well-known/security.txt`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
