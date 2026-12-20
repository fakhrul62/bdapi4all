import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { ZodError } from "zod";
import { ADMIN_SESSION_SECONDS, issueAdminToken, secretMatches, validAdminToken } from "@/lib/admin-token";
import { afterDataChange } from "@/lib/data-change";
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

const USER_COOKIE = "bdapi4all_admin_user";

/**
 * Admin accounts: ADMIN_SECRET is the shared "admin" login. ADMIN_USERS adds named
 * logins as "alice:long-secret,bob:another-secret", so the audit log shows who did what
 * and one person's access can be removed without rotating everyone's secret.
 */
function adminAccounts() {
  const accounts: Array<{ name: string; secret: string }> = [];
  if (process.env.ADMIN_SECRET) accounts.push({ name: "admin", secret: process.env.ADMIN_SECRET });
  for (const entry of (process.env.ADMIN_USERS ?? "").split(",")) {
    const index = entry.indexOf(":");
    if (index > 0 && entry.slice(index + 1).trim().length >= 16) {
      accounts.push({ name: entry.slice(0, index).trim(), secret: entry.slice(index + 1).trim() });
    }
  }
  return accounts;
}

function signName(name: string, key: string) {
  return createHmac("sha256", key).update(`admin-user:${name}`).digest("hex").slice(0, 32);
}

export async function createAdminSession(secret: string) {
  const configured = process.env.ADMIN_SECRET;
  if (!configured) return false;
  // Check every account so timing does not reveal which names exist.
  const matches = adminAccounts().map((account) => ({ account, ok: secretMatches(secret, account.secret) }));
  const account = matches.find((match) => match.ok)?.account;
  if (!account) return false;
  const key = sessionSigningKey(configured);
  const cookieStore = await cookies();
  const options = {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_SESSION_SECONDS,
  };
  cookieStore.set(COOKIE_NAME, issueAdminToken(key), options);
  cookieStore.set(USER_COOKIE, `${encodeURIComponent(account.name)}.${signName(account.name, key)}`, options);
  return true;
}

/** Name of the signed-in admin for audit logs ("admin" for the shared secret or bearer access). */
export async function currentAdminName() {
  const configured = process.env.ADMIN_SECRET;
  if (!configured) return null;
  try {
    const raw = (await cookies()).get(USER_COOKIE)?.value;
    if (!raw) return "admin";
    const split = raw.lastIndexOf(".");
    const name = decodeURIComponent(raw.slice(0, split));
    return signName(name, sessionSigningKey(configured)) === raw.slice(split + 1) ? name : "admin";
  } catch {
    return null;
  }
}

export async function clearAdminSession() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  cookieStore.delete(USER_COOKIE);
}

export async function isAdminRequest(request?: Request) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;
  const bearer = request?.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (bearer && adminAccounts().some((account) => secretMatches(bearer, account.secret))) return true;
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
    if (options.mutates && response.ok) await afterDataChange();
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
