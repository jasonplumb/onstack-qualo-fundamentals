import type { MetricName } from "../../types.js";

/**
 * iXBRL concept local names per metric, highest priority first.
 *
 * FRC (FRS 102/105) and IFRS filings both appear under Companies House, and
 * older filings use the UK GAAP 2009 names. Matching is on the local name
 * (the part after the namespace prefix) so `uk-core:TurnoverRevenue`,
 * `core:TurnoverRevenue` and `frc:TurnoverRevenue` all map to turnover.
 */
export const UK_METRIC_TAGS: Record<MetricName, readonly string[]> = {
  revenue: [
    "TurnoverRevenue",
    "Turnover",
    "Revenue",
    "RevenueFromContractsWithCustomers",
  ],
  net_income: [
    "ProfitLossForFinancialYear",
    "ProfitLossForPeriod",
    "ProfitLoss",
    "ProfitLossAfterTax",
    "ProfitLossOnOrdinaryActivitiesAfterTax",
    "ProfitLossAttributableToOwnersOfParent",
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
};

export const UK_FLOW_METRICS: ReadonlySet<MetricName> = new Set([
  "revenue",
  "net_income",
]);
