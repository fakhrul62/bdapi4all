import { z } from "zod";
import { runEncyclopediaEnrichment } from "@/lib/encyclopedia-enrichment";
import { runCronJob } from "@/lib/jobs";

export const runtime = "nodejs";
export const maxDuration = 300;

const querySchema = z.object({
  category: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export async function GET(request: Request) {
  return runCronJob(request, "encyclopedia-enrichment", async () => {
    const query = querySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    // Leave a margin under maxDuration so the run always records its own result.
    return runEncyclopediaEnrichment({ category: query.category, limit: query.limit, budgetMs: 240_000 });
  }, { invalidatesCache: true, leaseMs: 6 * 60_000 });
}
