import { z } from "zod";
import { handleApi } from "@/lib/api-handler";
import { takaInWords } from "@/lib/bn-calendar";
import { optionsResponse } from "@/lib/response";
import { parseSearchParams } from "@/lib/validators";

export const runtime = "nodejs";

const querySchema = z.object({
  amount: z.string().trim().transform((value) => value.replace(/[,\s৳]/g, "")).pipe(
    z.string().regex(/^\d{1,13}(\.\d{1,2})?$/, "Use an amount like 120050.75 (at most 2 decimal places)."),
  ),
});

/** GET /bn/taka-in-words?amount=120050.75: cheque/invoice wording in English and Bengali. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const { amount } = parseSearchParams(request, querySchema);
    return {
      data: takaInWords(Number(amount)),
      cacheControl: "public, s-maxage=31536000, stale-while-revalidate=86400",
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
