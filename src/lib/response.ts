import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "INVALID_API_KEY"
  | "INVALID_CATEGORY"
  | "INVALID_PARAMETER"
  | "MISSING_SEARCH_QUERY"
  | "METHOD_NOT_ALLOWED"
  | "RECORD_NOT_FOUND"
  | "UNAUTHORIZED"
  | "MISSING_PARAMETER"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "SERVER_ERROR"
  | "SERVICE_UNAVAILABLE"
  | "UNPROCESSABLE_ENTITY";

export type ApiError = {
  code: string;
  message: string;
  docs: string;
};

type ApiResponseInit = ResponseInit & {
  responseTimeMs?: number;
  rateLimitRemaining?: number;
  cacheControl?: string;
  meta?: Record<string, unknown>;
  requestId?: string;
};

const API_VERSION = "v1";
const DOCS_BASE_URL = "https://bdapi4all.vercel.app/docs";

/** Weak validator for a JSON body; identical payloads produce identical ETags. */
export function weakEtag(body: string) {
  return `W/"${createHash("sha1").update(body).digest("base64url").slice(0, 27)}"`;
}

export function etagMatches(request: Request, etag: string) {
  const header = request.headers.get("if-none-match");
  if (!header) return false;
  return header.split(",").some((candidate) => {
    const value = candidate.trim();
    return value === "*" || value === etag || value.replace(/^W\//, "") === etag.replace(/^W\//, "");
  });
}

export function createRequestId(request?: Request) {
  return request?.headers.get("x-request-id") || randomUUID();
}

export function baseHeaders(init?: ApiResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-API-Key, X-Request-ID, If-None-Match");
  headers.set("Access-Control-Max-Age", "86400");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Access-Control-Expose-Headers", "X-Request-ID, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset, X-Response-Time, Retry-After, Content-Disposition, ETag, Deprecation, Sunset, Link");
  headers.set("X-Response-Time", `${init?.responseTimeMs ?? 0}ms`);
  if (init?.rateLimitRemaining !== undefined) {
    headers.set("X-RateLimit-Remaining", String(init.rateLimitRemaining));
  }
  headers.set("X-Request-ID", init?.requestId ?? headers.get("X-Request-ID") ?? randomUUID());

  if (init?.cacheControl) {
    headers.set("Cache-Control", init.cacheControl);
  }

  return headers;
}

export function successResponse<T>(data: T, init?: ApiResponseInit) {
  const requestId = init?.requestId ?? randomUUID();
  const responseInit = { ...init };
  delete responseInit.requestId;

  return NextResponse.json(
    {
      success: true,
      version: API_VERSION,
      timestamp: new Date().toISOString(),
      data,
      ...(init?.meta ? { meta: init.meta } : {}),
    },
    {
      ...responseInit,
      headers: baseHeaders({ ...init, requestId }),
    },
  );
}

export function errorResponse(
  code: string,
  message: string,
  status = 400,
  init?: ApiResponseInit & { docsPath?: string },
) {
  const docsPath = init?.docsPath ?? `/docs/errors#${code.toLowerCase()}`;
  const requestId = init?.requestId ?? randomUUID();
  const responseInit = { ...init };
  delete responseInit.requestId;

  return NextResponse.json(
    {
      success: false,
      version: API_VERSION,
      timestamp: new Date().toISOString(),
      error: {
        code,
        message,
        docs: `${DOCS_BASE_URL}${docsPath.replace(/^\/docs/, "")}`,
      },
    },
    {
      ...responseInit,
      status,
      headers: baseHeaders({ ...init, requestId }),
    },
  );
}

export function optionsResponse() {
  return new NextResponse(null, {
    status: 204,
    headers: baseHeaders(),
  });
}
