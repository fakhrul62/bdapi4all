import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { redis } from "@/lib/redis";

const USAGE_PREFIX = "bdapi4all:usage";
/** Hourly usage buckets are kept for 8 days. */
const BUCKET_TTL_SECONDS = 8 * 24 * 60 * 60;

export function hashIp(ip: string) {
  const salt = process.env.IP_HASH_SALT ?? process.env.SUPABASE_SECRET_KEY ?? process.env.CRON_SECRET ?? "local";
  return createHash("sha256").update(`${ip}:${salt}`).digest("hex");
}

/** Collapse ids and dates so per-record URLs share one metrics bucket. */
export function normalizeEndpoint(pathname: string) {
  return pathname
    .split("/")
    .map((segment) => {
      if (/^\d+$/.test(segment)) return ":id";
      if (/^\d{4}-\d{2}-\d{2}$/.test(segment)) return ":date";
      if (segment.length > 40) return ":value";
      return segment;
    })
    .join("/");
}

export function usageBucket(date = new Date()) {
  return date.toISOString().slice(0, 13).replace(/[-T]/g, "");
}

export type UsageInput = {
  endpoint: string;
  ip: string;
  responseTimeMs: number;
  statusCode: number;
  apiKeyId?: number | null;
};

/**
 * Aggregate counters go to Redis (one round trip, no database write per request).
 * Only keyed requests and server errors are written to Postgres, where they are
 * needed for per-key usage and debugging.
 */
export async function recordUsage(input: UsageInput) {
  const endpoint = normalizeEndpoint(input.endpoint);
  const tasks: Promise<unknown>[] = [];

  if (redis) {
    const key = `${USAGE_PREFIX}:h:${usageBucket()}`;
    const pipeline = redis.pipeline();
    pipeline.hincrby(key, `${endpoint}|count`, 1);
    pipeline.hincrby(key, `${endpoint}|ms`, Math.max(0, Math.round(input.responseTimeMs)));
    if (input.statusCode >= 400) pipeline.hincrby(key, `${endpoint}|errors`, 1);
    pipeline.expire(key, BUCKET_TTL_SECONDS);
    pipeline.incr(`${USAGE_PREFIX}:total`);
    tasks.push(pipeline.exec());
  }

  if (input.apiKeyId || input.statusCode >= 500 || !redis) {
    tasks.push(
      prisma.apiUsageLog.create({
        data: {
          endpoint,
          ip_hash: hashIp(input.ip),
          api_key_id: input.apiKeyId ?? null,
          response_time_ms: Math.round(input.responseTimeMs),
          status_code: input.statusCode,
        },
      }),
    );
  }

  await Promise.allSettled(tasks);
}

export type EndpointUsage = { endpoint: string; count: number; avgMs: number; errors: number };

/** Read the last `hours` hourly buckets from Redis. Returns null when Redis is not configured. */
export async function readUsage(hours: number): Promise<{ endpoints: EndpointUsage[]; total: number | null } | null> {
  if (!redis) return null;
  const now = Date.now();
  const keys = Array.from({ length: hours }, (_, index) => `${USAGE_PREFIX}:h:${usageBucket(new Date(now - index * 3_600_000))}`);
  const pipeline = redis.pipeline();
  for (const key of keys) pipeline.hgetall(key);
  pipeline.get(`${USAGE_PREFIX}:total`);
  const results = (await pipeline.exec()) as Array<Record<string, number | string> | null | number | string>;
  const total = Number(results.pop() ?? 0) || 0;

  const totals = new Map<string, EndpointUsage & { ms: number }>();
  for (const bucket of results as Array<Record<string, number | string> | null>) {
    if (!bucket) continue;
    for (const [field, raw] of Object.entries(bucket)) {
      const split = field.lastIndexOf("|");
      const endpoint = field.slice(0, split);
      const metric = field.slice(split + 1);
      const entry = totals.get(endpoint) ?? { endpoint, count: 0, avgMs: 0, errors: 0, ms: 0 };
      const value = Number(raw) || 0;
      if (metric === "count") entry.count += value;
      else if (metric === "ms") entry.ms += value;
      else if (metric === "errors") entry.errors += value;
      totals.set(endpoint, entry);
    }
  }

  const endpoints = [...totals.values()]
    .map(({ ms, ...entry }) => ({ ...entry, avgMs: entry.count ? Math.round(ms / entry.count) : 0 }))
    .sort((a, b) => b.count - a.count);
  return { endpoints, total };
}
