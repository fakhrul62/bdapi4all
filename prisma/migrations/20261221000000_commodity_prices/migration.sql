CREATE TABLE "commodity_prices" (
    "id" SERIAL NOT NULL,
    "report_date" DATE NOT NULL,
    "item" TEXT NOT NULL,
    "serial" INTEGER NOT NULL,
    "name_bn" TEXT NOT NULL,
    "name_en" TEXT,
    "unit_bn" TEXT,
    "unit_en" TEXT,
    "price_bdt" DOUBLE PRECISION NOT NULL,
    "last_week_bdt" DOUBLE PRECISION,
    "change_vs_last_week_percent" DOUBLE PRECISION,
    "last_month_bdt" DOUBLE PRECISION,
    "change_vs_last_month_percent" DOUBLE PRECISION,
    "last_year_bdt" DOUBLE PRECISION,
    "change_vs_last_year_percent" DOUBLE PRECISION,
    "source_url" TEXT NOT NULL,
    "imported_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "commodity_prices_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "commodity_prices_report_date_item_key" ON "commodity_prices"("report_date", "item");
CREATE INDEX "commodity_prices_item_report_date_idx" ON "commodity_prices"("item", "report_date");
ALTER TABLE "commodity_prices" ENABLE ROW LEVEL SECURITY;
