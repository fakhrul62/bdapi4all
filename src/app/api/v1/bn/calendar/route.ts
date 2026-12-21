import { z } from "zod";
import { handleApi } from "@/lib/api-handler";
import { toBanglaDate, toHijriDate } from "@/lib/bn-calendar";
import { dhakaDateString, secondsUntilDhakaMidnight } from "@/lib/dhaka-time";
import { optionsResponse } from "@/lib/response";
import { dateSchema, parseSearchParams } from "@/lib/validators";

export const runtime = "nodejs";

const querySchema = z.object({ date: dateSchema.optional() });

/** GET /bn/calendar?date=YYYY-MM-DD: Bangla (Bongabdo) and Hijri date. Defaults to today in Dhaka. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const query = parseSearchParams(request, querySchema);
    const date = query.date ?? dhakaDateString();
    return {
      data: { gregorian: date, bangla: toBanglaDate(date), hijri: toHijriDate(date) },
      cacheControl: query.date
        ? "public, s-maxage=31536000, stale-while-revalidate=86400"
        : `public, s-maxage=${Math.min(3600, secondsUntilDhakaMidnight())}, stale-while-revalidate=60`,
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
