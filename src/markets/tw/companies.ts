/**
 * Starter Taiwan tickers for the searchable company directory. Prices and
 * dividends are read from TWSE OpenAPI; the directory uses the same stock
 * codes. `company_id` is the TWSE stock code.
 */
export const TW_COMPANIES: Record<
  string,
  { name: string; exchange: string }
> = {
  "2330": { name: "Taiwan Semiconductor Manufacturing Company", exchange: "TWSE" },
  "2317": { name: "Hon Hai Precision Industry", exchange: "TWSE" },
  "2454": { name: "MediaTek Inc.", exchange: "TWSE" },
  "2412": { name: "Chunghwa Telecom", exchange: "TWSE" },
  "2881": { name: "Fubon Financial Holding", exchange: "TWSE" },
  "2882": { name: "Cathay Financial Holding", exchange: "TWSE" },
  "1301": { name: "Formosa Plastics Corporation", exchange: "TWSE" },
  "1303": { name: "Nan Ya Plastics Corporation", exchange: "TWSE" },
  "2308": { name: "Delta Electronics", exchange: "TWSE" },
  "2603": { name: "Evergreen Marine Corporation", exchange: "TWSE" },
  "1216": { name: "Uni-President Enterprises", exchange: "TWSE" },
  "2207": { name: "Hotai Motor Co., Ltd.", exchange: "TWSE" },
};
