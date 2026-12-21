import { z } from "zod";
import { handleApi } from "@/lib/api-handler";
import { fromBanglaDate, toBanglaDate } from "@/lib/bn-calendar";
import { errorResponse, optionsResponse } from "@/lib/response";
import { parseSearchParams } from "@/lib/validators";

export const runtime = "nodejs";

const querySchema = z.object({
  year: z.coerce.number().int().min(1300).max(1600),
  month: z.coerce.number().int().min(1).max(12),
  day: z.coerce.number().int().min(1).max(31),
});

/** GET /bn/to-gregorian?year=1433&month=9&day=1: Bangla date to Gregorian. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const query = parseSearchParams(request, querySchema);
    let gregorian: string;
    try {
      gregorian = fromBanglaDate(query.year, query.month, query.day);
    } catch (error) {
      throw errorResponse("INVALID_PARAMETER", error instanceof Error ? error.message : "Invalid Bangla date.", 400, { docsPath: "/docs/bn-to-gregorian" });
    }
    return {
      data: { gregorian, bangla: toBanglaDate(gregorian) },
      cacheControl: "public, s-maxage=31536000, stale-while-revalidate=86400",
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
