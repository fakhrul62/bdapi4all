import { z } from "zod";
import { normalizeAndAuditData } from "@/lib/data-quality";
import { runCronJob } from "@/lib/jobs";

export const runtime = "nodejs";
export const maxDuration = 300;

const querySchema = z.object({
  category: z.string().optional(),
});

export async function GET(request: Request) {
  return runCronJob(request, "data-quality", async () => {
    const query = querySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    return normalizeAndAuditData(query.category);
  }, { invalidatesCache: true, leaseMs: 6 * 60_000 });
}
