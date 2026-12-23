import { createHash } from "node:crypto";
import { runInBackground } from "@/lib/background";
import { redis } from "@/lib/redis";

export const CACHE_TTL = {
  geo: 60 * 60 * 24,
  prayer: 60 * 60,
  holidays: 60 * 60 * 24,
  exchange: 60 * 60,
  validators: 0,
  utilities: 60 * 60,
  encyclopedia: 60 * 60 * 24,
  status: 60,
} as const;

/**
 * Process memory is the main cache (bounded, survives while the instance is warm).
 * Redis is only used for outside sources (`shared: true`) and to share a generation
 * number, so a data write can invalidate every instance with `invalidateCache()`.
 */
const MEMORY_MAX_ENTRIES = 500;
const MEMORY_MAX_TTL_MS = 5 * 60_000;
const memory = new Map<string, { value: unknown; expiresAt: number }>();

const GENERATION_KEY = "bdapi4all:cache:generation";
const GENERATION_REFRESH_MS = 30_000;
let generation = { value: "0", checkedAt: 0 };

/** Query parameters that never change a response and must never become part of a key. */
const IGNORED_PARAMS = /(^|[&:?])(apikey|api_key|_|cb|cachebust|utm_[a-z]+|fbclid|gclid)=[^&]*/gi;

export function normalizeCacheKey(key: string) {
  const cleaned = key.replace(IGNORED_PARAMS, "$1").replace(/([:?])&+/g, "$1").replace(/&&+/g, "&").replace(/[:&?]+$/, "");
  const firstEquals = cleaned.indexOf("=");
  if (firstEquals === -1) {
    return cleaned.length <= 200 ? cleaned : `h:${createHash("sha256").update(cleaned).digest("base64url")}`;
  }
  // The namespace ends at the last ':' (or '?') before the first query pair.
  const boundary = Math.max(cleaned.lastIndexOf(":", firstEquals), cleaned.lastIndexOf("?", firstEquals));
  const namespace = cleaned.slice(0, boundary + 1);
  const query = cleaned.slice(boundary + 1);
  // Sort pairs so ?a=1&b=2 and ?b=2&a=1 share one entry, then hash to bound key size.
  const sorted = query.split("&").filter(Boolean).sort().join("&");
  return `${namespace}q:${createHash("sha256").update(sorted).digest("base64url")}`;
}

/** The last known generation. Refreshed in the background: requests never wait for Redis. */
function currentGeneration() {
  const client = redis;
  const now = Date.now();
  if (client && now - generation.checkedAt >= GENERATION_REFRESH_MS) {
    generation = { ...generation, checkedAt: now };
    runInBackground(async () => {
      const value = await client.get<number | string>(GENERATION_KEY);
      generation = { value: String(value ?? "0"), checkedAt: Date.now() };
    });
  }
  return generation.value;
}

/** Drop every cached entry (both tiers). Call after admin edits, imports and crons. */
export async function invalidateCache() {
  memory.clear();
  generation = { value: generation.value, checkedAt: 0 };
  if (!redis) return;
  try {
    const value = await redis.incr(GENERATION_KEY);
    generation = { value: String(value), checkedAt: Date.now() };
  } catch {
    // Entries still expire on their own TTL.
  }
}

function memoryGet<T>(key: string): T | null {
  const entry = memory.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memory.delete(key);
    return null;
  }
  memory.delete(key);
  memory.set(key, entry);
  return entry.value as T;
}

function memorySet(key: string, value: unknown, ttlSeconds: number) {
  if (memory.size >= MEMORY_MAX_ENTRIES) memory.delete(memory.keys().next().value!);
  memory.set(key, { value, expiresAt: Date.now() + Math.min(ttlSeconds * 1000, MEMORY_MAX_TTL_MS) });
}

export async function getCached<T>(key: string): Promise<T | null> {
  if (!redis) return null;
  try {
    return await redis.get<T>(key);
  } catch {
    return null;
  }
}

export async function setCached<T>(key: string, value: T, ttl: number) {
  if (!redis || ttl <= 0) return;
  try {
    await redis.set(key, value, { ex: ttl });
  } catch {
    // Cache failures should never break the public API.
  }
}

/** In-flight loads, so concurrent misses for one key hit the database once. */
const pending = new Map<string, Promise<unknown>>();

/**
 * Cache a value in process memory. The database sits next to the server (about 5 ms),
 * while Redis can be a 200 ms round trip, so database reads skip Redis entirely.
 * Pass `shared: true` for slow or rate-limited outside sources (weather, share prices),
 * where one Redis read is far cheaper than fetching again on every instance.
 */
export async function withCache<T>(
  key: string,
  ttl: number,
  getFreshValue: () => Promise<T>,
  { shared = false }: { shared?: boolean } = {},
) {
  if (ttl <= 0) return { data: await getFreshValue(), cacheStatus: "BYPASS" as const };

  // Our own data edits do not affect outside sources, so shared keys carry no generation.
  const versioned = shared ? `ext:${normalizeCacheKey(key)}` : `g${currentGeneration()}:${normalizeCacheKey(key)}`;
  const fromMemory = memoryGet<T>(versioned);
  if (fromMemory !== null) return { data: fromMemory, cacheStatus: "HIT" as const };

  const inFlight = pending.get(versioned) as Promise<T> | undefined;
  if (inFlight) return { data: await inFlight, cacheStatus: "HIT" as const };

  if (shared) {
    const fromRedis = await getCached<T>(versioned);
    if (fromRedis !== null && fromRedis !== undefined) {
      memorySet(versioned, fromRedis, ttl);
      return { data: fromRedis, cacheStatus: "HIT" as const };
    }
  }

  const load = getFreshValue();
  pending.set(versioned, load);
  try {
    const data = await load;
    memorySet(versioned, data, ttl);
    if (shared) runInBackground(() => setCached(versioned, data, ttl));
    return { data, cacheStatus: "MISS" as const };
  } finally {
    pending.delete(versioned);
  }
}
