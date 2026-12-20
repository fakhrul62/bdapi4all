import { CACHE_TTL, withCache } from "@/lib/cache";
import { prisma } from "@/lib/db";
import { handleApi } from "@/lib/api-handler";
import { optionsResponse } from "@/lib/response";
import { dhakaDateString, dhakaTodayUtcMidnight, secondsUntilDhakaMidnight } from "@/lib/dhaka-time";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleApi(request, async () => {
    const today = dhakaTodayUtcMidnight();
    const ttl = Math.min(CACHE_TTL.holidays, secondsUntilDhakaMidnight());
    const { data } = await withCache(`holidays:next:${dhakaDateString()}`, ttl, () =>
      prisma.holiday.findFirst({
        where: { date: { gte: today } },
        orderBy: { date: "asc" },
      }),
    );

    return {
      data,
      // "Next" changes at Dhaka midnight, so the CDN may only keep it until then.
      cacheControl: `public, s-maxage=${ttl}, stale-while-revalidate=300`,
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
