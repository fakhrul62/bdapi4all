import { recentChanges } from "@/lib/changes";
import { SITE_URL } from "@/lib/site";

export const revalidate = 900;

const escape = (text: string) => text.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

/** Atom feed of data updates, for feed readers and automation tools. */
export async function GET() {
  const changes = await recentChanges().catch(() => []);
  const updated = changes[0]?.updated ?? new Date().toISOString();
  const entries = changes.map((change) => `  <entry>
    <id>tag:bdapi4all.vercel.app,2026:${escape(change.id)}</id>
    <title>${escape(change.title)}</title>
    <updated>${change.updated}</updated>
    <link href="${escape(change.url)}"/>
    <category term="${escape(change.dataset)}"/>
    <summary>${escape(change.summary)}</summary>
  </entry>`).join("\n");
  const body = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>BDApi4All data updates</title>
  <id>${SITE_URL}/changes.atom</id>
  <link rel="self" href="${SITE_URL}/changes.atom"/>
  <link href="${SITE_URL}/api/v1/changes"/>
  <updated>${updated}</updated>
${entries}
</feed>
`;
  return new Response(body, { headers: { "Content-Type": "application/atom+xml; charset=utf-8", "Cache-Control": "public, max-age=900, s-maxage=900" } });
}
