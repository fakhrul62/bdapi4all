export class BdApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
    public docs?: string,
  ) {
    super(message);
    this.name = "BdApiError";
  }
}

type ApiResponse<T> = {
  success: boolean;
  version: string;
  request_id: string;
  timestamp: string;
  data: T;
  meta?: Record<string, unknown>;
  error?: { code: string; message: string; docs: string };
};

export type QueryParams = Record<string, string | number | boolean | undefined>;

export type BdApiClientOptions = {
  baseUrl?: string;
  /** Optional key for a higher rate limit. Sent as the X-API-Key header. */
  apiKey?: string;
  timeout?: number;
  retries?: number;
  retryDelay?: number;
  cache?: boolean;
  cacheTtl?: number;
  maxCacheEntries?: number;
};

type CacheEntry<T> = { value: T; expires: number };

const DEFAULT_BASE_URL = "https://bdapi4all.vercel.app/api/v1";

export class BdApiClient {
  private baseUrl: string;
  private apiKey?: string;
  private timeout: number;
  private retries: number;
  private retryDelay: number;
  private cacheEnabled: boolean;
  private cacheTtl: number;
  private maxCacheEntries: number;
  private cache = new Map<string, CacheEntry<unknown>>();

  constructor(options: BdApiClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    this.apiKey = options.apiKey;
    this.timeout = options.timeout ?? 10000;
    this.retries = options.retries ?? 3;
    this.retryDelay = options.retryDelay ?? 500;
    this.cacheEnabled = options.cache ?? true;
    this.cacheTtl = options.cacheTtl ?? 3600_000;
    const maxCacheEntries = options.maxCacheEntries ?? 1000;
    this.maxCacheEntries = Number.isFinite(maxCacheEntries)
      ? Math.max(0, Math.floor(maxCacheEntries))
      : 1000;
  }

  private buildUrl(path: string, params?: QueryParams): string {
    const url = new URL(`${this.baseUrl}${path}`);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  private getCacheKey(path: string, params?: QueryParams): string {
    const url = new URL(`${this.baseUrl}${path}`);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  private async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private rememberCacheEntry(key: string, entry: CacheEntry<unknown>) {
    if (this.maxCacheEntries === 0) return;
    this.cache.delete(key);
    if (this.cache.size >= this.maxCacheEntries) {
      const leastRecentlyUsed = this.cache.keys().next().value;
      if (leastRecentlyUsed !== undefined) this.cache.delete(leastRecentlyUsed);
    }
    this.cache.set(key, entry);
  }

  private async request<T>(path: string, params?: QueryParams): Promise<T> {
    return (await this.requestWithMeta<T>(path, params)).data;
  }

  /** Like the typed methods, but also returns `meta` (pagination and notes). */
  async requestWithMeta<T>(path: string, params?: QueryParams): Promise<{ data: T; meta?: Record<string, unknown> }> {
    const cacheKey = this.getCacheKey(path, params);

    if (this.cacheEnabled) {
      const cached = this.cache.get(cacheKey) as CacheEntry<{ data: T; meta?: Record<string, unknown> }> | undefined;
      if (cached && cached.expires > Date.now()) {
        this.cache.delete(cacheKey);
        this.cache.set(cacheKey, cached);
        return cached.value;
      }
      this.cache.delete(cacheKey);
    }

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.retries; attempt++) {
      let retryAfterMs: number | null = null;
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);
        const headers: Record<string, string> = { Accept: "application/json" };
        if (this.apiKey) headers["X-API-Key"] = this.apiKey;

        let response: Response;
        try {
          response = await fetch(this.buildUrl(path, params), { signal: controller.signal, headers });
        } finally {
          clearTimeout(timeoutId);
        }

        const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

        if (!response.ok || !payload?.success) {
          const error = new BdApiError(
            payload?.error?.code ?? `HTTP_${response.status}`,
            payload?.error?.message ?? `Request failed with status ${response.status}`,
            response.status,
            payload?.error?.docs,
          );
          // Only rate limits and server errors are worth retrying; 4xx means the request is wrong.
          if (response.status !== 429 && response.status < 500) throw error;
          const retryAfter = Number(response.headers.get("retry-after"));
          if (Number.isFinite(retryAfter) && retryAfter > 0) retryAfterMs = retryAfter * 1000;
          lastError = error;
        } else {
          const value = { data: payload.data, meta: payload.meta };
          if (this.cacheEnabled) {
            this.rememberCacheEntry(cacheKey, { value, expires: Date.now() + this.cacheTtl });
          }
          return value;
        }
      } catch (error) {
        if (error instanceof BdApiError && error.status !== 429 && error.status < 500) throw error;
        lastError = error instanceof Error ? error : new Error(String(error));
      }

      if (attempt < this.retries) {
        await this.sleep(retryAfterMs ?? this.retryDelay * Math.pow(2, attempt));
      }
    }

