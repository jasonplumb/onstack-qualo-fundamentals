import { RateLimiter } from "../../rateLimit.js";
import {
  METRICS,
  MissingEnvError,
  UnknownCompanyError,
  UpstreamError,
  cacheInit,
  pickFetch,
  type Fundamental,
  type FundamentalsOptions,
  type Market,
  type MetricName,
} from "../../types.js";
import { ESEF_METRIC_TAGS } from "../../esef/metricMap.js";
import { US_FLOW_METRICS, US_METRIC_TAGS } from "./metricMap.js";

const SEC_BASE = "https://data.sec.gov";
const TICKERS_URL = "https://www.sec.gov/files/company_tickers.json";
const SOURCE = "SEC XBRL companyfacts";
/** SEC fair-access limit is 10 requests per second. */
const secLimiter = new RateLimiter(110);
const MAX_YEARS = 10;

export interface SecFact {
  start?: string;
  end?: string;
  val?: number;
  accn?: string;
  fy?: number;
  fp?: string;
  form?: string;
  filed?: string;
  frame?: string;
}

export interface CompanyFacts {
  cik?: number | string;
  entityName?: string;
  facts?: Record<string, Record<string, { units?: Record<string, SecFact[]> }>>;
}

interface TickerRow {
  cik_str: number | string;
  ticker: string;
  title?: string;
}

let tickerMapCache: Map<string, { cik: string; title: string }> | null = null;
let tickerMapUrl = "";
let tickerMapFetch: typeof fetch | null = null;

function requireUserAgent(): string {
  const value = process.env.SEC_USER_AGENT?.trim();
  if (!value) {
    throw new MissingEnvError(
      "SEC_USER_AGENT",
      'Set it to a User-Agent with a contact email, for example "Qualo Fundamentals you@example.com".',
    );
  }
  if (!value.includes("@")) {
    throw new MissingEnvError(
      "SEC_USER_AGENT",
      "It must carry a contact email so the SEC can reach you.",
    );
  }
  return value;
}

function padCik(value: string | number): string {
  const digits = String(value).replace(/\D/g, "");
  return digits.padStart(10, "0");
}

async function loadTickerMap(
  userAgent: string,
  options: FundamentalsOptions | undefined,
): Promise<Map<string, { cik: string; title: string }>> {
  const fetcher = pickFetch(options);
  if (
    tickerMapCache &&
    tickerMapUrl === TICKERS_URL &&
    tickerMapFetch === fetcher
  ) {
    return tickerMapCache;
  }
  const json = await secFetchJson<Record<string, TickerRow>>(
    TICKERS_URL,
    userAgent,
    options,
  );
  const map = new Map<string, { cik: string; title: string }>();
  for (const row of Object.values(json)) {
    if (!row || typeof row.ticker !== "string") continue;
    map.set(row.ticker.trim().toUpperCase(), {
      cik: padCik(row.cik_str),
      title: typeof row.title === "string" ? row.title : "",
    });
  }
  tickerMapCache = map;
  tickerMapUrl = TICKERS_URL;
  tickerMapFetch = fetcher;
  return map;
}

async function secFetchJson<T>(
  url: string,
  userAgent: string,
  options: FundamentalsOptions | undefined,
): Promise<T> {
  const fetcher = pickFetch(options);
  const init: RequestInit & Record<string, unknown> = {
    headers: {
      "User-Agent": userAgent,
      Accept: "application/json",
    },
    ...cacheInit(options),
  };
  const response = await secLimiter.run(() => fetcher(url, init));
  if (!response.ok) {
    throw new UpstreamError(
      `SEC request failed with ${response.status} for ${url}`,
      response.status,
    );
  }
  return (await response.json()) as T;
}

/** Resolve a ticker or CIK to a 10-digit CIK. */
export async function resolveCik(
  id: string,
  options?: FundamentalsOptions,
): Promise<{ cik: string; ticker: string | null; title: string | null }> {
  const userAgent = requireUserAgent();
  const raw = id.trim();
  if (/^(CIK)?\d{1,10}$/i.test(raw)) {
    return {
      cik: padCik(raw.replace(/^CIK/i, "")),
      ticker: null,
      title: null,
    };
  }
  const map = await loadTickerMap(userAgent, options);
  const hit = map.get(raw.toUpperCase());
  if (!hit) throw new UnknownCompanyError("US", id);
  return { cik: hit.cik, ticker: raw.toUpperCase(), title: hit.title || null };
}

function daysBetween(start: string, end: string): number {
  const a = Date.parse(`${start}T00:00:00Z`);
  const b = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return -1;
  return Math.round((b - a) / 86_400_000);
}

function isAnnualFiling(entry: SecFact): boolean {
  const form = (entry.form ?? "").toUpperCase();
  return (
    form.startsWith("10-K") || form === "20-F" || form === "40-F" || form === "20-F/A" || form === "40-F/A"
  );
}

