import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { ZodError } from "zod";
import { ADMIN_SESSION_SECONDS, issueAdminToken, secretMatches, validAdminToken } from "@/lib/admin-token";
import { invalidateCache } from "@/lib/cache";
import { logger } from "@/lib/logger";
import { errorResponse } from "@/lib/response";

/**
 * Sessions are signed with ADMIN_SESSION_SECRET when it is set, otherwise with a key
 * derived from ADMIN_SECRET. Rotating ADMIN_SESSION_SECRET signs everyone out without
 * changing the login secret.
 */
function sessionSigningKey(adminSecret: string) {
  return process.env.ADMIN_SESSION_SECRET || createHmac("sha256", adminSecret).update("bdapi4all-admin-session-v1").digest("hex");
}

const COOKIE_NAME = "bdapi4all_admin";

export async function createAdminSession(secret: string) {
  const configured = process.env.ADMIN_SECRET;
  if (!configured || !secretMatches(secret, configured)) return false;
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, issueAdminToken(sessionSigningKey(configured)), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_SECONDS,
  });
  return true;
}

export async function clearAdminSession() {
  (await cookies()).delete(COOKIE_NAME);
}

export async function isAdminRequest(request?: Request) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;
  const bearer = request?.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (bearer && secretMatches(bearer, secret)) return true;
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  return !!token && validAdminToken(token, sessionSigningKey(secret));
}

export async function adminUnauthorizedResponse() {
  return Response.json({ success: false, version: "v1", timestamp: new Date().toISOString(), error: { code: "ADMIN_UNAUTHORIZED", message: "Admin authentication is required.", docs: "https://bdapi4all.vercel.app/admin" } }, { status: 401 });
}

export async function requireAdminResponse(request?: Request) {
  return await isAdminRequest(request) ? null : adminUnauthorizedResponse();
}

export async function requireAdmin(request?: Request) {
  const response = await requireAdminResponse(request);
  if (response) throw response;
}

/**
 * Shared wrapper for admin routes: authentication, error handling (bad JSON and
 * validation errors become 400s instead of 500s) and cache invalidation after writes.
 */
export async function adminRoute(
  request: Request,
  handler: () => Promise<Response>,
  options: { mutates?: boolean } = {},
) {
  const unauthorized = await requireAdminResponse(request);
  if (unauthorized) return unauthorized;
  try {
    const response = await handler();
    if (options.mutates && response.ok) await invalidateCache();
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (error instanceof Response) return error;
    if (error instanceof ZodError) {
      return errorResponse("INVALID_PARAMETER", error.issues.map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`).join("; "), 400);
    }
    if (error instanceof SyntaxError) return errorResponse("BAD_REQUEST", "The request body must be valid JSON.", 400);
    logger.error("admin.unhandled_error", { path: new URL(request.url).pathname, error });
    return errorResponse("SERVER_ERROR", "An unexpected server error occurred.", 500);
  }
}
