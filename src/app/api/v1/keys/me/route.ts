import { checkApiKey } from "@/lib/api-key";
import { prisma } from "@/lib/db";
import { errorResponse, optionsResponse, successResponse } from "@/lib/response";

export const runtime = "nodejs";

/** GET /keys/me with X-API-Key: your key's limit and usage over the last 24 hours. */
export async function GET(request: Request) {
  const key = await checkApiKey(request);
  if (key.status === "none") return errorResponse("UNAUTHORIZED", "Send your key in the X-API-Key header.", 401, { cacheControl: "no-store" });
  if (key.status === "invalid") return errorResponse("INVALID_API_KEY", "The API key is invalid or has been revoked.", 401, { cacheControl: "no-store" });

  const since = new Date(Date.now() - 24 * 60 * 60_000);
  const [record, total, errors, byEndpoint] = await Promise.all([
    prisma.apiKey.findUnique({ where: { id: key.apiKeyId }, select: { name: true, status: true, rate_limit: true, created_at: true, last_used_at: true } }),
    prisma.apiUsageLog.count({ where: { api_key_id: key.apiKeyId, created_at: { gte: since } } }),
    prisma.apiUsageLog.count({ where: { api_key_id: key.apiKeyId, created_at: { gte: since }, status_code: { gte: 400 } } }),
    prisma.apiUsageLog.groupBy({
      by: ["endpoint"],
      where: { api_key_id: key.apiKeyId, created_at: { gte: since } },
      _count: { _all: true },
      orderBy: { _count: { endpoint: "desc" } },
      take: 20,
    }),
  ]);

  return successResponse(
    {
      name: record?.name,
      status: record?.status,
      rate_limit_per_minute: record?.rate_limit,
      created_at: record?.created_at,
      last_used_at: record?.last_used_at,
      last_24_hours: {
        requests: total,
        errors,
        endpoints: byEndpoint.map((row) => ({ endpoint: row.endpoint, requests: row._count._all })),
      },
      note: "Responses served from the CDN cache never reach the server, so they are not counted and do not use your limit.",
    },
    { cacheControl: "private, no-store" },
  );
}

export function OPTIONS() {
  return optionsResponse();
}
