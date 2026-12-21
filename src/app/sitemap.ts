import type { MetadataRoute } from "next";
import { guideSlugs } from "@/components/developer/guide-page";
import { endpointDefinitions } from "@/lib/developer-content";
import { SITE_URL } from "@/lib/site";

const PAGES = ["", "/docs", "/playground", "/integrations", "/get-key", "/cookbook", "/tools", "/data", "/sources", "/status", "/limits", "/changelog", "/roadmap", "/collections", "/dashboard"];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    ...PAGES.map((path) => ({ url: `${SITE_URL}${path}`, lastModified: now, changeFrequency: "weekly" as const, priority: path === "" ? 1 : 0.8 })),
    ...guideSlugs.map((slug) => ({ url: `${SITE_URL}/docs/${slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...endpointDefinitions.map((endpoint) => ({ url: `${SITE_URL}/docs/${endpoint.slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
