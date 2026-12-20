/**
 * Replace one year's holidays from data/holidays-<year>.json.
 * Usage: npx tsx scripts/seed-holidays.ts 2027 [--dry-run]
 *
 * Each year's file records its source (the Ministry of Public Administration gazette).
 * Moon-dependent dates may move by a day: edit the file and re-run when the final date
 * is announced.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/db";

type HolidayFile = {
  year: number;
  source: { authority: string; retrieved_via?: string };
  holidays: Array<{
    date: string;
    name_en: string;
    name_bn: string;
    type: string;
    category: string;
    moon_dependent: boolean;
    region: string | null;
  }>;
};

async function main() {
  const year = Number(process.argv[2]);
  if (!Number.isInteger(year)) throw new Error("Pass the year, for example: npx tsx scripts/seed-holidays.ts 2027");
  const file = JSON.parse(readFileSync(path.join(process.cwd(), "data", `holidays-${year}.json`), "utf8")) as HolidayFile;
  const rows = file.holidays.map((holiday) => {
    if (!holiday.date.startsWith(`${year}-`)) throw new Error(`${holiday.name_en} is dated ${holiday.date}, outside ${year}.`);
    return {
      date: new Date(`${holiday.date}T00:00:00.000Z`),
      name_en: holiday.name_en,
      name_bn: holiday.name_bn,
      type: holiday.type,
      category: holiday.category,
      moon_dependent: holiday.moon_dependent,
      region: holiday.region,
      source: file.source.authority,
    };
  });

  console.log(`${rows.length} holidays for ${year} from ${file.source.authority}`);
  if (process.argv.includes("--dry-run")) return;

  const from = new Date(Date.UTC(year, 0, 1));
  const to = new Date(Date.UTC(year + 1, 0, 1));
  const [removed, created] = await prisma.$transaction([
    prisma.holiday.deleteMany({ where: { date: { gte: from, lt: to } } }),
    prisma.holiday.createMany({ data: rows }),
  ], { maxWait: 20_000, timeout: 60_000 });
  console.log(`Replaced ${removed.count} existing rows with ${created.count}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
