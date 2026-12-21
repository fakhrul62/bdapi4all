import Script from "next/script";
import { CopyButton } from "@/components/ui/copy-button";
import { REPOSITORY_URL, SITE_URL } from "@/lib/site";

export const metadata = {
  title: "Integrations",
  description: "Embeddable widgets, an MCP server for AI assistants, and bulk data downloads for BDApi4All.",
};

const widgetSnippet = `<script src="${SITE_URL}/widgets/bdapi4all-widgets.js" defer></script>

<bd-address-picker lang="bn" name="address"></bd-address-picker>
<bd-prayer-times district-id="47" lang="bn"></bd-prayer-times>
<bd-holidays year="2027" upcoming limit="5"></bd-holidays>
<bd-bangla-date></bd-bangla-date>`;

const mcpSnippet = `{
  "mcpServers": {
    "bdapi4all": {
      "type": "http",
      "url": "${SITE_URL}/api/mcp"
    }
  }
}`;

const downloads = `# Every category as JSON or CSV (up to 5,000 rows per page; follow the Link header)
curl -L "${SITE_URL}/api/v1/export?category=districts&format=csv" -o districts.csv

# Boundary GeoJSON (divisions, districts, upazilas)
curl -L "${SITE_URL}/geo/districts.geojson" -o districts.geojson

# Weekly snapshots of all data are attached to GitHub releases:
# ${REPOSITORY_URL}/releases`;

function Snippet({ code, language }: { code: string; language: string }) {
  return (
    <div className="relative mt-4">
      <pre className="overflow-auto rounded-md bg-[#0d1117] p-4 text-sm text-green-300"><code data-language={language}>{code}</code></pre>
      <div className="absolute right-2 top-2"><CopyButton text={code} compact /></div>
    </div>
  );
}

export default function IntegrationsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Script src="/widgets/bdapi4all-widgets.js" strategy="afterInteractive" />
      <h1 className="font-heading text-4xl font-extrabold tracking-tight">Integrations</h1>
      <p className="mt-3 max-w-3xl text-lg text-muted-foreground">
        Use BDApi4All without writing API code: drop-in widgets for websites, an MCP server for AI assistants, and bulk downloads.
      </p>

      <section className="mt-8 rounded-lg border border-border/50 bg-card p-5">
        <h2 className="font-heading text-2xl font-bold">Website widgets</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          One script tag adds four elements. They work on any site and framework, in English or Bengali. The address picker
          emits a <code>change</code> event and, with a <code>name</code>, writes hidden form inputs for each level.
        </p>
        <Snippet code={widgetSnippet} language="html" />
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div><h3 className="mb-2 text-sm font-semibold">Address picker</h3><bd-address-picker lang="bn" /></div>
          <div><h3 className="mb-2 text-sm font-semibold">Prayer times</h3><bd-prayer-times district-id="47" /></div>
          <div><h3 className="mb-2 text-sm font-semibold">Upcoming holidays</h3><bd-holidays upcoming="" limit="5" /></div>
          <div><h3 className="mb-2 text-sm font-semibold">Today in the Bangla calendar</h3><bd-bangla-date /></div>
        </div>
      </section>

      <section className="mt-5 rounded-lg border border-border/50 bg-card p-5">
        <h2 className="font-heading text-2xl font-bold">MCP server for AI assistants</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Connect Claude, ChatGPT, Cursor or any Model Context Protocol client to <code>{SITE_URL}/api/mcp</code>. It offers
          read-only tools for search, districts, reverse geocoding, prayer times, holidays, exchange rates, the Bangla calendar,
          taka in words and weather. No key needed.
        </p>
        <Snippet code={mcpSnippet} language="json" />
      </section>

      <section className="mt-5 rounded-lg border border-border/50 bg-card p-5">
        <h2 className="font-heading text-2xl font-bold">Bulk data</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Download whole datasets for offline use or your own database. Keep the source attribution of each dataset
          (see <a className="underline" href="/sources">Data sources</a>).
        </p>
        <Snippet code={downloads} language="bash" />
      </section>
    </div>
  );
}
