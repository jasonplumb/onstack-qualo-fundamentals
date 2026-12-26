import type { MetricName } from "../../types.js";

/**
 * India has no free official source for listed-company fundamentals that
 * allows commercial display and storage:
 *
 * - NSE corporate data (company fundamentals, results) is licensed by NSE
 *   Data & Analytics at a yearly fee.
 * - BSE corporate data (financial results) is sold under a licence with KYC
 *   and product fees, and redistribution is priced.
 * - Exchange website endpoints are not a documented public API and are not
 *   licensed for automated reuse. This package does not scrape them.
 * - MCA21 filed financial statements are paid documents.
 *
 * No account tags are mapped because no rows are produced. Fields show
 * "No data".
 */
export const IN_METRIC_TAGS: Record<MetricName, readonly string[]> = {
  revenue: [],
  net_income: [],
  assets: [],
  equity: [],
  diluted_eps: [],
  diluted_eps_ttm: [],
  shares_outstanding: [],
  weighted_average_shares: [],
};
