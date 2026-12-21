import Link from "next/link";
import { notFound } from "next/navigation";
import { districtProfile, districtSlug, listDistricts } from "@/lib/district-profile";
import { SITE_URL } from "@/lib/site";

export const revalidate = 86400;
export const dynamicParams = true;

export async function generateStaticParams() {
  const districts = await listDistricts().catch(() => []);
  return districts.map((district) => ({ slug: districtSlug(district.name_en) }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await districtProfile(slug).catch(() => null);
  if (!profile) return { title: "District not found" };
  const { district } = profile;
  return {
    title: `${district.name_en} District (${district.name_bn})`,
    description: `${district.name_en} district, ${district.division.name_en} division, Bangladesh: population, upazilas, rivers, constituencies, postcodes and railway stations.`,
  };
}

const number = (value: number | null | undefined) => (value ? value.toLocaleString("en-IN") : "—");

export default async function DistrictPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await districtProfile(slug).catch(() => null);
  if (!profile) notFound();
  const { district, upazilas, facilities, rivers, constituencies, postOffices, stations } = profile;
  const density = district.population && district.area ? Math.round(district.population / district.area) : null;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AdministrativeArea",
    name: `${district.name_en} District`,
    alternateName: district.name_bn,
    containedInPlace: { "@type": "AdministrativeArea", name: `${district.division.name_en} Division` },
    ...(district.lat && district.lng ? { geo: { "@type": "GeoCoordinates", latitude: district.lat, longitude: district.lng } } : {}),
    url: `${SITE_URL}/districts/${slug}`,
  };
  const api = (path: string) => `/playground?endpoint=${path}`;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <p className="text-sm text-muted-foreground"><Link href="/districts" className="hover:text-primary">Districts</Link> / {district.division.name_en} division</p>
      <h1 className="mt-2 font-heading text-4xl font-extrabold tracking-tight">{district.name_en} <span className="text-muted-foreground">{district.name_bn}</span></h1>

      <dl className="mt-6 grid gap-3 sm:grid-cols-4">
        {[["Population (2022)", number(district.population)], ["Area", district.area ? `${number(district.area)} km²` : "—"], ["Density", density ? `${number(density)} / km²` : "—"], ["Upazilas", String(upazilas.length)]].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-border/50 bg-card p-4"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-xl font-bold">{value}</dd></div>
        ))}
      </dl>

      <section className="mt-8">
        <h2 className="font-heading text-2xl font-bold">Upazilas</h2>
        <table className="mt-3 w-full text-left text-sm">
          <thead><tr className="text-muted-foreground"><th className="py-2">Name</th><th>Population (2022)</th><th>Area</th></tr></thead>
          <tbody className="divide-y divide-border/50">
            {upazilas.map((upazila) => (
              <tr key={upazila.id}><td className="py-2">{upazila.name_en} <span className="text-muted-foreground">{upazila.name_bn}</span></td><td>{number(upazila.population)}</td><td>{upazila.area ? `${number(upazila.area)} km²` : "—"}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <section className="rounded-lg border border-border/50 bg-card p-5">
          <h2 className="font-heading text-xl font-bold">Rivers ({rivers.length})</h2>
          <p className="mt-2 text-sm text-muted-foreground">{rivers.slice(0, 40).map((river) => String(river.name_bn)).join(", ")}{rivers.length > 40 ? " …" : ""}</p>
        </section>
        <section className="rounded-lg border border-border/50 bg-card p-5">
          <h2 className="font-heading text-xl font-bold">Parliamentary seats ({constituencies.length})</h2>
          <p className="mt-2 text-sm text-muted-foreground">{constituencies.map((seat) => String(seat.name)).join(", ") || "—"}</p>
        </section>
        <section className="rounded-lg border border-border/50 bg-card p-5">
          <h2 className="font-heading text-xl font-bold">Post offices ({postOffices.length})</h2>
          <p className="mt-2 text-sm text-muted-foreground">{postOffices.slice(0, 30).map((office) => `${office.post_office} ${office.postcode}`).join(", ") || "—"}{postOffices.length > 30 ? " …" : ""}</p>
        </section>
        <section className="rounded-lg border border-border/50 bg-card p-5">
          <h2 className="font-heading text-xl font-bold">Railway stations ({stations.length})</h2>
          <p className="mt-2 text-sm text-muted-foreground">{stations.map((station) => String(station.name)).join(", ") || "—"}</p>
          <p className="mt-3 text-sm">Health facilities listed: <strong>{number(facilities)}</strong></p>
        </section>
      </div>

      <section className="mt-8 rounded-lg border border-border/50 bg-card p-5 text-sm">
        <h2 className="font-heading text-xl font-bold">Use this data</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li><code>GET /api/v1/districts/{district.id}</code> · <code>GET /api/v1/upazilas?district_id={district.id}</code></li>
          <li><code>GET /api/v1/prayer-times?district_id={district.id}</code> · <code>GET /api/v1/weather?district_id={district.id}</code></li>
          <li><code>GET /api/v1/river-registry?districts={encodeURIComponent(district.name_en)}</code></li>
          <li><Link className="underline" href={api("districts")}>Try it in the API explorer</Link></li>
        </ul>
      </section>
    </div>
  );
}
