import { adminRoute } from "@/lib/admin-auth";
import { adminBulkUpdate } from "@/lib/admin-records";
import { successResponse } from "@/lib/response";

export async function POST(request: Request) {
  return adminRoute(request, async () => {
    const result = await adminBulkUpdate(await request.json());
    return successResponse(result);
  }, { mutates: true });
}
