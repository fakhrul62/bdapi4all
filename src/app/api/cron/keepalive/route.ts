import { prisma } from "@/lib/db";
import { redis } from "@/lib/redis";
import { runCronJob } from "@/lib/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Keeps free-tier services from being paused for inactivity:
 * - Supabase pauses a free project after about a week without activity.
 * - Upstash can archive idle free databases.
 * runCronJob already writes the `system_jobs` heartbeat row (a real write); this adds a
 * read across a real table and a Redis round trip.
 */
export async function GET(request: Request) {
  return runCronJob(request, "keepalive", async () => {
    const startedAt = Date.now();
    const [divisions] = await Promise.all([
      prisma.division.count(),
      prisma.$queryRaw`SELECT 1`,
    ]);
    const databaseMs = Date.now() - startedAt;

    let redisStatus = "not_configured";
    if (redis) {
      await redis.set("bdapi4all:keepalive", new Date().toISOString(), { ex: 60 * 60 * 24 * 30 });
      redisStatus = "ok";
    }
    return { database: "ok", database_ms: databaseMs, divisions, redis: redisStatus };
  }, { leaseMs: 60_000 });
}
