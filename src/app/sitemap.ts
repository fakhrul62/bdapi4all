import type { MetadataRoute } from "next";
import { guideSlugs } from "@/components/developer/guide-page";
import { endpointDefinitions } from "@/lib/developer-content";
import { SITE_URL } from "@/lib/site";
import { districtSlug, listDistricts } from "@/lib/district-profile";

const PAGES = ["", "/docs", "/playground", "/integrations", "/get-key", "/cookbook", "/tools", "/data", "/sources", "/status", "/limits", "/deprecation", "/changelog", "/roadmap", "/collections", "/dashboard"];

export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const districts = await listDistricts().catch(() => []);
  return [
    { url: `${SITE_URL}/districts`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.8 },
    ...districts.map((district) => ({ url: `${SITE_URL}/districts/${districtSlug(district.name_en)}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...PAGES.map((path) => ({ url: `${SITE_URL}${path}`, lastModified: now, changeFrequency: "weekly" as const, priority: path === "" ? 1 : 0.8 })),
    ...guideSlugs.map((slug) => ({ url: `${SITE_URL}/docs/${slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...endpointDefinitions.map((endpoint) => ({ url: `${SITE_URL}/docs/${endpoint.slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
