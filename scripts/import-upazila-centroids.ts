/**
 * Set upazila lat/lng from boundary centroids (data/geo/upazila-centroids.json, computed
 * from geoBoundaries ADM3 polygons: BBS / OCHA ROAP, CC BY 3.0 IGO).
 * Only fills upazilas that have no coordinates unless --overwrite is passed.
 * Usage: npx tsx scripts/import-upazila-centroids.ts [--overwrite] [--dry-run]
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/db";

type CentroidFile = { centroids: Record<string, { lat: number; lng: number }> };

async function main() {
  const file = JSON.parse(readFileSync(path.join(process.cwd(), "data", "geo", "upazila-centroids.json"), "utf8")) as CentroidFile;
  const overwrite = process.argv.includes("--overwrite");
  const upazilas = await prisma.upazila.findMany({ select: { id: true, lat: true } });
  const updates = upazilas
    .filter((upazila) => file.centroids[upazila.id] && (overwrite || upazila.lat === null))
    .map((upazila) => {
      const { lat, lng } = file.centroids[upazila.id];
      return prisma.upazila.update({ where: { id: upazila.id }, data: { lat, lng } });
    });
  console.log(`${updates.length} of ${upazilas.length} upazilas will get coordinates.`);
  if (process.argv.includes("--dry-run") || updates.length === 0) return;
  await prisma.$transaction(updates, { timeout: 180_000, maxWait: 20_000 });
  console.log("Done.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