function isAnnualPeriod(metric: MetricName, entry: SecFact): boolean {
  if (typeof entry.val !== "number" || !Number.isFinite(entry.val)) return false;
  if (!entry.end || !/^\d{4}-\d{2}-\d{2}$/.test(entry.end)) return false;
  if (!isAnnualFiling(entry)) return false;
  if (entry.fp && entry.fp !== "FY") return false;
  if (US_FLOW_METRICS.has(metric)) {
    if (!entry.start || !/^\d{4}-\d{2}-\d{2}$/.test(entry.start)) return false;
    const days = daysBetween(entry.start, entry.end);
    return days >= 330 && days <= 400;
  }
  return true;
}

function pickCurrency(units: Record<string, SecFact[]>): string | null {
  const keys = Object.keys(units);
  if (keys.includes("USD")) return "USD";
  return keys.find((key) => /^[A-Z]{3}$/.test(key)) ?? null;
}

interface Candidate {
  tagIndex: number;
  entry: SecFact;
  currency: string;
}

/**
 * Turn SEC companyfacts into annual rows for the four metrics.
 * Pure function so tests can cover tag and filing selection without network.
 */
export function extractUsFundamentals(
  facts: CompanyFacts,
  meta: {
    companyId: string;
    tickerOrNumber: string;
    name?: string | null;
    /** Defaults to US. Canadian 40-F filers use CA. */
    market?: Market;
    /** Optional source label override for another filing regime. */
    source?: string;
  },
): Fundamental[] {
  const rows: Fundamental[] = [];
  const usGaap = facts.facts?.["us-gaap"] ?? {};
  const ifrs = facts.facts?.["ifrs-full"] ?? {};
  const name = facts.entityName?.trim() || meta.name || meta.tickerOrNumber;
  const market = meta.market ?? "US";
  const source = meta.source ?? SOURCE;

  for (const metric of METRICS) {
    const candidates = [
      ...US_METRIC_TAGS[metric].map((tag) => ({
        tag,
        namespace: usGaap,
      })),
      ...ESEF_METRIC_TAGS[metric].map((tag) => ({
        tag,
        namespace: ifrs,
      })),
    ];
    const byPeriod = new Map<string, Candidate>();

    candidates.forEach(({ tag, namespace }, tagIndex) => {
      const concept = namespace[tag];
      if (!concept?.units) return;
      const currency = pickCurrency(concept.units);
      if (!currency) return;
      for (const entry of concept.units[currency] ?? []) {
        if (!isAnnualPeriod(metric, entry) || !entry.end) continue;
        const key = `${entry.start ?? ""}|${entry.end}`;
        const next: Candidate = { tagIndex, entry, currency };
        const current = byPeriod.get(key);
        if (!current) {
          byPeriod.set(key, next);
          continue;
        }
        const nextFiled = next.entry.filed ?? "";
        const currentFiled = current.entry.filed ?? "";
        if (nextFiled > currentFiled) {
          byPeriod.set(key, next);
        } else if (nextFiled === currentFiled && tagIndex < current.tagIndex) {
          byPeriod.set(key, next);
        }
      }
    });

    const picked: { entry: SecFact; currency: string }[] = [];
    for (const candidate of byPeriod.values()) {
      picked.push({ entry: candidate.entry, currency: candidate.currency });
    }
    picked.sort((a, b) => (a.entry.end ?? "").localeCompare(b.entry.end ?? ""));
    const keep = picked.slice(-MAX_YEARS);

    for (const { entry, currency } of keep) {
      const end = entry.end as string;
      rows.push({
        company_id: meta.companyId,
        market,
        name,
        ticker_or_number: meta.tickerOrNumber,
        metric,
        period_start: US_FLOW_METRICS.has(metric)
          ? (entry.start ?? null)
          : null,
        period_end: end,
        fiscal_year: Number.parseInt(end.slice(0, 4), 10),
        value: entry.val as number,
        unit: currency,
        currency,
        source,
        filed_date: entry.filed ?? null,
        accession: entry.accn ?? null,
      });
    }
  }

  return rows;
}

export async function fetchCompanyFactsByCik(
  cik: string,
  options?: FundamentalsOptions,
): Promise<CompanyFacts> {
  const userAgent = requireUserAgent();
  const url = `${SEC_BASE}/api/xbrl/companyfacts/CIK${cik}.json`;
  const facts = await secFetchJson<CompanyFacts>(url, userAgent, options);
  if (!facts || typeof facts !== "object" || !facts.facts) {
    throw new UpstreamError(`SEC returned no companyfacts for CIK${cik}`);
  }
  return facts;
}

export async function fetchUsFundamentals(
  id: string,
  options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  const { cik, ticker, title } = await resolveCik(id, options);
  const facts = await fetchCompanyFactsByCik(cik, options);
  return extractUsFundamentals(facts, {
    companyId: `CIK${cik}`,
    tickerOrNumber: ticker ?? cik,
    name: title,
  });
}
