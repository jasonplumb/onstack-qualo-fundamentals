import type { MetricName } from "../../types.js";

/**
 * One DART account rule. A rule matches a statement row when every field set
 * on the rule equals the row field. Rules are listed in priority order.
 */
export interface KrAccountRule {
  /** Korean account name (`account_nm`) as filed. */
  name?: string;
  /** DART XBRL standard account ID (`account_id`). */
  id?: string;
}

/**
 * DART Open API account rules per metric, highest priority first.
 * Korean statements usually carry a Korean account name (`account_nm`) and,
 * for IFRS filers, a standard account ID (`account_id`). Both are matched.
 *
 * `shares_outstanding` is not in the financial statements response. It comes
 * from the `stockTotqySttus` endpoint and is handled in the fetcher.
 */
export const KR_METRIC_ACCOUNTS: Record<MetricName, readonly KrAccountRule[]> = {
  revenue: [
    { name: "매출액", id: "ifrs-full_Revenue" },
    { name: "매출액" },
    { name: "수익(매출액)" },
    { name: "영업수익" },
    { id: "ifrs-full_Revenue" },
    { id: "dart_OperatingRevenue" },
  ],
  net_income: [
    { name: "당기순이익", id: "ifrs-full_ProfitLoss" },
    { name: "당기순이익" },
    { name: "당기순이익(손실)" },
    { name: "순이익" },
    { id: "ifrs-full_ProfitLoss" },
    { name: "지배기업의 소유주에게 귀속되는 당기순이익" },
    { id: "ifrs-full_ProfitLossAttributableToOwnersOfParent" },
  ],
  assets: [
    { name: "자산총계", id: "ifrs-full_Assets" },
    { name: "자산총계" },
    { id: "ifrs-full_Assets" },
  ],
  equity: [
    { name: "자본총계", id: "ifrs-full_Equity" },
    { name: "자본총계" },
    { id: "ifrs-full_Equity" },
    { name: "지배기업의 소유주지분" },
  ],
  diluted_eps: [
    { name: "희석주당이익", id: "ifrs-full_DilutedEarningsLossPerShare" },
    { name: "희석주당이익(손실)", id: "ifrs-full_DilutedEarningsLossPerShare" },
    { name: "보통주희석주당이익", id: "ifrs-full_DilutedEarningsLossPerShare" },
    { name: "희석주당순이익" },
    { name: "희석주당이익" },
    { name: "희석주당이익(손실)" },
    { name: "보통주희석주당이익" },
    { id: "ifrs-full_DilutedEarningsLossPerShare" },
  ],
  diluted_eps_ttm: [],
  shares_outstanding: [],
  weighted_average_shares: [],
};

/** Flow metrics use the income statement; the rest are balance-sheet lines. */
export const KR_FLOW_METRICS: ReadonlySet<MetricName> = new Set([
  "revenue",
  "net_income",
  "diluted_eps",
]);
