import { prisma } from "@/lib/db";
import { requireCronResponse } from "@/lib/cron-auth";
import { afterDataChange } from "@/lib/data-change";
import { errorResponse, successResponse } from "@/lib/response";
import { logger, sendAlert } from "@/lib/logger";

type JobOptions = {
  /** Lease length. Another trigger of the same job is skipped while the lease is held. */
  leaseMs?: number;
  /** Clear API caches after a successful run (for jobs that change public data). */
  invalidatesCache?: boolean;
};

/**
 * Take the job's lease with one atomic statement. Works through transaction poolers
 * (Supabase/PgBouncer), unlike session advisory locks.
 */
export async function acquireJobLease(name: string, leaseMs: number) {
  const until = new Date(Date.now() + leaseMs);
  const rows = await prisma.$queryRaw<Array<{ name: string }>>`
    INSERT INTO system_jobs (name, locked_until, last_started_at, last_status, run_count, updated_at)
    VALUES (${name}, ${until}, NOW(), 'running', 1, NOW())
    ON CONFLICT (name) DO UPDATE
      SET locked_until = EXCLUDED.locked_until,
          last_started_at = NOW(),
          last_status = 'running',
          run_count = system_jobs.run_count + 1,
          updated_at = NOW()
      WHERE system_jobs.locked_until IS NULL OR system_jobs.locked_until < NOW()
    RETURNING name
  `;
  return rows.length > 0;
}

export async function finishJob(name: string, status: "success" | "failed", startedAt: number, error?: string) {
  await prisma.systemJob.update({
    where: { name },
    data: {
      locked_until: null,
      last_finished_at: new Date(),
      last_status: status,
      last_error: error?.slice(0, 2000) ?? null,
      last_duration_ms: Date.now() - startedAt,
    },
  });
}

/** Shared wrapper for every scheduled route: auth, lease, timing, logging, alerting. */
export async function runCronJob<T>(
  request: Request,
  name: string,
  task: () => Promise<T>,
  options: JobOptions = {},
) {
  const unauthorized = requireCronResponse(request);
  if (unauthorized) return unauthorized;

  const startedAt = Date.now();
  let leased = false;
  try {
    leased = await acquireJobLease(name, options.leaseMs ?? 10 * 60_000);
  } catch (error) {
    await sendAlert(`Job ${name} could not reach the database`, { error: String(error) });
    return errorResponse("SERVICE_UNAVAILABLE", "Database unavailable.", 503);
  }
  if (!leased) {
    logger.info("job.skipped_locked", { job: name });
    return successResponse({ job: name, skipped: true, reason: "Another run of this job is in progress." });
  }

  try {
    const result = await task();
    if (options.invalidatesCache) await afterDataChange();
    await finishJob(name, "success", startedAt);
    logger.info("job.completed", { job: name, durationMs: Date.now() - startedAt });
    return successResponse({ job: name, duration_ms: Date.now() - startedAt, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finishJob(name, "failed", startedAt, message).catch(() => undefined);
    await sendAlert(`Job ${name} failed`, { error: message });
    return errorResponse("SERVER_ERROR", `Job ${name} failed. See logs for details.`, 500);
  }
}
