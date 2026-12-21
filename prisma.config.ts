import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: ".env.local" });
config();

/**
 * Migrations need a session connection. Supabase's transaction pooler (port 6543)
 * breaks them, so use MIGRATE_DATABASE_URL when set, otherwise the same pooler host
 * in session mode (port 5432). The app itself keeps using DATABASE_URL.
 */
function migrationUrl() {
  if (process.env.MIGRATE_DATABASE_URL) return process.env.MIGRATE_DATABASE_URL;
  const raw = process.env.DATABASE_URL;
  if (!raw) return raw;
  try {
    const url = new URL(raw);
    if (url.hostname.endsWith(".pooler.supabase.com") && url.port === "6543") {
      url.port = "5432";
      url.searchParams.delete("pgbouncer");
      return url.toString();
    }
  } catch {
    // Not a URL Prisma can use either; let Prisma report it.
  }
  return raw;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: migrationUrl(),
  },
});
