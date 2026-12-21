import { z } from "zod";
import { handleApi } from "@/lib/api-handler";
import { formatLakhCrore, numberToWordsBn, numberToWordsEn } from "@/lib/bn-calendar";
import { toBanglaDigits } from "@/lib/bn";
import { optionsResponse } from "@/lib/response";
import { parseSearchParams } from "@/lib/validators";

export const runtime = "nodejs";

const querySchema = z.object({
  number: z.string().trim().transform((value) => value.replace(/[,\s]/g, "")).pipe(
    z.string().regex(/^\d{1,15}$/, "Use a whole number with at most 15 digits."),
  ),
});

/** GET /bn/number-to-words?number=1234567: words in English (lakh/crore) and Bengali. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const { number } = parseSearchParams(request, querySchema);
    const value = Number(number);
    return {
      data: {
        number: value,
        formatted_en: formatLakhCrore(value),
        formatted_bn: toBanglaDigits(formatLakhCrore(value)),
        words_en: numberToWordsEn(value),
        words_bn: numberToWordsBn(value),
      },
      cacheControl: "public, s-maxage=31536000, stale-while-revalidate=86400",
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
