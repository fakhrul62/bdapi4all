import { Ratelimit } from "@upstash/ratelimit";
import { runInBackground } from "@/lib/background";
import { redis } from "@/lib/redis";

const fallbackWindow = new Map<string, { count: number; resetAt: number }>();
const FALLBACK_MAX_KEYS = 4096;
export const DEFAULT_RATE_LIMIT = 100;

/** One Upstash limiter per (limit, window) pair, reused across requests. */
const limiters = new Map<string, Ratelimit>();

function upstashLimiter(limit: number, windowMs: number) {
  if (!redis) return null;
  const id = `${limit}:${windowMs}`;
  let instance = limiters.get(id);
  if (!instance) {
    instance = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(limit, `${Math.round(windowMs / 1000)} s`),
      prefix: "bdapi4all:ratelimit",
      ephemeralCache: new Map(),
    });
    limiters.set(id, instance);
  }
  return instance;
}

/**
 * The caller's IP, taken only from headers a trusted proxy sets.
 * - On Vercel, `x-real-ip` is written by the platform and cannot be forged.
 * - Behind your own proxy (Caddy, Nginx, Cloudflare), set TRUSTED_PROXY_HOPS to the
 *   number of proxies in front of the app; the client is that many entries from the
 *   right of X-Forwarded-For. Without it, X-Forwarded-For is ignored because clients
 *   can send any value.
 */
export function getClientIp(request: Request) {
  const headers = request.headers;
  if (process.env.VERCEL) {
    return headers.get("x-real-ip") ?? headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  }

  const hops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "0", 10);
  if (hops > 0) {
    if (process.env.TRUSTED_PROXY_HEADER) {
      const value = headers.get(process.env.TRUSTED_PROXY_HEADER);
      if (value) return value.split(",")[0]!.trim();
    }
    const forwarded = headers.get("x-forwarded-for")?.split(",").map((part) => part.trim()).filter(Boolean) ?? [];
    const candidate = forwarded[forwarded.length - hops];
    if (candidate) return candidate;
    return headers.get("x-real-ip") ?? "unknown";
  }

  return "unknown";
}

export type LimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
  retryAfter: number;
};

function memoryLimit(key: string, limit: number, windowMs: number, weight = 1): LimitResult {
  const now = Date.now();
  const current = fallbackWindow.get(key);
  if (!current || current.resetAt <= now) {
    rememberFallbackKey(key, { count: weight, resetAt: now + windowMs });
    return { success: weight <= limit, limit, remaining: Math.max(0, limit - weight), reset: now + windowMs, retryAfter: Math.ceil(windowMs / 1000) };
  }

  current.count += weight;
  rememberFallbackKey(key, current);
  return {
    success: current.count <= limit,
    limit,
    remaining: Math.max(0, limit - current.count),
    reset: current.resetAt,
    retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

/** `weight` charges several requests at once (used for expensive GraphQL queries). */
export async function checkKey(key: string, limit: number, windowMs = 60_000, weight = 1): Promise<LimitResult> {
  const limiter = upstashLimiter(limit, windowMs);
  if (limiter) {
    try {
      const result = await limiter.limit(key, { rate: weight });
      return {
        success: result.success,
        limit,
        remaining: result.remaining,
        reset: result.reset,
        retryAfter: Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)),
      };
    } catch {
      // Redis outage: keep serving with the per-instance window instead of failing every request.
    }
  }
  return memoryLimit(key, limit, windowMs, weight);
}

/** Callers Redis has reported as over their limit, until their window resets. */
const blockedUntil = new Map<string, number>();

/**
 * Rate limit without making the caller wait for Redis. This instance's own count is
 * checked immediately; the shared count is updated after the response, and once it
 * reports the caller over the limit, every later request is refused here too. A burst
 * spread over several instances can run slightly over, which is fine for public reads.
 * Use `checkKey` where the limit must be exact (sign-in, issuing keys).
 */
export async function checkKeyFast(key: string, limit: number, windowMs = 60_000): Promise<LimitResult> {
  const limiter = upstashLimiter(limit, windowMs);
  const local = memoryLimit(`fast:${key}`, limit, windowMs);
  if (!limiter) return local;

  const now = Date.now();
  const blocked = blockedUntil.get(key);
  if (blocked && blocked > now) {
    return { success: false, limit, remaining: 0, reset: blocked, retryAfter: Math.max(1, Math.ceil((blocked - now) / 1000)) };
  }
  if (blocked) blockedUntil.delete(key);

  runInBackground(async () => {
    const result = await limiter.limit(key);
    if (result.success) return;
    if (blockedUntil.size >= FALLBACK_MAX_KEYS) blockedUntil.delete(blockedUntil.keys().next().value!);
    blockedUntil.set(key, result.reset);
  });
  return local;
}

function rememberFallbackKey(key: string, value: { count: number; resetAt: number }) {
  fallbackWindow.delete(key);
  if (fallbackWindow.size >= FALLBACK_MAX_KEYS) {
    const leastRecentlyUsed = fallbackWindow.keys().next().value;
    if (leastRecentlyUsed !== undefined) fallbackWindow.delete(leastRecentlyUsed);
  }
  fallbackWindow.set(key, value);
}

export async function checkRateLimit(request: Request, limit = DEFAULT_RATE_LIMIT) {
  return checkKeyFast(`ip:${getClientIp(request)}`, limit);
}

/** IETF draft RateLimit headers plus the legacy X-RateLimit-* names. */
export function rateLimitHeaders(result: Pick<LimitResult, "limit" | "remaining" | "reset">) {
  const resetSeconds = Math.max(0, Math.ceil((result.reset - Date.now()) / 1000));
  return {
    "RateLimit-Limit": String(result.limit),
    "RateLimit-Remaining": String(result.remaining),
    "RateLimit-Reset": String(resetSeconds),
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(resetSeconds),
  };
}
