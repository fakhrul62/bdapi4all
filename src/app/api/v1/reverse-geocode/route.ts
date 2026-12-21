import { z } from "zod";
import { handleApi } from "@/lib/api-handler";
import { reverseGeocode } from "@/lib/boundaries";
import { CACHE_TTL, withCache } from "@/lib/cache";
import { prisma } from "@/lib/db";
import { errorResponse, optionsResponse } from "@/lib/response";
import { parseSearchParams } from "@/lib/validators";

export const runtime = "nodejs";

const querySchema = z.object({
  lat: z.coerce.number().min(20).max(27),
  lng: z.coerce.number().min(88).max(93),
});

/** GET /reverse-geocode?lat=23.81&lng=90.41: the division, district and upazila at a point. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const query = parseSearchParams(request, querySchema);
    // Round to about 11 m so nearby lookups share cache entries.
    const lat = Number(query.lat.toFixed(4));
    const lng = Number(query.lng.toFixed(4));
    const { data } = await withCache(`geo:reverse:${lat},${lng}`, CACHE_TTL.geo, async () => {
      const found = await reverseGeocode(lat, lng);
      const division = found.district && "division_id" in found.district && found.district.division_id
        ? await prisma.division.findUnique({ where: { id: found.district.division_id }, select: { id: true, name_en: true, name_bn: true } })
        : null;
      return { point: { lat, lng }, division, district: found.district, upazila: found.upazila, source: found.source };
    });

    if (!data.district && !data.upazila) {
      throw errorResponse("NOT_FOUND", "That point is not inside a Bangladeshi district (it may be at sea or across the border).", 404, { docsPath: "/docs/reverse-geocode" });
    }
    return {
      data,
      meta: { note: "Boundaries are simplified; points within a few hundred metres of a border can resolve to the neighbouring area." },
      cacheControl: "public, s-maxage=2592000, stale-while-revalidate=86400",
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
