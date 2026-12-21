import { z } from "zod";
import { handleApi } from "@/lib/api-handler";
import { loadBanks } from "@/lib/banks";
import { optionsResponse } from "@/lib/response";
import { parseSearchParams } from "@/lib/validators";

export const runtime = "nodejs";

const querySchema = z.object({
  bank_code: z.string().regex(/^\d{3}$/).optional(),
  district: z.string().trim().min(2).max(40).optional(),
  q: z.string().trim().min(2).max(80).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

/** GET /bank-branches?bank_code=010&district=Dhaka&q=motijheel: branches with routing numbers. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const query = parseSearchParams(request, querySchema);
    const { branches, source } = await loadBanks();
    const q = query.q?.toLowerCase();
    const district = query.district?.toLowerCase();
    const matches = branches.filter((branch) =>
      (!query.bank_code || branch.bank_code === query.bank_code) &&
      (!district || branch.district.toLowerCase() === district) &&
      (!q || branch.branch_name.toLowerCase().includes(q) || branch.bank_name.toLowerCase().includes(q)));
    const start = (query.page - 1) * query.limit;
    return {
      data: matches.slice(start, start + query.limit),
      meta: { pagination: { page: query.page, limit: query.limit, total: matches.length, total_pages: Math.ceil(matches.length / query.limit) }, source },
      cacheControl: "public, s-maxage=604800, stale-while-revalidate=86400",
    };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
