import { prisma } from "@/lib/db";
import { runCronJob } from "@/lib/jobs";
import { scrapeBangladeshBankRates } from "@/lib/scraper";
import { optionsResponse } from "@/lib/response";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  return runCronJob(request, "exchange-rates", async () => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    const rates = await scrapeBangladeshBankRates();
    if (rates.length === 0) throw new Error("Bangladesh Bank page returned no rates; the page layout may have changed.");

    await prisma.$transaction(
      rates.map((rate) =>
        prisma.exchangeRate.upsert({
          where: { currency_code_date: { currency_code: rate.currency_code, date } },
          create: { ...rate, date },
          update: {
            currency_name: rate.currency_name,
            buying_rate: rate.buying_rate,
            selling_rate: rate.selling_rate,
          },
        }),
      ),
    );
    return { date, imported: rates.length };
  }, { invalidatesCache: true, leaseMs: 2 * 60_000 });
}

export function OPTIONS() {
  return optionsResponse();
}
