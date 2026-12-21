import { prisma } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

export type Change = { id: string; title: string; summary: string; updated: string; url: string; dataset: string };

/**
 * Recent data updates, newest first: new commodity price reports, exchange-rate days,
 * holiday lists and scheduled-job refreshes. Consumers poll this (or the Atom feed)
 * instead of re-downloading datasets to find out what changed.
 */
export async function recentChanges(limit = 30): Promise<Change[]> {
  const [reports, rates, holidayYears, jobs] = await Promise.all([
    prisma.commodityPrice.groupBy({ by: ["report_date"], _count: { _all: true }, orderBy: { report_date: "desc" }, take: 8 }).catch(() => []),
    prisma.exchangeRate.groupBy({ by: ["date"], _count: { _all: true }, orderBy: { date: "desc" }, take: 8 }).catch(() => []),
    prisma.$queryRaw<Array<{ year: number; count: bigint }>>`SELECT EXTRACT(YEAR FROM date)::int AS year, COUNT(*) AS count FROM holidays GROUP BY 1 ORDER BY 1 DESC LIMIT 3`.catch(() => []),
    prisma.systemJob.findMany({ where: { last_status: "success", name: { in: ["encyclopedia-enrichment", "data-quality"] } } }).catch(() => []),
  ]);
  const changes: Change[] = [
    ...reports.map((report) => {
      const day = report.report_date.toISOString().slice(0, 10);
      return { id: `commodity-prices:${day}`, dataset: "commodity-prices", title: `Commodity prices for ${day}`, summary: `${report._count._all} items from the DAM weekly Dhaka retail report.`, updated: report.report_date.toISOString(), url: `${SITE_URL}/api/v1/commodity-prices?date=${day}` };
    }),
    ...rates.map((rate) => {
      const day = rate.date.toISOString().slice(0, 10);
      return { id: `exchange-rates:${day}`, dataset: "exchange-rates", title: `Bangladesh Bank exchange rates for ${day}`, summary: `${rate._count._all} currencies.`, updated: rate.date.toISOString(), url: `${SITE_URL}/api/v1/exchange-rates` };
    }),
    ...holidayYears.map((row) => ({ id: `holidays:${row.year}`, dataset: "holidays", title: `Public holidays ${row.year}`, summary: `${Number(row.count)} holidays published.`, updated: new Date(Date.UTC(row.year - 1, 10, 5)).toISOString(), url: `${SITE_URL}/api/v1/holidays?year=${row.year}` })),
    ...jobs.filter((job) => job.last_finished_at).map((job) => ({ id: `job:${job.name}:${job.last_finished_at!.toISOString().slice(0, 10)}`, dataset: "encyclopedia", title: `Encyclopedia ${job.name === "data-quality" ? "quality check" : "enrichment"} run`, summary: "Records were refreshed from their sources.", updated: job.last_finished_at!.toISOString(), url: `${SITE_URL}/api/v1/search?q=` })),
  ];
  return changes.sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, limit);
}