    throw lastError ?? new Error("Request failed");
  }

  /**
   * Iterate every item of a paginated list, fetching pages lazily.
   * for await (const district of client.paginate("/districts")) { ... }
   */
  async *paginate<T = unknown>(path: string, params: QueryParams = {}, pageSize = 100): AsyncGenerator<T> {
    for (let page = 1; page <= 1000; page++) {
      const { data, meta } = await this.requestWithMeta<T[]>(path, { ...params, page, limit: pageSize });
      for (const item of data) yield item;
      const pagination = meta?.pagination as { total_pages?: number } | undefined;
      if (!data.length || !pagination?.total_pages || page >= pagination.total_pages) return;
    }
  }

  clearCache(): void {
    this.cache.clear();
  }

  async getDivisions(params?: QueryParams) {
    return this.request<unknown[]>("/divisions", params);
  }

  async getDivision(id: number) {
    return this.request<unknown>(`/divisions/${id}`);
  }

  async getDistricts(params?: QueryParams) {
    return this.request<unknown[]>("/districts", params);
  }

  async getDistrict(id: number) {
    return this.request<unknown>(`/districts/${id}`);
  }

  async getUpazilas(params?: QueryParams) {
    return this.request<unknown[]>("/upazilas", params);
  }

  async getUpazila(id: number) {
    return this.request<unknown>(`/upazilas/${id}`);
  }

  async getUnions(params?: QueryParams) {
    return this.request<unknown[]>("/unions", params);
  }

  async getPostcodes(params?: QueryParams) {
    return this.request<unknown[]>("/postcodes", params);
  }

  async getGeocode(params: QueryParams) {
    return this.request<unknown>("/geocode", params);
  }

  async getPrayerTimes(params: QueryParams) {
    return this.request<unknown>("/prayer-times", params);
  }

  async getMonthlyPrayerTimes(params: QueryParams) {
    return this.request<unknown>("/prayer-times/monthly", params);
  }

  async getHolidays(params?: QueryParams) {
    return this.request<unknown>("/holidays", params);
  }

  async getHoliday(date: string) {
    return this.request<unknown>(`/holidays/${date}`);
  }

  async getNextHoliday() {
    return this.request<unknown>("/holidays/next");
  }

  async getExchangeRates() {
    return this.request<unknown>("/exchange-rates");
  }

  async getExchangeRate(currency: string) {
    return this.request<unknown>(`/exchange-rates/${currency}`);
  }

  async getExchangeRateHistory(params: QueryParams) {
    return this.request<unknown>("/exchange-rates/history", params);
  }

  async getMobileOperator(number: string) {
    return this.request<unknown>("/mobile/operator", { number });
  }

  async getMobileOperators() {
    return this.request<unknown[]>("/mobile/operators");
  }

  async validate(type: "nid" | "tin" | "mobile" | "postcode", value: string) {
    // The mobile validator's parameter is named `number`; the others match the type.
    return this.request<unknown>(`/validate/${type}`, { [type === "mobile" ? "number" : type]: value });
  }

  async toBengali(text: string) {
    return this.request<unknown>("/bn/to-bengali", { text });
  }

  async toEnglish(text: string) {
    return this.request<unknown>("/bn/to-english", { text });
  }

  async transliterate(text: string) {
    return this.request<unknown>("/bn/transliterate", { text });
  }

  async search(q: string, params?: QueryParams) {
    return this.request<unknown>("/search", { q, ...params });
  }

  async getEncyclopedia(category: string, params?: QueryParams) {
    return this.request<unknown>(`/${category}`, params);
  }

  async getEncyclopediaRecord(category: string, id: number) {
    return this.request<unknown>(`/${category}/${id}`);
  }

  async searchEncyclopedia(category: string, q: string, params?: QueryParams) {
    return this.request<unknown>(`/${category}/search`, { q, ...params });
  }

  async getHealth() {
    return this.request<unknown>("/health");
  }

  async getFixtures() {
    return this.request<unknown>("/fixtures");
  }

  async getFixture(slug: string) {
    return this.request<unknown>(`/fixtures/${slug}`);
  }

  async batch<T>(
    requests: Array<() => Promise<T>>,
    concurrency = 5,
  ): Promise<T[]> {
    const results: T[] = [];
    for (let i = 0; i < requests.length; i += concurrency) {
      const batch = requests.slice(i, i + concurrency);
      const batchResults = await Promise.all(batch.map((req) => req()));
      results.push(...batchResults);
    }
    return results;
  }

  async requestRaw<T>(path: string, params?: QueryParams): Promise<T> {
    return this.request<T>(path, params);
  }
}

export function createClient(options?: BdApiClientOptions): BdApiClient {
  return new BdApiClient(options);
}

export default BdApiClient;
