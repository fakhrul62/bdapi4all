import { z } from "zod";
import { adminRoute } from "@/lib/admin-auth";
import { adminDuplicateRecords } from "@/lib/admin-records";
import { successResponse } from "@/lib/response";

const querySchema = z.object({
  category: z.string().min(1),
});

export async function GET(request: Request) {
  return adminRoute(request, async () => {
    const url = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(url.searchParams));
    const duplicates = await adminDuplicateRecords(query.category);
    return successResponse(duplicates);
  });
}
