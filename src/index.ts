import { fetchUkFundamentals } from "./markets/uk/fetcher.js";
import { UK_METRIC_TAGS } from "./markets/uk/metricMap.js";
import { fetchUsFundamentals } from "./markets/us/fetcher.js";
import { US_METRIC_TAGS } from "./markets/us/metricMap.js";
import type {
  Fundamental,
  FundamentalsOptions,
  Market,
  MetricName,
} from "./types.js";

export * from "./types.js";
export { UK_COMPANIES } from "./markets/uk/companies.js";
export { UK_METRIC_TAGS } from "./markets/uk/metricMap.js";
export { US_METRIC_TAGS } from "./markets/us/metricMap.js";
export {
  extractUkFundamentals,
  resolveUkCompany,
  type UkDocument,
  type UkFact,
} from "./markets/uk/fetcher.js";
export { parseIxbrl, isAnnualContext } from "./markets/uk/ixbrl.js";
export {
  extractUsFundamentals,
  resolveCik,
  type CompanyFacts,
} from "./markets/us/fetcher.js";

/**
 * A market adapter is a folder with a fetcher and a metric map.
 * Register it here to make it available through getFundamentals.
 */
export interface MarketAdapter {
  fetch: (id: string, options?: FundamentalsOptions) => Promise<Fundamental[]>;
  metricTags: Record<MetricName, readonly string[]>;
}

export const MARKETS: Record<Market, MarketAdapter> = {
  US: { fetch: fetchUsFundamentals, metricTags: US_METRIC_TAGS },
  UK: { fetch: fetchUkFundamentals, metricTags: UK_METRIC_TAGS },
};

/** True when the market has an adapter. */
export function isSupportedMarket(market: string): market is Market {
  return market.trim().toUpperCase() in MARKETS;
}

/**
 * Return the unified annual fundamentals for a company.
 *
 * @param market "US" or "UK"
 * @param id US ticker or CIK (for example "AAPL" or "0000320193");
 *           UK ticker (for example "TSCO") or Companies House number
 *           (for example "00445790").
 */
export async function getFundamentals(
  market: string,
  id: string,
  options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  const key = market.trim().toUpperCase();
  if (!isSupportedMarket(key)) {
    throw new Error(`Unsupported market "${market}". Use one of: ${Object.keys(MARKETS).join(", ")}.`);
  }
  if (!id || !id.trim()) {
    throw new Error("Company id is required.");
  }
  return MARKETS[key].fetch(id.trim(), options);
}
