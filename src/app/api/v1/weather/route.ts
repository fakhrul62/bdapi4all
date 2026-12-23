import { handleApi } from "@/lib/api-handler";
import { CACHE_TTL, withCache } from "@/lib/cache";
import { describeWeather, fetchOpenMeteo, OPEN_METEO_ATTRIBUTION, resolveLocation } from "@/lib/open-meteo";
import { optionsResponse } from "@/lib/response";

export const runtime = "nodejs";

type Forecast = {
  current?: Record<string, number | string>;
  daily?: Record<string, Array<number | string>>;
};

/** GET /weather?district_id=47 or ?lat=&lng=: current conditions and a 7-day forecast. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const location = await resolveLocation(request);
    const { data } = await withCache(`weather:${location.lat},${location.lng}`, Math.min(CACHE_TTL.exchange, 1800), async () => {
      const url = new URL("https://api.open-meteo.com/v1/forecast");
      url.searchParams.set("latitude", String(location.lat));
      url.searchParams.set("longitude", String(location.lng));
      url.searchParams.set("timezone", "Asia/Dhaka");
      url.searchParams.set("forecast_days", "7");
      url.searchParams.set("current", "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,is_day");
      url.searchParams.set("daily", "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,uv_index_max");
      const forecast = await fetchOpenMeteo<Forecast>(url.toString());
      const daily = forecast.daily ?? {};
      const days = (daily.time ?? []).map((date, index) => ({
        date,
        ...describeWeather(Number(daily.weather_code?.[index])),
        temperature_max_c: daily.temperature_2m_max?.[index] ?? null,
        temperature_min_c: daily.temperature_2m_min?.[index] ?? null,
        precipitation_mm: daily.precipitation_sum?.[index] ?? null,
        precipitation_probability: daily.precipitation_probability_max?.[index] ?? null,
        uv_index_max: daily.uv_index_max?.[index] ?? null,
        sunrise: daily.sunrise?.[index] ?? null,
        sunset: daily.sunset?.[index] ?? null,
      }));
      const current = forecast.current ?? {};
      return {
        current: {
          time: current.time ?? null,
          ...describeWeather(Number(current.weather_code)),
          temperature_c: current.temperature_2m ?? null,
          feels_like_c: current.apparent_temperature ?? null,
          humidity_percent: current.relative_humidity_2m ?? null,
          precipitation_mm: current.precipitation ?? null,
          wind_speed_kmh: current.wind_speed_10m ?? null,
          wind_direction_deg: current.wind_direction_10m ?? null,
          is_day: current.is_day === 1,
        },
        daily: days,
      };
    }, { shared: true });

    return {
      data: { location, ...data },
      meta: { attribution: OPEN_METEO_ATTRIBUTION },
      cacheControl: "public, s-maxage=1800, stale-while-revalidate=600",
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
