import { withCache } from "@/lib/cache";
import { errorResponse } from "@/lib/response";

export const DSE_SOURCE = {
  name: "Dhaka Stock Exchange (DSE) latest share price page",
  url: "https://www.dse.com.bd/markets/latest-share-price",
  note: "Prices as published by DSE, refreshed at most every 15 minutes. Not investment advice; confirm with DSE or your broker before trading.",
};

export type Quote = { code: string; ltp: number; change: number; change_percent: number; direction: "up" | "down" | "flat" };

const PAGE = "https://www.dse.com.bd/markets/latest-share-price?sort=code";
const ROW = /href="\/company\/([A-Z0-9&.-]+)"><span[^>]*>\1<\/span><span[^>]*>([\d,.]+)<\/span><span[^>]*style="color:var\(--(up|down|line|flat|neutral)[^"]*"[^>]*>([\s\S]*?)<\/span><\/span>/g;

export function parseQuotes(html: string): Quote[] {
  const quotes = new Map<string, Quote>();
  for (const match of html.matchAll(ROW)) {
    // Comment markers in the markup contain no digits, so reading numbers directly is enough.
    const numbers = match[4].match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
    const direction = match[3] === "up" ? "up" : match[3] === "down" ? "down" : "flat";
    const sign = direction === "down" ? -1 : 1;
    const value = (text: string | undefined) => Number((text ?? "0").replace(/,/g, ""));
    quotes.set(match[1], {
      code: match[1],
      ltp: value(match[2]),
      change: sign * value(numbers[0]),
      change_percent: sign * value(numbers[1]),
      direction,
    });
  }
  return [...quotes.values()].sort((a, b) => a.code.localeCompare(b.code));
}

export async function loadQuotes() {
  const { data } = await withCache("dse:quotes", 900, async () => {
    const response = await fetch(PAGE, {
      headers: { "User-Agent": "BDApi4All/1.0 (+https://bdapi4all.vercel.app)", Accept: "text/html" },
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    if (!response?.ok) throw errorResponse("SERVICE_UNAVAILABLE", "DSE prices are unavailable right now. Try again shortly.", 503);
    const quotes = parseQuotes(await response.text());
    if (quotes.length < 50) throw errorResponse("SERVICE_UNAVAILABLE", "DSE's page layout changed; prices could not be read.", 503);
    return { fetched_at: new Date().toISOString(), quotes };
  });
  return data;
}
