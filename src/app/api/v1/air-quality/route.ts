import { handleApi } from "@/lib/api-handler";
import { withCache } from "@/lib/cache";
import { aqiCategory, fetchOpenMeteo, OPEN_METEO_ATTRIBUTION, resolveLocation } from "@/lib/open-meteo";
import { optionsResponse } from "@/lib/response";

export const runtime = "nodejs";

type AirQuality = { current?: Record<string, number | string> };

/** GET /air-quality?district_id=47 or ?lat=&lng=: current US AQI and pollutant levels. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const location = await resolveLocation(request);
    const { data } = await withCache(`air:${location.lat},${location.lng}`, 1800, async () => {
      const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
      url.searchParams.set("latitude", String(location.lat));
      url.searchParams.set("longitude", String(location.lng));
      url.searchParams.set("timezone", "Asia/Dhaka");
      url.searchParams.set("current", "us_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide");
      const air = await fetchOpenMeteo<AirQuality>(url.toString());
      const current = air.current ?? {};
      const aqi = typeof current.us_aqi === "number" ? current.us_aqi : null;
      return {
        time: current.time ?? null,
        us_aqi: aqi,
        category: aqiCategory(aqi),
        pollutants_ug_m3: {
          pm2_5: current.pm2_5 ?? null,
          pm10: current.pm10 ?? null,
          nitrogen_dioxide: current.nitrogen_dioxide ?? null,
          sulphur_dioxide: current.sulphur_dioxide ?? null,
          ozone: current.ozone ?? null,
          carbon_monoxide: current.carbon_monoxide ?? null,
        },
      };
    }, { shared: true });

    return {
      data: { location, ...data },
      meta: { attribution: { ...OPEN_METEO_ATTRIBUTION, note: "Modelled air quality (CAMS via Open-Meteo), not readings from DoE monitoring stations." } },
      cacheControl: "public, s-maxage=1800, stale-while-revalidate=600",
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
