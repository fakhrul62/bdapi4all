export const DAM_SOURCE = {
  name: "Department of Agricultural Marketing (DAM): weekly retail prices in Dhaka city (average of 4 markets)",
  url: "https://dam.gov.bd/pages/monthly-reports/retail-market-prices-in-dhaka-city-ol414e-6a6ade32c202d618dd59d411",
  licence: "Government publication",
  note: "Decoded from DAM's PDF reports (not OCR); each row's percentage changes were checked against its prices.",
};

export const COMMODITY_SELECT = {
  report_date: true, item: true, name_en: true, name_bn: true, unit_en: true, unit_bn: true, price_bdt: true,
  last_week_bdt: true, change_vs_last_week_percent: true, last_month_bdt: true, change_vs_last_month_percent: true,
  last_year_bdt: true, change_vs_last_year_percent: true, source_url: true,
} as const;
