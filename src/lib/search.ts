import { prisma } from "@/lib/db";
import { encyclopediaCategories } from "@/lib/encyclopedia";
import { logger } from "@/lib/logger";

/** Datasets in the search index that are not encyclopedia categories. */
const GEO_TITLES: Record<string, string> = {
  divisions: "Divisions",
  districts: "Districts",
  upazilas: "Upazilas",
  unions: "Unions",
};

export const searchCategoryTitles: Record<string, string> = {
  ...GEO_TITLES,
  ...Object.fromEntries(encyclopediaCategories.map((category) => [category.slug, category.title])),
};

export type SearchHit = {
  category: string;
  category_title: string;
  id: number;
  name_en: string;
  name_bn: string | null;
  description_en: string | null;
  image_url: string | null;
  verified: boolean;
  source: string | null;
  source_url: string | null;
  score: number;
};

type Row = Omit<SearchHit, "category_title" | "id" | "score"> & { record_id: number; score: number; total: bigint };

/**
 * One ranked query over the `search_index` materialized view:
 * - exact name match (English or Bengali) ranks first, then prefix matches,
 * - full-text rank (names weigh more than descriptions),
 * - trigram similarity, so small typos still match ("Padda" finds "Padma"),
 * - verified records get a small boost.
 */
export async function searchIndex(input: { q: string; categories?: string[]; limit: number; offset: number }) {
  const term = input.q.trim().toLowerCase().slice(0, 200);
  const categories = input.categories?.length ? input.categories : null;

  const rows = await prisma.$queryRaw<Row[]>`
    WITH query AS (
      SELECT websearch_to_tsquery('simple', ${term}) AS tsq, ${term}::text AS term
    )
    SELECT category, record_id, name_en, name_bn, description_en, image_url, verified, source, source_url,
      (
        CASE WHEN lower(name_en) = query.term OR lower(coalesce(name_bn, '')) = query.term THEN 4 ELSE 0 END
        + CASE WHEN lower(name_en) LIKE query.term || '%' OR coalesce(name_bn, '') LIKE query.term || '%' THEN 1.5 ELSE 0 END
        + ts_rank(document, query.tsq) * 2
        + similarity(search_name, query.term)
        + CASE WHEN verified THEN 0.2 ELSE 0 END
      )::float AS score,
      COUNT(*) OVER () AS total
    FROM search_index, query
    WHERE (document @@ query.tsq OR search_name % query.term OR search_name LIKE '%' || query.term || '%')
      AND (${categories}::text[] IS NULL OR category = ANY(${categories}::text[]))
    ORDER BY score DESC, category ASC, record_id ASC
    LIMIT ${input.limit} OFFSET ${input.offset}
  `;

  let matched = rows;
  let fuzzy = false;
  if (rows.length === 0 && input.offset === 0 && term.length >= 3) {
    // Nothing matched directly: try word similarity so typos ("padda") still find "Padma".
    fuzzy = true;
    matched = await prisma.$queryRaw<Row[]>`
      SELECT category, record_id, name_en, name_bn, description_en, image_url, verified, source, source_url,
        word_similarity(${term}, search_name)::float AS score,
        COUNT(*) OVER () AS total
      FROM search_index
      WHERE word_similarity(${term}, search_name) > 0.35
        AND (${categories}::text[] IS NULL OR category = ANY(${categories}::text[]))
      ORDER BY score DESC, similarity(lower(name_en), ${term}) DESC, length(name_en) ASC, record_id ASC
      LIMIT ${input.limit}
    `;
  }

  return {
    fuzzy,
    total: matched.length ? Number(matched[0].total) : 0,
    items: matched.map((row): SearchHit => ({
      category: row.category,
      category_title: searchCategoryTitles[row.category] ?? row.category,
      id: row.record_id,
      name_en: row.name_en,
      name_bn: row.name_bn,
      description_en: row.description_en,
      image_url: row.image_url,
      verified: row.verified,
      source: row.source,
      source_url: row.source_url,
      score: Math.round(row.score * 1000) / 1000,
    })),
  };
}

/** Rebuild the index without blocking readers. Safe to call after any data write. */
export async function refreshSearchIndex() {
  try {
    await prisma.$executeRawUnsafe("REFRESH MATERIALIZED VIEW CONCURRENTLY search_index");
    return true;
  } catch (error) {
    logger.warn("search.refresh_failed", { error });
    return false;
  }
}
