import type { MetricName } from "../../types.js";

/**
 * SEC us-gaap tags per metric, highest priority first.
 *
 * Revenue has several tags across filers and years. A company may use
 * `RevenueFromContractWithCustomerExcludingAssessedTax` in recent years and
 * `Revenues` or `SalesRevenueNet` in older ones, so the adapter tries every
 * candidate and picks per period and filing.
 */
export const US_METRIC_TAGS: Record<MetricName, readonly string[]> = {
  revenue: [
    "RevenueFromContractWithCustomerExcludingAssessedTax",
    "Revenues",
    "RevenueFromContractWithCustomerIncludingAssessedTax",
    "SalesRevenueNet",
    "SalesRevenueGoodsNet",
  ],
  net_income: [
    "NetIncomeLoss",
    "ProfitLoss",
    "NetIncomeLossAvailableToCommonStockholdersBasic",
  ],
  assets: ["Assets"],
  equity: [
    "StockholdersEquity",
    "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
  ],
  diluted_eps: [
    "EarningsPerShareDiluted",
    "EarningsPerShareBasicAndDiluted",
  ],
  diluted_eps_ttm: [],
  shares_outstanding: ["CommonStockSharesOutstanding"],
  weighted_average_shares: [
    "WeightedAverageNumberOfDilutedSharesOutstanding",
    "WeightedAverageNumberOfSharesOutstandingBasic",
  ],
};

/** Flow metrics come from income statement durations; the rest are instants. */
export const US_FLOW_METRICS: ReadonlySet<MetricName> = new Set([
  "revenue",
  "net_income",
  "diluted_eps",
  "weighted_average_shares",
]);
