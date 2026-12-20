const headers = [
  { name: "RateLimit-Limit / -Remaining / -Reset", meaning: "Your limit, what is left, and seconds until the window resets (also sent as X-RateLimit-*). Omitted on responses the CDN may cache." },
  { name: "ETag", meaning: "Send it back as If-None-Match; an unchanged response comes back as 304 with no body." },
  { name: "Cache-Control / CDN-Cache-Control", meaning: "How long browsers and the CDN may reuse the response." },
  { name: "X-Response-Time", meaning: "Server-side response time measured by BDApi4All." },
  { name: "Retry-After", meaning: "Seconds to wait after a 429 response." },
];

const ttl = [
  ["Geography and census", "24 hours"],
  ["Encyclopedia and search", "24 hours"],
  ["Holidays", "24 hours (\"next\" until Dhaka midnight)"],
  ["Prayer times", "until Dhaka midnight (30 days with ?date=)"],
  ["Exchange rates", "1 hour"],
  ["Weather and air quality", "30 minutes"],
  ["Calendar and number utilities", "1 year (with explicit input)"],
  ["Validators", "never cached"],
];

export const metadata = { title: "Rate Limits & Caching" };

export default function LimitsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-heading text-4xl font-extrabold tracking-tight">Rate Limits & Caching</h1>
      <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
        BDApi4All is free and needs no key: anonymous clients get 100 requests per minute per IP, and a free key gets 300. Responses served from the CDN cache never reach the server and never count against your limit, so repeat requests for the same data are effectively unlimited.
      </p>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <section className="rounded-lg border border-border/50 bg-card p-5">
          <h2 className="font-heading text-2xl font-bold">Headers</h2>
          <dl className="mt-4 space-y-4">
            {headers.map((header) => (
              <div key={header.name}>
                <dt className="font-mono text-sm text-primary">{header.name}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{header.meaning}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-lg border border-border/50 bg-card p-5">
          <h2 className="font-heading text-2xl font-bold">Cache TTL</h2>
          <table className="mt-4 w-full text-left text-sm">
            <tbody className="divide-y divide-border/50">
              {ttl.map(([name, value]) => (
                <tr key={name}>
                  <td className="py-3">{name}</td>
                  <td className="py-3 text-right font-mono text-muted-foreground">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="mt-5 rounded-lg border border-border/50 bg-card p-5">
        <h2 className="font-heading text-2xl font-bold">429 Example</h2>
        <pre className="mt-4 overflow-auto rounded-md bg-[#0d1117] p-4 text-sm text-green-300">
          <code>{`{
  "success": false,
  "version": "v1",
  "timestamp": "2026-06-02T00:00:00.000Z",
  "error": {
    "code": "RATE_LIMITED",
    "message": "Rate limit exceeded.",
    "docs": "https://bdapi4all.vercel.app/docs/errors#rate_limited"
  }
}`}</code>
        </pre>
      </section>
    </div>
  );
}
