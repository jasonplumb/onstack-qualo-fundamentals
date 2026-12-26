import type { MetricName } from "../types.js";

/**
 * IFRS taxonomy local names used by ESEF / UKSEF annual reports (xXRL-JSON
 * from filings.xbrl.org), highest priority first. Matching is on the local
 * name so the `ifrs-full:` prefix is ignored.
 */
export const ESEF_METRIC_TAGS: Record<MetricName, readonly string[]> = {
  revenue: [
    "Revenue",
    "RevenueFromContractsWithCustomers",
    "TurnoverRevenue",
    "Turnover",
  ],
  net_income: [
    "ProfitLoss",
    "ProfitLossForPeriod",
    "ProfitLossAttributableToOwnersOfParent",
    "ProfitLossForFinancialYear",
  ],
  assets: ["Assets", "TotalAssets"],
  equity: [
    "Equity",
    "EquityAttributableToOwnersOfParent",
    "NetAssetsLiabilities",
  ],
  diluted_eps: [
    "EarningsPerShareDiluted",
    "EarningsPerShareBasicAndDiluted",
    "DilutedEarningsLossPerShare",
  ],
  diluted_eps_ttm: [],
  shares_outstanding: [
    "NumberOfSharesOutstanding",
    "NumberOrdinarySharesInIssueExcludingTreasuryOwnShares",
  ],
  weighted_average_shares: [
    "WeightedAverageNumberOfDilutedSharesOutstanding",
    "WeightedAverageNumberOfSharesOutstandingBasic",
  ],
};

export const ESEF_FLOW_METRICS: ReadonlySet<MetricName> = new Set([
  "revenue",
  "net_income",
  "diluted_eps",
  "weighted_average_shares",
]);
