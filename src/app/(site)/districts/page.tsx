import Link from "next/link";
import { districtSlug, listDistricts } from "@/lib/district-profile";

export const revalidate = 86400;
export const metadata = { title: "Districts of Bangladesh", description: "All 64 districts of Bangladesh with 2022 census population, upazilas, rivers, constituencies and postcodes." };

export default async function DistrictsPage() {
  const districts = await listDistricts().catch(() => []);
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-heading text-4xl font-extrabold tracking-tight">Districts of Bangladesh</h1>
      <p className="mt-3 text-lg text-muted-foreground">All {districts.length} districts with data from the API.</p>
      <ul className="mt-8 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {districts.map((district) => (
          <li key={district.id}>
            <Link href={`/districts/${districtSlug(district.name_en)}`} className="block rounded-md border border-border/50 bg-card px-4 py-3 hover:border-primary/40">
              <span className="font-semibold">{district.name_en}</span> <span className="text-muted-foreground">{district.name_bn}</span>
              <span className="block text-xs text-muted-foreground">{district.division.name_en} division{district.population ? ` · ${district.population.toLocaleString("en-IN")} people` : ""}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
