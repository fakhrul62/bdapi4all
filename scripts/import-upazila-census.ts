/**
 * Load 2022 census population (and area where published) for upazilas from
 * data/geo/upazila-census-2022.json. Usage: npx tsx scripts/import-upazila-census.ts
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/db";
import { afterDataChange } from "../src/lib/data-change";

type File = { upazilas: Record<string, { population_2022: number; area_km2: number | null }> };

async function main() {
  const file = JSON.parse(readFileSync(path.join(process.cwd(), "data", "geo", "upazila-census-2022.json"), "utf8")) as File;
  const updates = Object.entries(file.upazilas).map(([id, row]) =>
    prisma.upazila.update({
      where: { id: Number(id) },
      data: { population: row.population_2022, area: row.area_km2, source: "BBS Population and Housing Census 2022", verified: false },
    }),
  );
  await prisma.$transaction(updates, { timeout: 180_000, maxWait: 20_000 });
  console.log(`Updated ${updates.length} upazilas.`, await afterDataChange());
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
