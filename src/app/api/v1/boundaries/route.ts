import { SITE_URL } from "@/lib/site";
import { baseHeaders } from "@/lib/response";

export const dynamic = "force-static";

/** GET /boundaries: links to the GeoJSON boundary files (served from the CDN). */
export function GET() {
  const levels = ["divisions", "districts", "upazilas"].map((level) => ({
    level,
    url: `${SITE_URL}/geo/${level}.geojson`,
    feature_id: "properties.id matches the id in the matching list endpoint (null when a shape has no record, such as Dhaka city thanas).",
  }));
  return new Response(JSON.stringify({
    success: true,
    version: "v1",
    data: {
      levels,
      format: "GeoJSON FeatureCollection, WGS 84, coordinates rounded to 4 decimal places (about 11 m)",
      source: "geoBoundaries: divisions CC0 1.0; districts and upazilas from BBS and OCHA ROAP, CC BY 3.0 IGO",
      attribution_required: "Bangladesh Bureau of Statistics (BBS), OCHA ROAP, via geoBoundaries (www.geoboundaries.org)",
    },
  }), { headers: baseHeaders({ cacheControl: "public, max-age=3600, s-maxage=604800", headers: { "Content-Type": "application/json" } }) });
}
