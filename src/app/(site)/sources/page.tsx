const sources = [
  { name: "Postcodes", source: "MHNahib/bangladesh-postcodes-npm (MIT)", cadence: "Imported from a community dataset; reviewed before changes are applied.", note: "733 entries mapped to district IDs. Community reference data is marked verified: false; confirm delivery details with the postal service." },
  {
    name: "Geo data",
    source: "github.com/nuhil/bangladesh-geocode",
    cadence: "Seeded into Supabase; refreshed manually when upstream changes are reviewed.",
    note: "Provides divisions, districts, upazilas, unions, and district coordinates.",
  },
  {
    name: "Health facilities",
    source: "DGHS Facility Registry public report",
    cadence: "Manual snapshot import; source checked time is returned with each record.",
    note: "27,901 directory records; contact details are excluded and records remain unverified. The registry report does not state a reuse licence; records will be removed if DGHS objects.",
  },
  {
    name: "Census 2022",
    source: "BBS Population and Housing Census 2022 (division, district and upazila tables)",
    cadence: "Static until the next census.",
    note: "Division and district figures reconcile with each other; upazila figures add up to the district total in 28 of 31 fully covered districts (the rest contain city corporations).",
  },
  {
    name: "Boundaries and reverse geocoding",
    source: "geoBoundaries: BBS and OCHA ROAP (CC BY 3.0 IGO); divisions CC0",
    cadence: "Static; updated when new boundaries are published.",
    note: "Simplified GeoJSON for divisions, districts and upazilas, keyed to API ids.",
  },
  {
    name: "Official river list",
    source: "Ministry of Water Resources, 14 April 2025 (1,415 rivers)",
    cadence: "Re-imported when the ministry publishes a revision.",
    note: "Decoded exactly from the PDF's embedded font glyphs (no OCR); every division and district validated.",
  },
  {
    name: "Commodity prices",
    source: "Department of Agricultural Marketing weekly Dhaka retail price report",
    cadence: "Imported every Wednesday by GitHub Actions.",
    note: "33 items with week, month and year comparisons; each row's percentage changes are checked against its prices.",
  },
  {
    name: "Banks and routing numbers",
    source: "Bangladesh Bank BEFTN routing list (2021 snapshot, Apache-2.0 compilation)",
    cadence: "Static snapshot.",
    note: "10,032 branches of 59 banks. Confirm routing numbers with the bank before a transfer.",
  },
  {
    name: "Stock prices",
    source: "Dhaka Stock Exchange latest share price page",
    cadence: "Read at most every 15 minutes.",
    note: "About 385 instruments. Not investment advice.",
  },
  {
    name: "Transport, civic and education lists",
    source: "OurAirports (public domain), GeoNames post offices (CC BY 4.0), Wikipedia (CC BY-SA: constituencies, election results, universities, railway stations), clockplot (MIT: train timetable)",
    cadence: "Refreshed when sources change.",
    note: "Each response's meta carries its source and licence.",
  },
  {
    name: "Weather, air quality and fuel",
    source: "Open-Meteo (CC BY 4.0); Energy and Mineral Resources Division notices",
    cadence: "Weather every 30 minutes; fuel prices monthly.",
    note: "Weather and air quality are model output, not BMD or DoE readings.",
  },
  {
    name: "Prayer times",
    source: "adhan-js calculation",
    cadence: "Calculated per request and cached for 1 hour.",
    note: "Uses district coordinates or supplied coordinates with Asia/Dhaka output.",
  },
  {
    name: "Holidays",
    source: "Curated JSON",
    cadence: "Updated annually after public holiday lists are confirmed.",
    note: "Current data is intentionally explicit and reviewable.",
  },
  {
    name: "Exchange rates",
    source: "Bangladesh Bank",
    cadence: "Imported daily by Vercel Cron at 06:00 Bangladesh time.",
    note: "Stored in Supabase and cached for public API requests.",
  },
  {
    name: "Mobile operators",
    source: "Maintained static prefix list",
    cadence: "Updated when BTRC/operator prefix allocation changes.",
    note: "Covers 013-019 Bangladesh mobile prefixes.",
  },
  {
    name: "Bangladesh encyclopedia",
    source: "Wikipedia, Bengali Wikipedia, curated seed data, and admin-reviewed enrichment",
    cadence: "Expanded by import scripts and checked by weekly data-quality cron.",
    note: "Records expose source, source_url, verified, and needs_image so developers can decide how strict their app should be.",
  },
];

const transparency = [
  {
    label: "verified: true",
    text: "The record has a source-backed URL from an enrichment/import pipeline or admin review. It is still open to correction if a better official source appears.",
  },
  {
    label: "verified: false",
    text: "The record is useful as seed/reference data, but it needs manual review before being treated as authoritative.",
  },
  {
    label: "source",
    text: "Identifies where the record came from, such as wikipedia, wikipedia_search, google_books, open_library, curated_seed, or ai_generated.",
  },
  {
    label: "needs_image",
    text: "True means no confirmed reusable image URL is attached yet. The API does not invent image URLs.",
  },
];

export const metadata = { title: "Data Sources", description: "Where every BDApi4All dataset comes from, its licence and how often it is updated." };

/** schema.org Dataset markup so search engines can list the datasets. */
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "DataCatalog",
  name: "BDApi4All",
  description: "Free, open REST API of Bangladesh data.",
  url: "https://bdapi4all.vercel.app",
  dataset: sources.map((source) => ({
    "@type": "Dataset",
    name: `Bangladesh ${source.name}`,
    description: `${source.note} Source: ${source.source}.`,
    isAccessibleForFree: true,
    spatialCoverage: { "@type": "Place", name: "Bangladesh" },
    distribution: { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: "https://bdapi4all.vercel.app/api/v1" },
  })),
};

export default function SourcesPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <h1 className="font-heading text-4xl font-extrabold tracking-tight">Data Sources</h1>
      <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
        Source transparency matters for developer trust. This page explains where each dataset comes from and how it is maintained.
      </p>

      <div className="mt-8 space-y-4">
        {sources.map((source) => (
          <section key={source.name} className="rounded-lg border border-border/50 bg-card p-5">
            <h2 className="font-heading text-2xl font-bold">{source.name}</h2>
            <dl className="mt-4 grid gap-4 text-sm md:grid-cols-3">
              <div>
                <dt className="font-semibold">Source</dt>
                <dd className="mt-1 text-muted-foreground">{source.source}</dd>
              </div>
              <div>
                <dt className="font-semibold">Update Cadence</dt>
                <dd className="mt-1 text-muted-foreground">{source.cadence}</dd>
              </div>
              <div>
                <dt className="font-semibold">Notes</dt>
                <dd className="mt-1 text-muted-foreground">{source.note}</dd>
              </div>
            </dl>
          </section>
        ))}
      </div>

      <section className="mt-10 rounded-lg border border-border/50 bg-card p-5">
        <h2 className="font-heading text-2xl font-bold">Verified vs Unverified</h2>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          BDApi4All is transparent by design. Every encyclopedia record carries review fields so apps can show only verified records,
          include unverified records with a badge, or build their own moderation workflow.
        </p>
        <dl className="mt-5 grid gap-4 md:grid-cols-2">
          {transparency.map((item) => (
            <div key={item.label} className="rounded-md bg-muted/50 p-4">
              <dt className="font-mono text-sm font-semibold text-primary">{item.label}</dt>
              <dd className="mt-2 text-sm text-muted-foreground">{item.text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
