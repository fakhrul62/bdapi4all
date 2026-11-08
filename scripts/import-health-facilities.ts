import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { config } from "dotenv";
import { Prisma, PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { databaseConnectionOptions } from "../src/lib/db-config";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

const sourceUrl = "https://hrm.dghs.gov.bd/index.php/public/facility-registry";
const inputPath = process.argv[2] ?? "data/health-facilities.jsonl";
const recordSchema = z.object({
  facility_code: z.string().regex(/^\d{8}$/),
  name_en: z.string().trim().min(1).max(500),
  name_bn: z.string().max(500),
  facility_type: z.string().trim().min(1).max(200),
  division_name: z.string().max(120).nullable(),
  district_name: z.string().max(120).nullable(),
  upazila_name: z.string().max(160).nullable(),
  is_private: z.boolean(),
  source_url: z.string().url(),
});

const prisma = new PrismaClient({ adapter: new PrismaPg(databaseConnectionOptions()) });

async function main() {
  const records: Prisma.HealthFacilityCreateManyInput[] = [];
  const codes = new Set<string>();
  const lines = createInterface({ input: createReadStream(inputPath), crlfDelay: Infinity });
  let lineNumber = 0;
  const importedAt = new Date();

  for await (const line of lines) {
    lineNumber += 1;
    if (!line.trim()) continue;
    let parsed: unknown;
    try {
      parsed = recordSchema.parse(JSON.parse(line));
    } catch (error) {
      throw new Error(`Invalid health facility at JSONL line ${lineNumber}: ${error instanceof Error ? error.message : "invalid record"}`);
    }
    const record = parsed as z.infer<typeof recordSchema>;
    if (codes.has(record.facility_code)) {
      throw new Error(`Duplicate facility code ${record.facility_code}; no data was imported.`);
    }
    codes.add(record.facility_code);
    records.push({
      ...record,
      source: "dghs_facility_registry",
      source_checked_at: importedAt,
      verified: false,
      needs_image: true,
    });
  }

  if (records.length < 100) {
    throw new Error(`Only ${records.length} records were read; refusing to import an incomplete snapshot.`);
  }

  const inserted = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(42026108)`;
    let count = 0;
    for (let offset = 0; offset < records.length; offset += 500) {
      const batch = records.slice(offset, offset + 500);
      count += (await tx.healthFacility.createMany({ data: batch, skipDuplicates: true })).count;
    }
    return count;
  }, { timeout: 120_000, maxWait: 10_000 });

  console.log(`Health facilities: inserted ${inserted} new records; existing records were preserved.`);
  console.log(`Source: ${sourceUrl}`);
  console.log("Imported records remain unverified until reviewed.");
}

main().catch((error: unknown) => {
  let message = error instanceof Error ? error.message : "Unknown database error";
  const url = process.env.DATABASE_URL;
  if (url) {
    try {
      const password = new URL(url).password;
      message = message.replaceAll(url, "[database URL]");
      if (password) message = message.replaceAll(decodeURIComponent(password), "[redacted]");
    } catch {
      message = message.replaceAll(url, "[database URL]");
    }
  }
  console.error("Health facility import failed:", message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
