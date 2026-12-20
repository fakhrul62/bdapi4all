import { z } from "zod";
import { CACHE_TTL, withCache } from "@/lib/cache";
import { prisma } from "@/lib/db";
import { errorResponse } from "@/lib/response";
import { optionalIdSchema, parseSearchParams } from "@/lib/validators";

/** Weather and air quality come from Open-Meteo (https://open-meteo.com), CC BY 4.0. */
export const OPEN_METEO_ATTRIBUTION = {
  provider: "Open-Meteo",
  url: "https://open-meteo.com",
  licence: "CC BY 4.0",
  note: "Weather data by Open-Meteo.com. Forecasts are model output, not official BMD warnings.",
};

const locationSchema = z
  .object({
    district_id: optionalIdSchema,
    lat: z.coerce.number().min(20).max(27).optional(),
    lng: z.coerce.number().min(88).max(93).optional(),
  })
  .refine((query) => query.district_id || (query.lat !== undefined && query.lng !== undefined), {
    message: "Provide district_id or both lat and lng (inside Bangladesh).",
  });

export async function resolveLocation(request: Request) {
  const query = parseSearchParams(request, locationSchema);
  if (!query.district_id) {
    return { lat: Number(query.lat!.toFixed(3)), lng: Number(query.lng!.toFixed(3)), district: null };
  }
  const { data: district } = await withCache(`geo:district-point:${query.district_id}`, CACHE_TTL.geo, () =>
    prisma.district.findUnique({ where: { id: query.district_id }, select: { id: true, name_en: true, name_bn: true, lat: true, lng: true } }),
  );
  if (!district?.lat || !district.lng) {
    throw errorResponse("RECORD_NOT_FOUND", `District ${query.district_id} was not found or has no coordinates.`, 404, { docsPath: "/docs/weather" });
  }
  return { lat: district.lat, lng: district.lng, district: { id: district.id, name_en: district.name_en, name_bn: district.name_bn } };
}

export async function fetchOpenMeteo<T>(url: string) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "BDApi4All/1.0 (+https://bdapi4all.vercel.app)" },
    signal: AbortSignal.timeout(8_000),
  }).catch(() => null);
  if (!response?.ok) {
    throw errorResponse("SERVICE_UNAVAILABLE", "The weather provider is unavailable. Try again in a minute.", 503, { docsPath: "/docs/weather" });
  }
  return (await response.json()) as T;
}

/** WMO weather interpretation codes used by Open-Meteo. */
const WMO: Record<number, [string, string]> = {
  0: ["Clear sky", "পরিষ্কার আকাশ"], 1: ["Mainly clear", "প্রায় পরিষ্কার"], 2: ["Partly cloudy", "আংশিক মেঘলা"], 3: ["Overcast", "মেঘাচ্ছন্ন"],
  45: ["Fog", "কুয়াশা"], 48: ["Depositing rime fog", "ঘন কুয়াশা"],
  51: ["Light drizzle", "হালকা গুঁড়ি গুঁড়ি বৃষ্টি"], 53: ["Drizzle", "গুঁড়ি গুঁড়ি বৃষ্টি"], 55: ["Dense drizzle", "ঘন গুঁড়ি গুঁড়ি বৃষ্টি"],
  61: ["Light rain", "হালকা বৃষ্টি"], 63: ["Rain", "বৃষ্টি"], 65: ["Heavy rain", "ভারী বৃষ্টি"],
  80: ["Light showers", "হালকা বর্ষণ"], 81: ["Showers", "বর্ষণ"], 82: ["Violent showers", "প্রবল বর্ষণ"],
  95: ["Thunderstorm", "বজ্রঝড়"], 96: ["Thunderstorm with hail", "শিলাবৃষ্টিসহ বজ্রঝড়"], 99: ["Severe thunderstorm with hail", "প্রবল শিলাবৃষ্টিসহ বজ্রঝড়"],
};

export function describeWeather(code: number | null | undefined) {
  const entry = code === null || code === undefined ? undefined : WMO[code];
  return { code: code ?? null, description_en: entry?.[0] ?? "Unknown", description_bn: entry?.[1] ?? "অজানা" };
}

/** US EPA AQI bands. */
export function aqiCategory(aqi: number | null | undefined) {
  if (aqi === null || aqi === undefined) return null;
  const bands: Array<[number, string, string]> = [
    [50, "Good", "ভালো"], [100, "Moderate", "মাঝারি"], [150, "Unhealthy for sensitive groups", "সংবেদনশীলদের জন্য অস্বাস্থ্যকর"],
    [200, "Unhealthy", "অস্বাস্থ্যকর"], [300, "Very unhealthy", "খুব অস্বাস্থ্যকর"], [Infinity, "Hazardous", "বিপজ্জনক"],
  ];
  const [, en, bn] = bands.find(([limit]) => aqi <= limit)!;
  return { label_en: en, label_bn: bn };
}
