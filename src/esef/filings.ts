import { RateLimiter } from "../rateLimit.js";
import {
  METRICS,
  UnknownCompanyError,
  UpstreamError,
  cacheInit,
  pickFetch,
  type Fundamental,
  type FundamentalsOptions,
  type MetricName,
} from "../types.js";
import { ESEF_FLOW_METRICS, ESEF_METRIC_TAGS } from "./metricMap.js";

/**
 * ESEF / UKSEF annual reports via the filings.xbrl.org index (XBRL
 * International). The index copies the iXBRL annual report packages filed to
 * the FCA National Storage Mechanism and EU regulators, and gives xBRL-JSON
 * facts per filing.
 *
 * filings.xbrl.org says "there are no restrictions on the ways that the data
 * can be used" (<https://filings.xbrl.org/docs/about>), but it is a secondary,
 * incomplete index, not the regulator. Check the original filing before you
 * rely on a figure.
 */
export const ESEF_BASE = "https://filings.xbrl.org";
export const ESEF_SOURCE = "ESEF XBRL-JSON (FCA/EU filing via filings.xbrl.org)";
const MAX_YEARS = 10;
const esefLimiter = new RateLimiter(300);

export interface EsefFact {
  value?: string | number;
  decimals?: number;
  dimensions?: Record<string, string>;
}

export interface EsefDocument {
  documentInfo?: Record<string, unknown>;
  facts?: Record<string, EsefFact> | EsefFact[];
}

export interface EsefFiling {
  accession: string | null;
  filedDate: string | null;
  document: EsefDocument;
}

interface EsefFilingListItem {
  attributes?: {
    fxo_id?: string;
    json_url?: string;
    period_end?: string;
    date_added?: string;
    country?: string;
  };
}

const SIGNIFICANT_KEYS = new Set(["concept", "entity", "period", "unit", "language"]);

function localName(qname: string): string {
  const index = qname.lastIndexOf(":");
  return index >= 0 ? qname.slice(index + 1) : qname;
}

