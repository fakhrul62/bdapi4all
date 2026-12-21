export const metadata = { title: "Changelog" };

export default function ChangelogPage() {
  const releases = [
    {
      version: "v1.4.0",
      date: "December 21, 2026",
      title: "Official river list, commodity prices and more datasets",
      description: "New official and open datasets, a page for every district, SDKs for more languages and a feed of data changes.",
      features: [
        "Official list of 1,415 rivers (Ministry of Water Resources) and weekly Dhaka commodity prices (DAM)",
        "Banks and routing numbers, DSE share prices, election results, post offices, train timetable, railway stations",
        "2022 census population for 432 upazilas",
        "A page for each of the 64 districts; JSON-LD on the sources page",
        "Go, PHP and Dart (Flutter) SDKs; starter templates for Next.js, Flutter and Laravel",
        "Data changes feed (/api/v1/changes and /changes.atom) and a deprecation policy",
      ],
      fixes: ["Nilphamari and Jhenaidah 2022 populations corrected (a typo and a 2011 figure in the source table)"],
    },
    {
      version: "v1.3.0",
      date: "December 21, 2026",
      title: "Faster, more reliable, and real data",
      description: "Public responses are now served from the CDN, search is ranked, census figures are real, and new datasets and integrations are available.",
      features: [
        "CDN caching with ETag/304 for public data; cached responses do not use your rate limit",
        "Ranked, typo-tolerant search across every dataset, including geography",
        "BBS 2022 census area and population for divisions and districts; upazila coordinates",
        "2027 public holidays with general/executive-order category and moon-sighting flags",
        "New: Bangla (Bongabdo) and Hijri calendar, number-to-words, taka in words, vehicle plate validator",
        "New: weather and air quality per district, reverse geocoding, boundary GeoJSON",
        "New: self-serve API keys, embeddable widgets, an MCP server for AI assistants, weekly data snapshots",
        "?lang=bn|en adds localized name/title/description fields; GraphQL over GET is cacheable",
        "SDKs 1.1 with API keys, pagination helpers and smarter retries",
      ],
      fixes: [
        "Invalid parameters return 400 (was 422); an invalid API key returns 401 instead of being ignored",
        "Removed generated area and population figures that were not real census data",
        "Prayer times and holidays use the Dhaka date (they were a day behind between 00:00 and 06:00)",
        "Export pages through large datasets in a stable order and reports truncation",
        "The event stream is admin-only; validators are never cached by shared caches",
      ],
    },
    { version: "Portal update", date: "October 12, 2026", title: "A clearer, more useful developer portal", description: "Improved navigation, mobile layouts, documentation search, and live request workflows.", features: ["Mobile navigation and active page links", "Searchable documentation with direct links to the selected endpoint in the playground", "Copy feedback, request cancellation, loading states, and geography pagination"], fixes: ["Corrected stale homepage counts and removed simulated live status claims", "Added proper not-found pages for unknown documentation URLs"] },
    {
      version: "v1.2.0",
      date: "June 28, 2026",
      title: "Developer Platform Roadmap",
      description: "Converted the expanded developer feature wishlist into small implementation phases and published the roadmap in the developer portal.",
      features: [
        "Added a roadmap page grouped by query ergonomics, tooling, SDKs, events, data platform, and enterprise features",
        "Linked the roadmap from Docs and the main navigation",
        "Documented the immediate implementation order for shared query helpers and SDK foundations",
        "Added sparse fieldsets and multi-field sorting to encyclopedia list and search endpoints",
        "Added request_id payload values and X-Request-ID headers for handled API responses",
      ],
      fixes: [],
    },
    {
      version: "v1.0.0",
      date: "May 23, 2026",
      title: "Initial Release of BDApi4All (Phase 1)",
      description: "The first comprehensive REST API for Bangladesh is now live! Phase 1 includes mock data endpoints and a beautiful documentation site.",
      features: [
        "Geo & Location Endpoints (Divisions, Districts, Upazilas, Unions)",
        "Prayer Times Calculator",
        "Holidays and Exchange Rates",
        "Mobile Operator Validator",
      ],
      fixes: [],
    },
    {
      version: "v1.1.0",
      date: "June 2, 2026",
      title: "Developer Portal Expansion",
      description: "Added OpenAPI, API collections, live explorer, data browser, cookbook, tools, live status checks, source transparency, and rate-limit documentation.",
      features: [
        "OpenAPI 3.1 spec and Postman/Insomnia/VS Code REST exports",
        "Endpoint-specific API Explorer with code snippets",
        "Interactive Bangladesh geo data browser",
        "Developer cookbook and standalone API tools",
      ],
      fixes: ["Completed production backend wiring and Vercel deployment"],
    }
  ]

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="space-y-4 mb-12">
        <h1 className="font-heading text-4xl font-extrabold tracking-tight">Changelog</h1>
        <p className="text-lg text-muted-foreground">
          New updates and improvements to the BDApi4All platform.
        </p>
      </div>

      <div className="space-y-12 border-l border-border/50 ml-4 pl-8 relative">
        {[...releases].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).map((release, i) => (
          <div key={i} className="relative">
            <div className="absolute -left-[41px] top-1 w-4 h-4 rounded-full bg-primary ring-4 ring-background"></div>
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-baseline gap-2">
                <h2 className="text-2xl font-bold font-heading">{release.version}</h2>
                <span className="text-muted-foreground text-sm">{release.date}</span>
              </div>
              <h3 className="text-xl font-medium">{release.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{release.description}</p>
              
              {release.fixes.length > 0 && <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">{release.fixes.map(fix => <li key={fix}>{fix}</li>)}</ul>}
              {release.features.length > 0 && (
                <div className="space-y-2 mt-4">
                  <h4 className="font-semibold text-sm uppercase tracking-wider text-green-600 dark:text-green-400">Features</h4>
                  <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                    {release.features.map((feature, j) => (
                      <li key={j}>{feature}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
