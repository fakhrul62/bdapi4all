import { prisma } from "@/lib/db";
import { loadDiskDataset, referenceDatasets } from "@/lib/reference";

export function districtSlug(name: string) {
  return name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export async function listDistricts() {
  return prisma.district.findMany({ orderBy: { name_en: "asc" }, select: { id: true, name_en: true, name_bn: true, population: true, division: { select: { name_en: true } } } });
}

/** Everything the API knows about one district, gathered for its public page. */
export async function districtProfile(slug: string) {
  const districts = await prisma.district.findMany({ include: { division: true } });
  const district = districts.find((item) => districtSlug(item.name_en) === slug);
  if (!district) return null;
  const name = district.name_en.toLowerCase();
  const [upazilas, facilities, rivers] = await Promise.all([
    prisma.upazila.findMany({ where: { district_id: district.id }, orderBy: { name_en: "asc" }, select: { id: true, name_en: true, name_bn: true, population: true, area: true } }),
    prisma.healthFacility.count({ where: { district_name: { equals: district.name_en, mode: "insensitive" } } }).catch(() => 0),
    loadDiskDataset("river-registry").then((set) => set.data.records.filter((river) => (river.districts as string[]).some((d) => d.toLowerCase() === name))),
  ]);
  const byDistrict = (dataset: string, field = "district") =>
    referenceDatasets[dataset].data.records.filter((record) => String(record[field] ?? "").toLowerCase() === name);
  return {
    district,
    upazilas,
    facilities,
    rivers,
    constituencies: byDistrict("constituencies"),
    postOffices: byDistrict("post-offices"),
    stations: byDistrict("railway-stations"),
  };
}
