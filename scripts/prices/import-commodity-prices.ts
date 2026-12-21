/**
 * Load parsed DAM reports (from scripts/prices/fetch_dam.py) into commodity_prices.
 * Usage: npx tsx scripts/prices/import-commodity-prices.ts <reports.json>
 */
import { readFileSync } from "node:fs";
import { prisma } from "../../src/lib/db";
import { afterDataChange } from "../../src/lib/data-change";

type Item = {
  item: string | null; serial: number; name_bn: string; name_en: string | null; unit_bn: string | null; unit_en: string | null;
  price_bdt: number; last_week_bdt: number; change_vs_last_week_percent: number; last_month_bdt: number;
  change_vs_last_month_percent: number; last_year_bdt: number; change_vs_last_year_percent: number;
};
type Report = { report_date: string; source_url: string; items: Item[] };

async function main() {
  const reports = JSON.parse(readFileSync(process.argv[2], "utf8")) as Report[];
  let written = 0;
  for (const report of reports) {
    const reportDate = new Date(`${report.report_date}T00:00:00.000Z`);
    const items = report.items.filter((item) => item.item);
    await prisma.$transaction(items.map((item) => {
      const data = {
        serial: item.serial, name_bn: item.name_bn, name_en: item.name_en, unit_bn: item.unit_bn, unit_en: item.unit_en,
        price_bdt: item.price_bdt, last_week_bdt: item.last_week_bdt, change_vs_last_week_percent: item.change_vs_last_week_percent,
        last_month_bdt: item.last_month_bdt, change_vs_last_month_percent: item.change_vs_last_month_percent,
        last_year_bdt: item.last_year_bdt, change_vs_last_year_percent: item.change_vs_last_year_percent, source_url: report.source_url,
      };
      return prisma.commodityPrice.upsert({
        where: { report_date_item: { report_date: reportDate, item: item.item! } },
        create: { report_date: reportDate, item: item.item!, ...data },
        update: data,
      });
    }), { timeout: 120_000, maxWait: 20_000 });
    written += items.length;
  }
  console.log(`Upserted ${written} prices from ${reports.length} reports.`, await afterDataChange());
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
