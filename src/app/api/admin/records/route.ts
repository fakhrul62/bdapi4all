import { z } from "zod";
import { adminRoute } from "@/lib/admin-auth";
import { adminListRecords } from "@/lib/admin-records";
import { successResponse } from "@/lib/response";

const querySchema = z.object({
  category: z.string().min(1),
  page: z.coerce.number().int().min(1).max(1000, "page must be at most 1000; narrow the query with filters instead.").default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(["all", "verified", "unverified", "needs_image"]).default("all"),
  q: z.string().optional(),
});

export async function GET(request: Request) {
  return adminRoute(request, async () => {
    const url = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(url.searchParams));
    const result = await adminListRecords({
      categorySlug: query.category,
      page: query.page,
      limit: query.limit,
      status: query.status,
      q: query.q,
    });

    return successResponse(result.records, {
      meta: {
        category: {
          slug: result.category.slug,
          title: result.category.title,
          group: result.category.group,
        },
        ...result.meta,
      },
    });
  });
}
