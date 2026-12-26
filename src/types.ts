/** Shared metric schema for every market adapter. */

export type Market =
  | "US"
  | "UK"
  | "NO"
  | "EU"
  | "CA"
  | "BR"
  | "JP"
  | "NL"
  | "IN"
  | "KR";

export const METRICS = [
  "revenue",
  "net_income",
  "assets",
  "equity",
  "diluted_eps",
  "diluted_eps_ttm",
  "shares_outstanding",
  "weighted_average_shares",
] as const;
export type MetricName = (typeof METRICS)[number];

/**
 * One reported figure in the unified schema.
 *
 * - `company_id` is the market's stable company key: `CIK0000320193` for the
 *   US, the Companies House company number for the UK (for example `00445790`),
 *   the ISO 3166-1 country prefix for Korea's DART `corp_code` (8 digits).
 * - `ticker_or_number` is the ticker when known (`AAPL`, `TSCO`), else the
 *   company number.
 * - `period_start` is null for instant (balance sheet) figures.
 * - `unit` and `currency` are ISO codes such as `USD` and `GBP`.
 *   For per-share metrics, `unit` is the currency plus `/shares` (for example
 *   `USD/shares`) and `currency` is the reporting currency. For share counts,
 *   `unit` is `shares` and `currency` is the reporting currency.
 * - `source` names the register: `SEC XBRL companyfacts` or
 *   `Companies House iXBRL accounts`.
 * - `filed_date` is the filing date and `accession` is the filing identifier
 *   (SEC accession number or Companies House transaction id).
 */
export interface Fundamental {
  company_id: string;
  market: Market;
  name: string;
  ticker_or_number: string;
  metric: MetricName;
  period_start: string | null;
  period_end: string;
  fiscal_year: number;
  value: number;
  unit: string;
  currency: string;
  source: string;
  filed_date: string | null;
  accession: string | null;
}

export interface FundamentalsOptions {
  /** Next.js fetch cache window in seconds. Omit to use the fetch default. */
  revalidate?: number;
  /** Custom fetch implementation, for tests. */
  fetch?: typeof fetch;
  /**
   * Archive year for CVM DFP (`BR`). Defaults to the current year, then the
   * previous year when the current archive is not published yet.
   */
  fiscalYear?: number;
  /**
   * First filing date to scan in the EDINET document list (`JP`), ISO
   * `YYYY-MM-DD`. When omitted, the adapter derives a window from the
   * company's fiscal year end.
   */
  filingDateFrom?: string;
  /** Last filing date to scan for EDINET (`JP`), ISO `YYYY-MM-DD`. */
  filingDateTo?: string;
}

export class MissingEnvError extends Error {
  readonly code = "MISSING_ENV";
  readonly envName: string;
  constructor(envName: string, hint: string) {
    super(
      `Missing environment variable ${envName}. ${hint}`,
    );
    this.name = "MissingEnvError";
    this.envName = envName;
  }
}

export class UnknownCompanyError extends Error {
  readonly code = "UNKNOWN_COMPANY";
  constructor(market: string, id: string) {
    super(`No ${market} company mapping found for "${id}".`);
    this.name = "UnknownCompanyError";
  }
}

export class UpstreamError extends Error {
  readonly code = "UPSTREAM_ERROR";
  readonly status: number | null;
  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "UpstreamError";
    this.status = status;
  }
}

/** Apply the optional Next.js cache hint to a fetch init object. */
export function cacheInit(
  options: FundamentalsOptions | undefined,
): Record<string, unknown> {
  if (options?.revalidate !== undefined) {
    return { next: { revalidate: options.revalidate } };
  }
  return {};
}

export function pickFetch(
  options: FundamentalsOptions | undefined,
): typeof fetch {
  return options?.fetch ?? fetch;
}

/** Markets that have a prices and dividends adapter. */
export const PRICE_MARKETS = ["TW"] as const;
export type PriceMarket = (typeof PRICE_MARKETS)[number];

/** One end-of-day quote. `volume` is in shares, `turnover` in `currency`. */
export interface PriceQuote {
  market: PriceMarket;
  ticker_or_number: string;
  name: string;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  turnover: number;
  currency: string;
  source: string;
}

/** One cash or stock dividend distribution for a fiscal period. */
export interface Dividend {
  market: PriceMarket;
  ticker_or_number: string;
  name: string;
  fiscal_year: number;
  /** Period label as filed, for example "年度" (annual) or "第3季" (Q3). */
  period_label: string;
  period_start: string | null;
  period_end: string | null;
  /** Cash dividend per share in `currency`. */
  cash_dividend_per_share: number;
  /** Stock dividend in shares per share (0 when none). */
  stock_dividend_per_share: number;
  cash_dividend_total: number | null;
  currency: string;
  source: string;
}

/** One daily reference exchange rate: 1 unit of `base` = `rate` units of `quote`. */
export interface FxRate {
  base: string;
  quote: string;
  date: string;
  rate: number;
  source: string;
}
