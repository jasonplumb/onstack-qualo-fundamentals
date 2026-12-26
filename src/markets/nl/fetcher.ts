import { RateLimiter } from "../../rateLimit.js";
import {
  METRICS,
  UnknownCompanyError,
  UpstreamError,
  cacheInit,
  pickFetch,
  type Fundamental,
  type FundamentalsOptions,
  type MetricName,
} from "../../types.js";
import { NL_COMPANIES } from "./companies.js";

export const NL_KVK_BASE =
  "https://opendata.kvk.nl/api/v1/hvds/jaarrekeningen/kvknummer";
export const NL_SOURCE = "KVK open data jaarrekeningen (CC BY 4.0)";
const MAX_YEARS = 10;
/**
 * KVK limit: 1 request per minute per IP, and 150 requests per 5 minutes
 * shared across all users. The limiter stays at one request per minute.
 */
const nlLimiter = new RateLimiter(61_000);

export interface KvkField {
  key?: string;
  value?: string;
  opendataFields?: KvkField[];
}

export interface KvkStatement {
  opendataFields?: KvkField[];
}

/**
 * Field names in the KVK open financial-statements dataset.
 * KVK maps filed XBRL accounts into nested key/value fields. Revenue is not
 * present for every filing (notably non-consolidated filings), so it can be
 * absent. `EquityAndLiabilities` equals total assets when `Assets` has no
 * own value but only child lines.
 */
export const NL_METRIC_FIELDS: Record<MetricName, readonly string[]> = {
  revenue: ["NetTurnover", "Turnover", "NetRevenue", "SumOfRevenue"],
  net_income: ["ResultAfterTax"],
  assets: ["Assets", "EquityAndLiabilities"],
  equity: ["Equity"],
  // The KVK open dataset has no EPS or share-count fields.
  diluted_eps: [],
  diluted_eps_ttm: [],
  shares_outstanding: [],
  weighted_average_shares: [],
};

export function resolveNlCompany(id: string): {
  kvk: string;
  ticker: string | null;
  fallbackName: string | null;
} {
  const raw = id.trim();
  if (/^\d{8}$/.test(raw)) {
    return { kvk: raw, ticker: null, fallbackName: null };
  }
  const hit = NL_COMPANIES[raw.toUpperCase()];
  if (!hit) throw new UnknownCompanyError("NL", id);
  return { kvk: hit.kvk, ticker: raw.toUpperCase(), fallbackName: hit.name };
}

function flattenFields(
  fields: KvkField[] | undefined,
  out: Map<string, string> = new Map(),
): Map<string, string> {
  for (const field of fields ?? []) {
    if (!field || typeof field.key !== "string") continue;
    if (typeof field.value === "string" && !out.has(field.key)) {
      out.set(field.key, field.value);
    }
    if (Array.isArray(field.opendataFields)) {
      flattenFields(field.opendataFields, out);
    }
  }
  return out;
}

function fieldOf(
  statement: KvkStatement | undefined,
  key: string,
): KvkField | undefined {
  return statement?.opendataFields?.find((field) => field?.key === key);
}

/**
 * Turn a KVK jaarrekeningen response into rows for the four metrics.
 * Pure function so tests can cover selection and mapping offline.
 *
 * Rules:
 * - Each item in the response is one financial year.
 * - Consolidated statements (`ConsolidatedBalanceSheet`,
 *   `ConsolidatedIncomeStatement`) win over standalone statements for the
 *   same year.
 * - Values are read as filed, in EUR.
 */
