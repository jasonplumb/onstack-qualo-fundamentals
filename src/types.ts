/** Shared metric schema for every market adapter. */

export type Market = "US" | "UK";

export const METRICS = ["revenue", "net_income", "assets", "equity"] as const;
export type MetricName = (typeof METRICS)[number];

/**
 * One reported figure in the unified schema.
 *
 * - `company_id` is the market's stable company key: `CIK0000320193` for the
 *   US, the Companies House company number for the UK (for example `00445790`).
 * - `ticker_or_number` is the ticker when known (`AAPL`, `TSCO`), else the
 *   company number.
 * - `period_start` is null for instant (balance sheet) figures.
 * - `unit` and `currency` are ISO codes such as `USD` and `GBP`.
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
  constructor(market: Market, id: string) {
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
