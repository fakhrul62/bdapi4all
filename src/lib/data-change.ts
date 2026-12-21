import { invalidateCache } from "@/lib/cache";
import { refreshSearchIndex } from "@/lib/search";

/** Call after any write to public data: clears API caches and rebuilds the search index. */
export async function afterDataChange() {
  const [, searchRefreshed] = await Promise.all([invalidateCache(), refreshSearchIndex()]);
  return { cache_cleared: true, search_index_refreshed: searchRefreshed };
}
