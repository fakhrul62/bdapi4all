import { handleApi } from "@/lib/api-handler";
import { loadBanks } from "@/lib/banks";
import { optionsResponse } from "@/lib/response";

export const runtime = "nodejs";

/** GET /banks: every scheduled bank with its BEFTN bank code and branch count. */
export async function GET(request: Request) {
  return handleApi(request, async () => {
    const { banks, source } = await loadBanks();
    const q = new URL(request.url).searchParams.get("q")?.trim().toLowerCase();
    const data = q ? banks.filter((bank) => bank.bank_name.toLowerCase().includes(q) || bank.bank_code === q) : banks;
    return { data, meta: { count: data.length, source }, cacheControl: "public, s-maxage=604800, stale-while-revalidate=86400" };
  });
}

export function OPTIONS() {
  return optionsResponse();
}
