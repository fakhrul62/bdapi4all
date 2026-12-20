import { prisma } from "@/lib/db";
import { runCronJob } from "@/lib/jobs";

export const runtime = "nodejs";
export const maxDuration = 120;

const USAGE_LOG_RETENTION_DAYS = 90;

/** Weekly housekeeping: prune old usage logs and close abandoned enrichment runs. */
export async function GET(request: Request) {
  return runCronJob(request, "maintenance", async () => {
    const cutoff = new Date(Date.now() - USAGE_LOG_RETENTION_DAYS * 86_400_000);
    const [usageLogs, staleRuns] = await Promise.all([
      prisma.apiUsageLog.deleteMany({ where: { created_at: { lt: cutoff } } }),
      prisma.enrichmentRun.updateMany({
        where: { status: "running", started_at: { lt: new Date(Date.now() - 60 * 60_000) } },
        data: { status: "failed", finished_at: new Date(), errors: ["Marked failed by maintenance: the run never finished."] },
      }),
    ]);
    return { usage_logs_deleted: usageLogs.count, stale_runs_closed: staleRuns.count, retention_days: USAGE_LOG_RETENTION_DAYS };
  }, { leaseMs: 3 * 60_000, invalidatesCache: true });
}
