import { z } from "zod";
import { issueApiKey } from "@/lib/api-key";
import { checkKey, getClientIp } from "@/lib/rate-limit";
import { errorResponse, optionsResponse, successResponse } from "@/lib/response";

export const runtime = "nodejs";

/** Self-serve keys get 3x the anonymous limit. Larger limits are granted by an admin. */
const SELF_SERVE_RATE_LIMIT = 300;
const ISSUES_PER_IP_PER_DAY = 3;

const bodySchema = z.object({
  name: z.string().trim().min(2, "Give the key a name (your app or project).").max(80),
  purpose: z.string().trim().max(300).optional(),
});

/** POST /keys {name, purpose?}: issue a free API key. The key is shown once. */
export async function POST(request: Request) {
  const throttle = await checkKey(`key-issue:${getClientIp(request)}`, ISSUES_PER_IP_PER_DAY, 24 * 60 * 60_000);
  if (!throttle.success) {
    return errorResponse("RATE_LIMITED", `You can create ${ISSUES_PER_IP_PER_DAY} keys per day. Try again later.`, 429, {
      headers: { "Retry-After": String(throttle.retryAfter) },
      cacheControl: "no-store",
    });
  }
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return errorResponse("INVALID_PARAMETER", body.error.issues.map((issue) => issue.message).join(" "), 400, { cacheControl: "no-store" });
  }
  const label = body.data.purpose ? `${body.data.name} (${body.data.purpose})`.slice(0, 80) : body.data.name;
  const issued = await issueApiKey(`self-serve: ${label}`.slice(0, 80), SELF_SERVE_RATE_LIMIT);
  return successResponse(
    {
      key: issued.key,
      name: body.data.name,
      rate_limit_per_minute: issued.rateLimit,
      usage: "Send it as the X-API-Key header. Check usage at GET /api/v1/keys/me.",
      note: "Store this key now: it is shown only once and cannot be recovered.",
    },
    { status: 201, cacheControl: "no-store" },
  );
}

export function OPTIONS() {
  return optionsResponse();
}
