/**
 * Load 2022 census area and population for divisions and districts from
 * data/census-2022.json (BBS Population and Housing Census 2022).
 *
 * An earlier version of this script generated these numbers from a formula
 * (area = 1500 + id * 10, ...) and marked them verified. This version:
 * - writes only figures that exist in the data file,
 * - clears the generated values everywhere else (including every upazila),
 * - never sets verified=true; a person checks the figures and sets that.
 *
 * Usage: npx tsx scripts/seed-geo-enrichment.ts [--dry-run]
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/db";

type CensusFile = {
  source: { publisher: string; dataset: string };
  divisions: Array<{ name_en: string; headquarters: string; area_km2: number; population_2022: number }>;
  districts: Array<{ name_en: string; area_km2: number; population_2022: number }>;
};

const SOURCE = "BBS Population and Housing Census 2022";
const dryRun = process.argv.includes("--dry-run");

function key(name: string) {
  return name.toLowerCase().replace(/[^a-z]/g, "");
}

async function main() {
  const census = JSON.parse(readFileSync(path.join(process.cwd(), "data", "census-2022.json"), "utf8")) as CensusFile;
  const divisionData = new Map(census.divisions.map((row) => [key(row.name_en), row]));
  const districtData = new Map(census.districts.map((row) => [key(row.name_en), row]));

  const divisions = await prisma.division.findMany();
  const districts = await prisma.district.findMany();
  const missing: string[] = [];

  const updates = [
    ...divisions.map((division) => {
      const row = divisionData.get(key(division.name_en));
      if (!row) missing.push(`division:${division.name_en}`);
      return prisma.division.update({
        where: { id: division.id },
        data: row
          ? { area: row.area_km2, population: row.population_2022, headquarters: row.headquarters, source: SOURCE, verified: false }
          : { area: null, population: null, headquarters: null, verified: false },
      });
    }),
    ...districts.map((district) => {
      const row = districtData.get(key(district.name_en));
      if (!row) missing.push(`district:${district.name_en}`);
      return prisma.district.update({
        where: { id: district.id },
        // District headquarters are not in the census tables; leave them empty rather than guess.
        data: row
          ? { area: row.area_km2, population: row.population_2022, headquarters: null, source: SOURCE, verified: false }
          : { area: null, population: null, headquarters: null, verified: false },
      });
    }),
  ];

  console.log(`Divisions matched: ${divisions.length - missing.filter((m) => m.startsWith("division")).length}/${divisions.length}`);
  console.log(`Districts matched: ${districts.length - missing.filter((m) => m.startsWith("district")).length}/${districts.length}`);
  if (missing.length) console.log("No census row for:", missing.join(", "));
  if (dryRun) {
    console.log("Dry run: nothing written.");
    return;
  }

  await prisma.$transaction(updates, { timeout: 120_000, maxWait: 20_000 });
  // Upazila figures were all generated; clear them until real per-upazila data is imported.
  const upazilas = await prisma.upazila.updateMany({
    data: { area: null, population: null, headquarters: null, verified: false },
  });
  console.log(`Updated ${divisions.length} divisions and ${districts.length} districts; cleared generated values on ${upazilas.count} upazilas.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
