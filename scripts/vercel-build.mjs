/**
 * Vercel runs `npm run vercel-build` instead of `build` when it exists.
 * Production deployments apply pending migrations first, so code never goes live
 * ahead of its schema (a failed migration fails the deploy and the old version stays
 * live). Preview deployments never touch the database schema.
 */
import { execSync } from "node:child_process";

const run = (command) => execSync(command, { stdio: "inherit", env: process.env });

if (process.env.VERCEL_ENV === "production" && process.env.DATABASE_URL && process.env.SKIP_MIGRATIONS !== "1") {
  console.log("Production deploy: applying pending database migrations.");
  run("npx prisma migrate deploy");
} else {
  console.log(`Skipping migrations (VERCEL_ENV=${process.env.VERCEL_ENV ?? "unset"}).`);
}

run("npx prisma generate");
run("npx next build");
