-- Scheduled-job leases, run history and the database keep-alive heartbeat.
CREATE TABLE IF NOT EXISTS "system_jobs" (
    "name" TEXT NOT NULL,
    "locked_until" TIMESTAMP(3),
    "last_started_at" TIMESTAMP(3),
    "last_finished_at" TIMESTAMP(3),
    "last_status" TEXT,
    "last_error" TEXT,
    "last_duration_ms" INTEGER,
    "run_count" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_jobs_pkey" PRIMARY KEY ("name")
);

-- Keep this server-only like every other table (see 20261011010000_server_only_database_access).
ALTER TABLE "system_jobs" ENABLE ROW LEVEL SECURITY;

-- health_facilities was created after the server-only migration and missed it.
ALTER TABLE "health_facilities" ENABLE ROW LEVEL SECURITY;
