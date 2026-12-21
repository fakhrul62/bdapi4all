import { z } from "zod";
import { adminRoute } from "@/lib/admin-auth";
import { adminDeleteRecord, adminUpdateRecord } from "@/lib/admin-records";
import { successResponse } from "@/lib/response";

const idSchema = z.coerce.number().int().positive();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ category: string; id: string }> },
) {
  return adminRoute(request, async () => {
    const { category, id } = await context.params;
    const record = await adminUpdateRecord(category, idSchema.parse(id), await request.json());
    return successResponse(record);
  }, { mutates: true });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ category: string; id: string }> },
) {
  return adminRoute(request, async () => {
    const { category, id } = await context.params;
    const record = await adminDeleteRecord(category, idSchema.parse(id));
    return successResponse(record);
  }, { mutates: true });
}
