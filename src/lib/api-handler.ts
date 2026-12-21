import { after } from "next/server";
import { ZodError } from "zod";
import { checkKey, checkRateLimit, DEFAULT_RATE_LIMIT, getClientIp, rateLimitHeaders, type LimitResult } from "@/lib/rate-limit";
import { baseHeaders, createRequestId, errorResponse, etagMatches, successResponse, weakEtag } from "@/lib/response";
import { recordUsage } from "@/lib/usage-log";
import { checkApiKey, touchApiKey } from "@/lib/api-key";
import { logger } from "@/lib/logger";
import { localize, parseLang } from "@/lib/localize";

type HandlerResult<T> = {
  data: T;
  meta?: Record<string, unknown>;
  /** A public Cache-Control value (with s-maxage) lets the CDN serve repeat requests. */
  cacheControl?: string;
};

/** Browsers revalidate quickly; the CDN keeps the route's s-maxage. */
const BROWSER_MAX_AGE = 300;

function isPublicCache(value: string | undefined): value is string {
  return Boolean(value && /^\s*public\b/i.test(value) && /s-maxage=\d+/i.test(value));
}

function scheduleAfter(task: () => Promise<unknown>) {
  try {
    after(task);
  } catch {
    // Outside a request scope (tests, scripts): run without blocking.
    void task().catch(() => undefined);
  }
}

export async function handleApi<T>(
  request: Request,
  handler: () => Promise<HandlerResult<T> | Response>,
) {
  const startedAt = Date.now();
  const pathname = new URL(request.url).pathname;
  const ip = getClientIp(request);
  const requestId = createRequestId(request);
  let limit: LimitResult | undefined;
  let apiKeyId: number | null = null;

  const finish = (response: Response) => {
    const responseTimeMs = Date.now() - startedAt;
    // ?apikey= is deprecated (keys leak into logs and Referer headers); see /deprecation.
    if (new URL(request.url).searchParams.has("apikey")) {
      response.headers.set("Deprecation", "@1767225600"); // 2026-01-01
      response.headers.set("Sunset", "Wed, 30 Jun 2027 00:00:00 GMT");
      response.headers.set("Link", '</deprecation>; rel="deprecation"; type="text/html"');
    }
    response.headers.set("X-Response-Time", `${responseTimeMs}ms`);
    scheduleAfter(() => recordUsage({ endpoint: pathname, ip, responseTimeMs, statusCode: response.status, apiKeyId }));
    return response;
  };

  const quotaHeaders = (): Record<string, string> => (limit ? rateLimitHeaders(limit) : {});

  try {
    const key = await checkApiKey(request);
    if (key.status === "invalid") {
      return finish(errorResponse("INVALID_API_KEY", "The API key is invalid or has been revoked. Remove it to use the anonymous limit.", 401, {
        cacheControl: "private, no-store",
        requestId,
        docsPath: "/docs/authentication",
      }));
    }

    limit = key.status === "valid"
      ? await checkKey(`key:${key.apiKeyId}`, key.rateLimit)
      : await checkRateLimit(request, DEFAULT_RATE_LIMIT);

    if (key.status === "valid") {
      apiKeyId = key.apiKeyId;
      const id = key.apiKeyId;
      scheduleAfter(() => touchApiKey(id));
    }

    if (!limit.success) {
      return finish(errorResponse("RATE_LIMITED", "Rate limit exceeded.", 429, {
        cacheControl: "private, no-store",
        requestId,
        headers: { ...quotaHeaders(), "Retry-After": String(limit.retryAfter) },
      }));
    }

    const result = await handler();
    const lang = parseLang(new URL(request.url));
    if (lang && !(result instanceof Response)) result.data = localize(result.data, lang);

    if (result instanceof Response) {
      baseHeaders({ cacheControl: result.headers.get("Cache-Control") ?? "private, no-store", requestId: result.headers.get("X-Request-ID") ?? requestId })
        .forEach((value, name) => result.headers.set(name, value));
      for (const [name, value] of Object.entries(quotaHeaders())) result.headers.set(name, value);
      return finish(result);
    }

    if (isPublicCache(result.cacheControl)) {
      // Shared-cacheable: the CDN answers repeats without running this function. Quota
      // headers are omitted because a cached copy would show another caller's numbers.
      const body = JSON.stringify({ data: result.data, meta: result.meta ?? null });
      const etag = weakEtag(body);
      const cacheHeaders = {
        ETag: etag,
        "CDN-Cache-Control": result.cacheControl,
        "Vercel-CDN-Cache-Control": result.cacheControl,
        // Keyed requests get their own cache entries, so invalid keys are still rejected.
        Vary: "Accept-Encoding, X-API-Key",
      };
      if (etagMatches(request, etag)) {
        const notModified = new Response(null, {
          status: 304,
          headers: baseHeaders({ cacheControl: `public, max-age=${BROWSER_MAX_AGE}`, requestId, headers: cacheHeaders }),
        });
        return finish(notModified);
      }
      return finish(successResponse(result.data, {
        cacheControl: `public, max-age=${BROWSER_MAX_AGE}, stale-while-revalidate=${BROWSER_MAX_AGE}`,
        meta: result.meta,
        requestId,
        headers: cacheHeaders,
      }));
    }

    return finish(successResponse(result.data, {
      cacheControl: result.cacheControl ?? "private, no-store",
      meta: result.meta,
      requestId,
      headers: quotaHeaders(),
    }));
  } catch (error) {
    if (error instanceof ZodError) {
      const message = error.issues
        .map((issue) => `${issue.path.join(".") || "query"}: ${issue.message}`)
        .join("; ");
      return finish(errorResponse("INVALID_PARAMETER", message, 400, {
        cacheControl: "private, no-store",
        requestId,
        headers: quotaHeaders(),
      }));
    }

    if (error instanceof Response) {
      baseHeaders({ cacheControl: "private, no-store", requestId: error.headers.get("X-Request-ID") ?? requestId })
        .forEach((value, name) => error.headers.set(name, value));
      for (const [name, value] of Object.entries(quotaHeaders())) error.headers.set(name, value);
      return finish(error);
    }

    logger.error("api.unhandled_error", { requestId, path: pathname, error });
    return finish(errorResponse(
      "SERVER_ERROR",
      "An unexpected server error occurred.",
      500,
      { cacheControl: "private, no-store", requestId, headers: quotaHeaders() },
    ));
  }
}
