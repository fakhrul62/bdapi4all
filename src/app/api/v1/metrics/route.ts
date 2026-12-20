import { handleApi } from "@/lib/api-handler";
import { prisma } from "@/lib/db";
import { optionsResponse } from "@/lib/response";
import { readUsage } from "@/lib/usage-log";

export const runtime = "nodejs";

type MetricRow = {
  endpoint: string;
  total_requests: bigint;
  avg_response_ms: number;
  error_count: bigint;
};

function formatEndpoints(rows: Array<{ endpoint: string; count: number; avgMs: number; errors: number }>) {
  return rows.slice(0, 20).map((row) => ({
    endpoint: row.endpoint,
    total_requests: row.count,
    avg_response_ms: row.avgMs,
    error_count: row.errors,
    error_rate: row.count > 0 ? `${((row.errors / row.count) * 100).toFixed(2)}%` : "0%",
  }));
}

/**
 * Aggregate, anonymous usage numbers. Read from hourly Redis counters (cheap); falls
 * back to the usage-log table when Redis is not configured. Requests the CDN answers
 * from cache never reach the server, so they are not counted here.
 */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const [hour, day] = await Promise.all([readUsage(1), readUsage(24)]);

    if (hour && day) {
      const endpoints = formatEndpoints(day.endpoints);
      return {
        data: {
          source: "redis",
          requests: {
            last_hour: hour.endpoints.reduce((sum, row) => sum + row.count, 0) as number | null,
            last_24_hours: day.endpoints.reduce((sum, row) => sum + row.count, 0),
            all_time: day.total,
          },
          endpoints,
          summary: summarize(endpoints),
        },
        cacheControl: "public, s-maxage=60, stale-while-revalidate=60",
      };
    }

    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const rows = await prisma.$queryRaw<MetricRow[]>`
      SELECT endpoint, COUNT(*) AS total_requests,
             COALESCE(AVG(response_time_ms), 0)::float AS avg_response_ms,
             COUNT(*) FILTER (WHERE status_code >= 400) AS error_count
      FROM api_usage_logs
      WHERE created_at >= ${oneDayAgo}
      GROUP BY endpoint
      ORDER BY total_requests DESC
      LIMIT 20
    `;
    const endpoints = formatEndpoints(rows.map((row) => ({
      endpoint: row.endpoint,
      count: Number(row.total_requests),
      avgMs: Math.round(row.avg_response_ms),
      errors: Number(row.error_count),
    })));
    return {
      data: {
        source: "database",
        requests: { last_hour: null as number | null, last_24_hours: endpoints.reduce((sum, row) => sum + row.total_requests, 0), all_time: null as number | null },
        endpoints,
        summary: summarize(endpoints),
      },
      cacheControl: "public, s-maxage=60, stale-while-revalidate=60",
    };
  });
}

function summarize(endpoints: ReturnType<typeof formatEndpoints>) {
  const requests = endpoints.reduce((sum, row) => sum + row.total_requests, 0);
  return {
    total_endpoints_tracked: endpoints.length,
    avg_response_ms: requests
      ? Math.round(endpoints.reduce((sum, row) => sum + row.avg_response_ms * row.total_requests, 0) / requests)
      : 0,
    total_errors: endpoints.reduce((sum, row) => sum + row.error_count, 0),
  };
}

export function OPTIONS() {
  return optionsResponse();
}
