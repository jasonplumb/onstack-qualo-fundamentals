import type { MetricName } from "../../types.js";

/**
 * iXBRL concept local names per metric, highest priority first.
 *
 * FRC (FRS 102/105) and IFRS filings both appear under Companies House, and
 * older filings use the UK GAAP 2009 names. Matching is on the local name
 * (the part after the namespace prefix) so `uk-core:TurnoverRevenue`,
 * `core:TurnoverRevenue`, `frc:TurnoverRevenue` and `ifrs-full:Revenue` all
 * match. `RevenueFromContractsWithCustomers` is the IFRS 15 name.
 */
export const UK_METRIC_TAGS: Record<MetricName, readonly string[]> = {
  revenue: [
    "TurnoverRevenue",
    "Turnover",
    "Revenue",
    "RevenueFromContractsWithCustomers",
  ],
  net_income: [
    "ProfitLoss",
    "ProfitLossForFinancialYear",
    "ProfitLossForPeriod",
    "ProfitLossAttributableToOwnersOfParent",
    "ProfitLossAfterTax",
    "ProfitLossOnOrdinaryActivitiesAfterTax",
  ],
  assets: ["TotalAssets", "Assets"],
  equity: [
    "Equity",
    "ShareholderFunds",
    "ShareholdersFunds",
    "EquityShareholdersFunds",
    "NetAssetsLiabilities",
    "EquityAttributableToOwnersOfParent",
  ],
  diluted_eps: [
    "DilutedEarningsLossPerShare",
    "EarningsPerShareDiluted",
    "EarningsPerShareBasicAndDiluted",
    "DilutedEarningsPerShare",
  ],
  diluted_eps_ttm: [],
  shares_outstanding: [
    "NumberOrdinarySharesInIssueExcludingTreasuryOwnShares",
    "NumberOfSharesOutstanding",
    "NumberSharesIssuedFullyPaid",
    "NumberOfSharesIssuedAndFullyPaid",
  ],
  weighted_average_shares: [
    "WeightedAverageNumberOfDilutedSharesOutstanding",
    "WeightedAverageNumberOfSharesOutstandingBasic",
  ],
};

export const UK_FLOW_METRICS: ReadonlySet<MetricName> = new Set([
  "revenue",
  "net_income",
  "diluted_eps",
  "weighted_average_shares",
]);
