import type { MetricName } from "../../types.js";

/**
 * EDINET XBRL element IDs (with taxonomy prefix) per metric, highest
 * priority first. Covers the management-summary rows (`jpcrp_cor:...Summary`)
 * and the primary statements for JP GAAP (`jppfs_cor`) and IFRS (`jpigp_cor`).
 *
 * Japan's summary row for share count is total issued shares
 * (`TotalNumberOfIssuedSharesSummaryOfBusinessResults`), which includes
 * treasury shares. The annual report summary has no separate outstanding
 * share count, so the issued count is returned and no treasury deduction is
 * guessed.
 */
export const JP_METRIC_TAGS: Record<MetricName, readonly string[]> = {
  revenue: [
    "jpcrp_cor:NetSalesSummaryOfBusinessResults",
    "jppfs_cor:NetSales",
    "jpigp_cor:RevenueIFRS",
    "jpcrp_cor:RevenueIFRSSummaryOfBusinessResults",
    "jpcrp_cor:OperatingRevenue1SummaryOfBusinessResults",
    "jpcrp_cor:OperatingRevenue2SummaryOfBusinessResults",
    "jpcrp_cor:RevenueKeyFinancialData",
  ],
  net_income: [
    "jpcrp_cor:ProfitLossAttributableToOwnersOfParentSummaryOfBusinessResults",
    "jppfs_cor:ProfitLoss",
    "jpigp_cor:ProfitLossIFRS",
    "jpcrp_cor:ProfitLossIFRSSummaryOfBusinessResults",
  ],
  assets: [
    "jpcrp_cor:TotalAssetsSummaryOfBusinessResults",
    "jppfs_cor:Assets",
    "jpigp_cor:AssetsIFRS",
  ],
  equity: [
    "jpcrp_cor:NetAssetsSummaryOfBusinessResults",
    "jppfs_cor:NetAssets",
    "jpigp_cor:EquityIFRS",
  ],
  diluted_eps: [
    "jpcrp_cor:DilutedEarningsPerShareSummaryOfBusinessResults",
    "jpcrp_cor:DilutedEarningsLossPerShareIFRSSummaryOfBusinessResults",
    "jpcrp_cor:DilutedEarningsLossPerShareUSGAAPSummaryOfBusinessResults",
    "jpcrp_cor:DilutedEarningsLossPerShareJMISSummaryOfBusinessResults",
  ],
  diluted_eps_ttm: [],
  shares_outstanding: [
    "jpcrp_cor:TotalNumberOfIssuedSharesSummaryOfBusinessResults",
    "jpcrp_cor:NumberOfIssuedSharesAsOfFiscalYearEndIssuedSharesTotalNumberOfSharesEtc",
  ],
  weighted_average_shares: [],
};

export const JP_FLOW_METRICS: ReadonlySet<MetricName> = new Set([
  "revenue",
  "net_income",
  "diluted_eps",
]);
