import Link from "next/link";

export const metadata = { title: "Versioning & Deprecation Policy", description: "How BDApi4All changes its API without breaking your app." };

const deprecations = [
  {
    feature: "API key in the query string (?apikey=)",
    replacement: "Send the X-API-Key header (or Authorization: Bearer <key>).",
    announced: "1 January 2026",
    sunset: "30 June 2027",
    why: "Keys in URLs end up in server logs, browser history and Referer headers.",
  },
];

export default function DeprecationPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-heading text-4xl font-extrabold tracking-tight">Versioning & Deprecation Policy</h1>
      <div className="mt-6 space-y-4 text-muted-foreground">
        <p><strong className="text-foreground">/api/v1 is stable.</strong> Within v1 we only add things: new endpoints, new optional parameters and new fields. Existing fields keep their names, types and meaning.</p>
        <p><strong className="text-foreground">Breaking changes</strong> go into a new version (/api/v2). v1 keeps running for at least 12 months after v2 is released.</p>
        <p><strong className="text-foreground">Deprecations</strong> are announced here and in the <Link className="underline" href="/changelog">changelog</Link>, and affected responses carry the standard <code>Deprecation</code>, <code>Sunset</code> and <code>Link: rel=&quot;deprecation&quot;</code> headers for at least 6 months before removal.</p>
        <p><strong className="text-foreground">Data corrections</strong> (a wrong population figure, a misspelt name) are not breaking changes; they are listed in the <Link className="underline" href="/api/v1/changes">changes feed</Link>.</p>
      </div>
      <h2 className="mt-10 font-heading text-2xl font-bold">Current deprecations</h2>
      <div className="mt-4 space-y-3">
        {deprecations.map((item) => (
          <section key={item.feature} className="rounded-lg border border-border/50 bg-card p-5 text-sm">
            <h3 className="font-semibold">{item.feature}</h3>
            <p className="mt-2 text-muted-foreground">{item.why}</p>
            <p className="mt-2">Use instead: {item.replacement}</p>
            <p className="mt-1 text-muted-foreground">Announced {item.announced} · Removal on or after {item.sunset}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
