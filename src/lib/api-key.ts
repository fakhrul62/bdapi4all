import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";

export const API_KEY_PREFIX = "bdapi_";

export type IssuedApiKey = {
  key: string;
  id: number;
  name: string;
  rateLimit: number;
};

/**
 * Keys are stored as a scrypt digest (memory-hard), so a leaked database does not
 * expose usable keys. The salt is fixed per deployment (API_KEY_SALT) because the
 * digest is also the lookup index. Verification results are cached for a minute,
 * so the cost is paid once per key per instance, not per request.
 */
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export function hashApiKey(key: string): Promise<string> {
  const salt = process.env.API_KEY_SALT ?? "bdapi4all-api-keys-v2";
  return new Promise((resolve, reject) => {
    scrypt(key, salt, 32, SCRYPT_PARAMS, (error, derived) => (error ? reject(error) : resolve(derived.toString("hex"))));
  });
}

export function extractApiKey(request: Request): string | null {
  const header = request.headers.get("x-api-key");
  if (header) return header.trim();
  const authorization = request.headers.get("authorization");
  if (authorization?.startsWith("Bearer ") && authorization.slice(7).trim().startsWith(API_KEY_PREFIX)) {
    return authorization.slice(7).trim();
  }
  // Deprecated: query-string keys leak into logs and Referer headers. Still accepted for old clients.
  const query = new URL(request.url).searchParams.get("apikey");
  return query ? query.trim() : null;
}

export type VerifiedApiKey = { apiKeyId: number; rateLimit: number };
export type ApiKeyCheck = { status: "none" } | { status: "invalid" } | ({ status: "valid" } & VerifiedApiKey);

/** Short in-process cache so a busy key does not cost a database read per request. */
const keyCache = new Map<string, { value: ApiKeyCheck; expiresAt: number }>();
const KEY_CACHE_MS = 60_000;
const KEY_CACHE_MAX = 2048;

export async function checkApiKey(request: Request): Promise<ApiKeyCheck> {
  const raw = extractApiKey(request);
  if (!raw) return { status: "none" };

  const digest = await hashApiKey(raw);
  const cached = keyCache.get(digest);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  try {
    const record = await prisma.apiKey.findUnique({ where: { key_hash: digest } });
    const value: ApiKeyCheck = record && record.status === "active"
      ? { status: "valid", apiKeyId: record.id, rateLimit: record.rate_limit }
      : { status: "invalid" };
    if (keyCache.size >= KEY_CACHE_MAX) keyCache.delete(keyCache.keys().next().value!);
    keyCache.set(digest, { value, expiresAt: Date.now() + KEY_CACHE_MS });
    return value;
  } catch {
    // Database unavailable: serve the request at the anonymous limit rather than failing it.
    return { status: "none" };
  }
}

/** Backwards-compatible wrapper: null when there is no usable key. */
export async function verifyApiKey(request: Request): Promise<VerifiedApiKey | null> {
  const result = await checkApiKey(request);
  return result.status === "valid" ? { apiKeyId: result.apiKeyId, rateLimit: result.rateLimit } : null;
}

const lastTouched = new Map<number, number>();
const TOUCH_INTERVAL_MS = 5 * 60_000;

/** Update last_used_at at most once every five minutes per key and instance. */
export async function touchApiKey(id: number) {
  const now = Date.now();
  if ((lastTouched.get(id) ?? 0) > now - TOUCH_INTERVAL_MS) return;
  lastTouched.set(id, now);
  await prisma.apiKey.update({ where: { id }, data: { last_used_at: new Date(now) } }).catch(() => undefined);
}

export async function issueApiKey(name: string, rateLimit = 100): Promise<IssuedApiKey> {
  const key = `${API_KEY_PREFIX}${randomBytes(24).toString("base64url")}`;
  const record = await prisma.apiKey.create({
    data: {
      key_hash: await hashApiKey(key),
      name,
      rate_limit: rateLimit,
    },
  });

  return { key, id: record.id, name: record.name, rateLimit: record.rate_limit };
}

export function forgetCachedApiKeys() {
  keyCache.clear();
}

export async function revokeApiKey(key: string) {
  forgetCachedApiKeys();
  return prisma.apiKey.update({
    where: { key_hash: await hashApiKey(key) },
    data: { status: "revoked" },
  });
}

export async function revokeApiKeyById(id: number) {
  forgetCachedApiKeys();
  return prisma.apiKey.update({
    where: { id },
    data: { status: "revoked" },
  });
}

export async function listApiKeys() {
  return prisma.apiKey.findMany({
    orderBy: { created_at: "desc" },
    select: {
      id: true,
      name: true,
      status: true,
      rate_limit: true,
      created_at: true,
      last_used_at: true,
    },
  });
}

export function apiKeyDigest(key: string) {
  return hashApiKey(key);
}

export async function apiKeyMatches(raw: string, expected: string) {
  const a = Buffer.from(await hashApiKey(raw));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