function parseDate(value: string | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  return match ? match[1] : null;
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Convert an OIM XBRL-JSON period to ISO dates.
 *
 * XBRL-JSON writes instants and period ends as the first moment of the next
 * day (end-exclusive). For example Tesco's balance sheet at 2026-02-28 is
 * `2026-03-01T00:00:00`. Subtract one day so `period_end` is the filed date.
 */
export function parseEsefPeriod(
  period: string | undefined,
): { start: string | null; end: string } | null {
  if (!period) return null;
  const parts = period.split("/");
  if (parts.length === 2) {
    const start = parseDate(parts[0]);
    const endExclusive = parseDate(parts[1]);
    if (!start || !endExclusive) return null;
    return { start, end: addDays(endExclusive, -1) };
  }
  const instantExclusive = parseDate(parts[0]);
  if (!instantExclusive) return null;
  return { start: null, end: addDays(instantExclusive, -1) };
}

function daysBetween(start: string, end: string): number {
  const a = Date.parse(`${start}T00:00:00Z`);
  const b = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return -1;
  return Math.round((b - a) / 86_400_000);
}

function unitParts(unit: string | undefined): string[] {
  if (!unit) return [];
  return unit.split("/").map((part) => {
    const trimmed = part.trim();
    const raw = trimmed.includes(":") ? localName(trimmed) : trimmed;
    return raw.toUpperCase();
  });
}

function unitHasShares(unit: string | undefined): boolean {
  return unitParts(unit).some((part) => part === "SHARES");
}

function unitCurrency(unit: string | undefined): string | null {
  for (const part of unitParts(unit)) {
    if (/^[A-Z]{3}$/.test(part)) return part;
  }
  return null;
}

function findFilingCurrency(document: EsefDocument): string | null {
  for (const fact of factsOf(document)) {
    const dimensions = fact.dimensions ?? {};
    const unit = dimensions.unit;
    if (!unit || unitHasShares(unit)) continue;
    if (Object.keys(dimensions).some((key) => !SIGNIFICANT_KEYS.has(key))) {
      continue;
    }
    const currency = unitCurrency(unit);
    if (currency) return currency;
  }
  return null;
}

function factsOf(document: EsefDocument): EsefFact[] {
  const facts = document.facts;
  if (!facts) return [];
  return Array.isArray(facts) ? facts : Object.values(facts);
}

/**
 * Turn saved or fetched ESEF xBRL-JSON filings into annual rows.
 *
 * Only facts with no extra dimensions are used. ESEF requires the primary
 * statements to be the consolidated IFRS statements, so the undimensioned
 * facts are the group figures. A fact that carries a segment, class of share
 * or other axis is ignored.
 *
 * Pass filings newest first. When a later filing restates a period, the later
 * filing wins; otherwise the higher-priority tag wins.
 */
export function extractEsefFundamentals(
  filings: EsefFiling[],
  meta: {
    companyId: string;
    tickerOrNumber: string;
    name: string;
    market: Fundamental["market"];
    source?: string;
  },
): Fundamental[] {
  const rows: Fundamental[] = [];
  const source = meta.source ?? ESEF_SOURCE;
  const fallbackCurrency = meta.market === "UK" ? "GBP" : "EUR";
  const filingCurrencies = filings.map(
    (filing) => findFilingCurrency(filing.document) ?? fallbackCurrency,
  );

  for (const metric of METRICS) {
    const tags = ESEF_METRIC_TAGS[metric];
    const byPeriod = new Map<
      string,
      {
        tagIndex: number;
        filingIndex: number;
        value: number;
        currency: string;
        unit: string;
        start: string | null;
        end: string;
        accession: string | null;
        filedDate: string | null;
      }
    >();

    filings.forEach((filing, filingIndex) => {
      for (const fact of factsOf(filing.document)) {
        const dimensions = fact.dimensions ?? {};
        const concept = dimensions.concept;
        if (!concept) continue;
        if (Object.keys(dimensions).some((key) => !SIGNIFICANT_KEYS.has(key))) {
          continue;
        }
        const tagIndex = tags.indexOf(localName(concept));
        if (tagIndex < 0) continue;
        const parsedPeriod = parseEsefPeriod(dimensions.period);
        if (!parsedPeriod) continue;
        const rawUnit = dimensions.unit;
        let currency: string | null = null;
        let unit = "";
        if (metric === "diluted_eps") {
          if (!unitHasShares(rawUnit)) continue;
          currency = unitCurrency(rawUnit);
          if (!currency) continue;
          unit = `${currency}/shares`;
        } else if (
          metric === "shares_outstanding" ||
          metric === "weighted_average_shares"
        ) {
          if (!unitHasShares(rawUnit)) continue;
          currency = filingCurrencies[filingIndex];
          unit = "shares";
        } else {
          currency = unitCurrency(rawUnit);
          if (!currency) continue;
          unit = currency;
        }
        if (ESEF_FLOW_METRICS.has(metric)) {
          if (!parsedPeriod.start) continue;
          const days = daysBetween(parsedPeriod.start, parsedPeriod.end);
          if (days < 330 || days > 400) continue;
        } else if (parsedPeriod.start) {
          // Balance sheet metrics need an instant.
          continue;
        }
        const rawValue = fact.value;
        const value =
          typeof rawValue === "number" ? rawValue : Number.parseFloat(String(rawValue));
        if (!Number.isFinite(value)) continue;
        if (
          (metric === "shares_outstanding" ||
            metric === "weighted_average_shares") &&
          value <= 0
        ) {
          continue;
        }

        const noteValue = value;
        const key = `${parsedPeriod.start ?? ""}|${parsedPeriod.end}`;
        const next = {
          tagIndex,
          filingIndex,
          value: noteValue,
          currency,
          unit,
          start: parsedPeriod.start,
          end: parsedPeriod.end,
          accession: filing.accession,
          filedDate: filing.filedDate,
        };
        const current = byPeriod.get(key);
        if (!current) {
          byPeriod.set(key, next);
          continue;
        }
        if (next.filingIndex < current.filingIndex) {
          byPeriod.set(key, next);
        } else if (
          next.filingIndex === current.filingIndex &&
          next.tagIndex < current.tagIndex
        ) {
          byPeriod.set(key, next);
        }
      }
    });

    const picked = [...byPeriod.values()].sort((a, b) =>
      a.end.localeCompare(b.end),
    );
    for (const row of picked.slice(-MAX_YEARS)) {
      rows.push({
        company_id: meta.companyId,
        market: meta.market,
        name: meta.name,
        ticker_or_number: meta.tickerOrNumber,
        metric: metric satisfies MetricName,
        period_start: row.start,
        period_end: row.end,
        fiscal_year: Number.parseInt(row.end.slice(0, 4), 10),
        value: row.value,
        unit: row.unit,
        currency: row.currency,
        source,
        filed_date: row.filedDate,
        accession: row.accession,
      });
    }
  }

  return rows;
}

/** Merge rows: keep the primary rows and fill in missing metric/period pairs. */
export function mergeFundamentals(
  primary: Fundamental[],
  fallback: Fundamental[],
): Fundamental[] {
  const seen = new Set(primary.map((row) => `${row.metric}|${row.period_end}`));
  const merged = [...primary];
  for (const row of fallback) {
    const key = `${row.metric}|${row.period_end}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(row);
  }
  return merged;
}

interface EsefListResponse {
  data?: EsefFilingListItem[];
}

async function esefJson<T>(
  url: string,
  options: FundamentalsOptions | undefined,
): Promise<T> {
  const fetcher = pickFetch(options);
  const init: RequestInit & Record<string, unknown> = {
    headers: { Accept: "application/json" },
    ...cacheInit(options),
  };
  const response = await esefLimiter.run(() => fetcher(url, init));
  if (!response.ok) {
    throw new UpstreamError(
      `filings.xbrl.org request failed with ${response.status} for ${url}`,
      response.status,
    );
  }
  return (await response.json()) as T;
}

/** Fetch the latest ESEF filings for a company LEI from filings.xbrl.org. */
export async function fetchEsefFilings(
  lei: string,
  options?: FundamentalsOptions,
  maxFilings = 2,
): Promise<EsefFiling[]> {
  const listUrl = `${ESEF_BASE}/api/entities/${encodeURIComponent(
    lei,
  )}/filings?page%5Bsize%5D=50`;
  const list = await esefJson<EsefListResponse>(listUrl, options);
  const items = (list.data ?? [])
    .map((item) => item.attributes ?? {})
    .filter((item) => item.json_url)
    .sort((a, b) =>
      (b.date_added ?? b.period_end ?? "").localeCompare(
        a.date_added ?? a.period_end ?? "",
      ),
    );
  if (items.length === 0) throw new UnknownCompanyError("ESEF", lei);

  const filings: EsefFiling[] = [];
  const seenUrls = new Set<string>();
  for (const item of items) {
    if (filings.length >= maxFilings) break;
    const jsonUrl = item.json_url as string;
    const fullUrl = jsonUrl.startsWith("http") ? jsonUrl : `${ESEF_BASE}${jsonUrl}`;
    if (seenUrls.has(fullUrl)) continue;
    seenUrls.add(fullUrl);
    const document = await esefJson<EsefDocument>(fullUrl, options);
    filings.push({
      accession: item.fxo_id ?? null,
      filedDate: parseDate(item.date_added) ?? null,
      document,
    });
  }
  return filings;
}
