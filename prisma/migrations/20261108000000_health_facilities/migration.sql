CREATE TABLE "health_facilities" (
    "id" SERIAL NOT NULL,
    "facility_code" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_bn" TEXT NOT NULL DEFAULT '',
    "description_en" TEXT NOT NULL DEFAULT '',
    "description_bn" TEXT NOT NULL DEFAULT '',
    "image_url" TEXT,
    "source" TEXT NOT NULL DEFAULT 'dghs_facility_registry',
    "source_url" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "needs_image" BOOLEAN NOT NULL DEFAULT true,
    "facility_type" TEXT NOT NULL,
    "division_name" TEXT,
    "district_name" TEXT,
    "upazila_name" TEXT,
    "is_private" BOOLEAN NOT NULL DEFAULT false,
    "source_checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "health_facilities_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "health_facilities_facility_code_key" ON "health_facilities"("facility_code");
CREATE INDEX "health_facilities_name_en_idx" ON "health_facilities"("name_en");
CREATE INDEX "health_facilities_name_bn_idx" ON "health_facilities"("name_bn");
CREATE INDEX "health_facilities_facility_type_idx" ON "health_facilities"("facility_type");
CREATE INDEX "health_facilities_division_name_district_name_upazila_name_idx" ON "health_facilities"("division_name", "district_name", "upazila_name");
CREATE INDEX "health_facilities_is_private_idx" ON "health_facilities"("is_private");
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "health_facilities_name_en_trgm_idx" ON "health_facilities" USING GIN ("name_en" gin_trgm_ops);
CREATE INDEX "health_facilities_name_bn_trgm_idx" ON "health_facilities" USING GIN ("name_bn" gin_trgm_ops);
