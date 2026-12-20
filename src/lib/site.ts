import { API_BASE_URL } from "@/lib/developer-content";

/** Public site origin, derived from the configured API base URL. */
export const SITE_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, "").replace(/\/$/, "");
export const REPOSITORY_URL = "https://github.com/fakhrul62/bdapi4all";