export function extractNlFundamentals(
  items: KvkStatement[],
  meta: { kvk: string; tickerOrNumber: string; fallbackName?: string | null },
): Fundamental[] {
  const rows: Fundamental[] = [];
  const byYear = new Map<
    number,
    {
      year: number;
      adoptionDate: string | null;
      consolidated: boolean;
      values: Map<string, Map<string, string>>;
    }
  >();

  for (const item of items) {
    if (!item || !Array.isArray(item.opendataFields)) continue;
    const yearText = fieldOf(item, "FinancialYear")?.value?.trim() ?? "";
    const year = Number.parseInt(yearText, 10);
    if (!Number.isFinite(year) || year < 1900) continue;
    const adoption =
      fieldOf(item, "DocumentAdoptionDate")?.value?.trim() ?? null;
    const consolidatedBalance = fieldOf(item, "ConsolidatedBalanceSheet");
    const consolidatedIncome = fieldOf(item, "ConsolidatedIncomeStatement");
    const balance = fieldOf(item, "BalanceSheet");
    const income = fieldOf(item, "IncomeStatement");
    const consolidated = Boolean(consolidatedBalance || consolidatedIncome);
    const values = new Map<string, Map<string, string>>();
    values.set(
      "balance",
      flattenFields(consolidatedBalance?.opendataFields ?? balance?.opendataFields),
    );
    values.set(
      "income",
      flattenFields(consolidatedIncome?.opendataFields ?? income?.opendataFields),
    );
    const current = byYear.get(year);
    if (!current || (consolidated && !current.consolidated)) {
      byYear.set(year, {
        year,
        adoptionDate: adoption,
        consolidated,
        values,
      });
    }
  }

  const ordered = [...byYear.values()].sort((a, b) => a.year - b.year);
  for (const metric of METRICS) {
    const keys = NL_METRIC_FIELDS[metric];
    const section = metric === "revenue" || metric === "net_income" ? "income" : "balance";
    for (const entry of ordered.slice(-MAX_YEARS)) {
      const map = entry.values.get(section);
      if (!map) continue;
      let value: number | null = null;
      for (const key of keys) {
        const raw = map.get(key);
        if (raw === undefined) continue;
        const text = raw.trim().replace(/,/g, "");
        const parsed = Number(text);
        if (Number.isFinite(parsed)) {
          value = parsed;
          break;
        }
      }
      if (value === null) continue;
      const end = `${entry.year}-12-31`;
      rows.push({
        company_id: meta.kvk,
        market: "NL",
        name: meta.fallbackName || meta.tickerOrNumber,
        ticker_or_number: meta.tickerOrNumber,
        metric: metric satisfies MetricName,
        period_start:
          metric === "revenue" || metric === "net_income"
            ? `${entry.year}-01-01`
            : null,
        period_end: end,
        fiscal_year: entry.year,
        value,
        unit: "EUR",
        currency: "EUR",
        source: NL_SOURCE,
        filed_date: entry.adoptionDate && /^\d{4}-\d{2}-\d{2}$/.test(entry.adoptionDate)
          ? entry.adoptionDate
          : null,
        accession: `KVK-${meta.kvk}-${entry.year}`,
      });
    }
  }

  return rows;
}

export async function fetchNlFundamentals(
  id: string,
  options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  const { kvk, ticker, fallbackName } = resolveNlCompany(id);
  const fetcher = pickFetch(options);
  const url = `${NL_KVK_BASE}/${encodeURIComponent(kvk)}`;
  const init: RequestInit & Record<string, unknown> = {
    headers: { Accept: "application/json" },
    ...cacheInit(options),
  };
  const response = await nlLimiter.run(() => fetcher(url, init));
  if (response.status === 404) {
    // KVK has no open annual accounts for this number (coverage is limited
    // to adopted XBRL filings in the open dataset).
    return [];
  }
  if (response.status === 429) {
    throw new UpstreamError(
      "KVK rate limit reached (429). The open dataset allows 1 request per minute per IP and 150 per 5 minutes shared.",
      429,
    );
  }
  if (!response.ok) {
    throw new UpstreamError(
      `KVK request failed with ${response.status} for KVK ${kvk}`,
      response.status,
    );
  }
  const data = (await response.json()) as unknown;
  if (!Array.isArray(data)) {
    throw new UpstreamError("KVK returned an unexpected payload");
  }
  return extractNlFundamentals(data as KvkStatement[], {
    kvk,
    tickerOrNumber: ticker ?? kvk,
    fallbackName,
  });
}
