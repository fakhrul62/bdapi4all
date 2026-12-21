import { prisma } from "@/lib/db";
import { redis } from "@/lib/redis";
import { baseHeaders } from "@/lib/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type HealthCheck = {
  name: string;
  status: "healthy" | "degraded" | "down";
  latency_ms?: number;
  message?: string;
  details?: Record<string, unknown>;
};

async function timed(name: string, probe: () => Promise<unknown>, failStatus: HealthCheck["status"] = "down"): Promise<HealthCheck> {
  const startedAt = Date.now();
  try {
    await Promise.race([
      probe(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timed out after 5s")), 5_000)),
    ]);
    return { name, status: "healthy", latency_ms: Date.now() - startedAt };
  } catch (error) {
    return {
      name,
      status: failStatus,
      latency_ms: Date.now() - startedAt,
      message: `${name} is unavailable${error instanceof Error && error.message.includes("timed out") ? " (timed out)" : ""}.`,
    };
  }
}

/**
 * GET /api/v1/health           liveness + database (cheap; safe for uptime monitors)
 * GET /api/v1/health?deep=1    also Redis and scheduled-job freshness
 */
export async function GET(request: Request) {
  const deep = ["1", "true"].includes(new URL(request.url).searchParams.get("deep") ?? "");
  const checks: HealthCheck[] = [await timed("database", () => prisma.$queryRaw`SELECT 1`)];

  if (deep) {
    checks.push(
      redis
        ? await timed("redis", () => redis!.ping(), "degraded")
        : { name: "redis", status: "degraded", message: "Redis is not configured; caching and distributed rate limits are off." },
    );

    try {
      // From November on, next year's holiday list should be loaded (data/holidays-<year>.json).
      const now = new Date();
      const nextYear = now.getUTCFullYear() + 1;
      const holidaysNextYear = await prisma.holiday.count({ where: { date: { gte: new Date(Date.UTC(nextYear, 0, 1)), lt: new Date(Date.UTC(nextYear + 1, 0, 1)) } } });
      const due = now.getUTCMonth() >= 10;
      checks.push({
        name: "holiday_data",
        status: due && holidaysNextYear === 0 ? "degraded" : "healthy",
        details: { next_year: nextYear, holidays_loaded: holidaysNextYear },
        ...(due && holidaysNextYear === 0 ? { message: `No holidays loaded for ${nextYear}. Add data/holidays-${nextYear}.json and run npm run data:seed-holidays ${nextYear}.` } : {}),
      });
    } catch {
      checks.push({ name: "holiday_data", status: "degraded", message: "Holiday data could not be checked." });
    }

    try {
      const jobs = await prisma.systemJob.findMany({ orderBy: { name: "asc" } });
      const dayAgo = Date.now() - 36 * 60 * 60 * 1000;
      const stale = jobs.filter((job) => job.name !== "maintenance" && (!job.last_finished_at || job.last_finished_at.getTime() < dayAgo));
      const failed = jobs.filter((job) => job.last_status === "failed");
      checks.push({
        name: "scheduled_jobs",
        status: failed.length || stale.length ? "degraded" : "healthy",
        details: Object.fromEntries(jobs.map((job) => [job.name, {
          status: job.last_status,
          finished_at: job.last_finished_at,
          duration_ms: job.last_duration_ms,
        }])),
        ...(failed.length || stale.length
          ? { message: `Failed: ${failed.map((job) => job.name).join(", ") || "none"}. Not run in 36h: ${stale.map((job) => job.name).join(", ") || "none"}.` }
          : {}),
      });
    } catch {
      checks.push({ name: "scheduled_jobs", status: "degraded", message: "Job history is unavailable." });
    }
  }

  const anyDown = checks.some((check) => check.status === "down");
  const allHealthy = checks.every((check) => check.status === "healthy");
  const overall = anyDown ? "down" : allHealthy ? "healthy" : "degraded";

  return Response.json(
    {
      status: overall,
      timestamp: new Date().toISOString(),
      version: "v1",
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? process.env.GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      region: process.env.VERCEL_REGION ?? null,
      uptime: process.uptime(),
      checks,
    },
    {
      status: overall === "down" ? 503 : 200,
      headers: baseHeaders({ cacheControl: "no-store, no-cache, must-revalidate" }),
    },
  );
}
