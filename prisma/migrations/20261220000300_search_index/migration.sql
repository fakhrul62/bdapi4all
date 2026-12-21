-- One ranked search index over every searchable dataset (encyclopedia + geography).
-- Replaces ~30 parallel ILIKE queries per /search request with one indexed query.
-- Refreshed by the data jobs and after admin edits (REFRESH ... CONCURRENTLY).
CREATE EXTENSION IF NOT EXISTS pg_trgm;

DROP MATERIALIZED VIEW IF EXISTS search_index;
CREATE MATERIALIZED VIEW search_index AS
WITH rows AS (
  SELECT 'rivers'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM rivers
UNION ALL
  SELECT 'canals'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM canals
UNION ALL
  SELECT 'haors'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM haors
UNION ALL
  SELECT 'forests'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM forests
UNION ALL
  SELECT 'islands'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM islands
UNION ALL
  SELECT 'seasons'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM seasons
UNION ALL
  SELECT 'animals'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM animals
UNION ALL
  SELECT 'flowers'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM flowers
UNION ALL
  SELECT 'trees'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM trees
UNION ALL
  SELECT 'festivals'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM festivals
UNION ALL
  SELECT 'traditional-foods'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM traditional_foods
UNION ALL
  SELECT 'spices'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM spices
UNION ALL
  SELECT 'traditional-clothing'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM traditional_clothing
UNION ALL
  SELECT 'traditional-music'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM traditional_music
UNION ALL
  SELECT 'traditional-crafts'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM traditional_crafts
UNION ALL
  SELECT 'historical-periods'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM historical_periods
UNION ALL
  SELECT 'historical-events'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM historical_events
UNION ALL
  SELECT 'historical-places'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM historical_places
UNION ALL
  SELECT 'political-leaders'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM political_leaders
UNION ALL
  SELECT 'political-parties'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM political_parties
UNION ALL
  SELECT 'authors'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM authors
UNION ALL
  SELECT 'books'::text AS category, id AS record_id, COALESCE(NULLIF(title_en, ''), name_en) AS name_en, NULLIF(COALESCE(NULLIF(title_bn, ''), name_bn), '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM books
UNION ALL
  SELECT 'sports-categories'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM sports_categories
UNION ALL
  SELECT 'players'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM players
UNION ALL
  SELECT 'national-teams'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM national_teams
UNION ALL
  SELECT 'scientists'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM scientists
UNION ALL
  SELECT 'artists'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM artists
UNION ALL
  SELECT 'freedom-fighters'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM freedom_fighters
UNION ALL
  SELECT 'health-facilities'::text AS category, id AS record_id, name_en AS name_en, NULLIF(name_bn, '') AS name_bn, NULLIF(description_en, '') AS description_en, image_url, verified, source, source_url FROM health_facilities
UNION ALL
  SELECT 'divisions'::text, id, name_en, NULLIF(name_bn, ''), NULL::text, NULL::text, verified, source, NULL::text FROM divisions
UNION ALL
  SELECT 'districts'::text, id, name_en, NULLIF(name_bn, ''), NULL::text, NULL::text, verified, source, NULL::text FROM districts
UNION ALL
  SELECT 'upazilas'::text, id, name_en, NULLIF(name_bn, ''), NULL::text, NULL::text, verified, source, NULL::text FROM upazilas
UNION ALL
  SELECT 'unions'::text, id, name_en, NULLIF(name_bn, ''), NULL::text, NULL::text, false, NULL::text, NULL::text FROM unions
)
SELECT
  category,
  record_id,
  name_en,
  name_bn,
  description_en,
  image_url,
  verified,
  source,
  source_url,
  lower(coalesce(name_en, '') || ' ' || coalesce(name_bn, '')) AS search_name,
  setweight(to_tsvector('simple', coalesce(name_en, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(name_bn, '')), 'A') ||
  setweight(to_tsvector('simple', left(coalesce(description_en, ''), 4000)), 'C') AS document
FROM rows;

CREATE UNIQUE INDEX search_index_category_record_key ON search_index (category, record_id);
CREATE INDEX search_index_document_idx ON search_index USING GIN (document);
CREATE INDEX search_index_name_trgm_idx ON search_index USING GIN (search_name gin_trgm_ops);
CREATE INDEX search_index_category_idx ON search_index (category);

-- Keep it server-only: materialized views cannot use RLS, so revoke the Supabase REST roles.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON search_index FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON search_index FROM authenticated;
  END IF;
END $$;
