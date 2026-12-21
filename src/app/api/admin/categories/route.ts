import { adminRoute } from "@/lib/admin-auth";
import { adminCategories } from "@/lib/admin-records";
import { successResponse } from "@/lib/response";

export async function GET(request: Request) {
  return adminRoute(request, async () => {
    return successResponse(adminCategories());
  });
}
