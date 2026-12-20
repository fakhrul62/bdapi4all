import * as cheerio from "cheerio";

export type ScrapedExchangeRate = {
  currency_code: string;
  currency_name: string;
  buying_rate: number;
  selling_rate: number;
};

/** ISO 4217 names for the currencies Bangladesh Bank publishes. */
export const CURRENCY_NAMES: Record<string, string> = {
  USD: "US Dollar", EUR: "Euro", GBP: "Pound Sterling", JPY: "Japanese Yen", AUD: "Australian Dollar",
  CAD: "Canadian Dollar", CHF: "Swiss Franc", CNY: "Chinese Yuan", CNH: "Chinese Yuan (Offshore)",
  SGD: "Singapore Dollar", HKD: "Hong Kong Dollar", INR: "Indian Rupee", SEK: "Swedish Krona",
  NOK: "Norwegian Krone", DKK: "Danish Krone", SAR: "Saudi Riyal", AED: "UAE Dirham", KWD: "Kuwaiti Dinar",
  QAR: "Qatari Riyal", OMR: "Omani Rial", BHD: "Bahraini Dinar", MYR: "Malaysian Ringgit", KRW: "South Korean Won",
  NZD: "New Zealand Dollar", THB: "Thai Baht", RUB: "Russian Ruble", PKR: "Pakistani Rupee", LKR: "Sri Lankan Rupee",
  NPR: "Nepalese Rupee", BTN: "Bhutanese Ngultrum", MVR: "Maldivian Rufiyaa", ACU: "Asian Clearing Union Dollar",
};

export async function scrapeBangladeshBankRates() {
    const response = await fetch("https://www.bb.org.bd/en/index.php/econdata/exchangerate", {
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error("Exchange-rate source is unavailable.");
    const html = await response.text();
    const $ = cheerio.load(html);
    const rates: ScrapedExchangeRate[] = [];

    $("table tr").each((_, row) => {
      const cells = $(row)
        .find("td")
        .map((__, cell) => $(cell).text().replace(/\s+/g, " ").trim())
        .get();
      const code = cells.find((cell) => /^[A-Z]{3}$/.test(cell));
      const numbers = cells
        .map((cell) => Number(cell.replace(/,/g, "")))
        .filter((value) => Number.isFinite(value) && value > 0);

      if (code && numbers.length >= 2) {
        rates.push({
          currency_code: code,
          currency_name: CURRENCY_NAMES[code] ?? (cells[0] && cells[0] !== code ? cells[0] : code),
          buying_rate: numbers[0],
          selling_rate: numbers[1],
        });
      }
    });

    if (!rates.length) throw new Error("Exchange-rate source returned no usable rates; existing rates were preserved.");
    return rates;
}
