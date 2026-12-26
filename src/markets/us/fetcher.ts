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

interface UnitChoice {
  currency: string;
  unit: string;
}

function pickMonetaryCurrency(units: Record<string, SecFact[]>): string | null {
  const keys = Object.keys(units);
  if (keys.includes("USD")) return "USD";
  return keys.find((key) => /^[A-Z]{3}$/.test(key)) ?? null;
}

function pickUnit(
  metric: MetricName,
  units: Record<string, SecFact[]>,
): UnitChoice | null {
  const keys = Object.keys(units);
  if (metric === "diluted_eps") {
    const key = keys.find((item) => /^[A-Z]{3}\/shares?$/i.test(item));
    if (key) {
      const currency = key.slice(0, 3).toUpperCase();
      return { currency, unit: `${currency}/shares` };
    }
    const currency = pickMonetaryCurrency(units);
    return currency ? { currency, unit: `${currency}/shares` } : null;
  }
  if (metric === "shares_outstanding" || metric === "weighted_average_shares") {
    const hasShares = keys.some((key) => /^shares?$/i.test(key));
    return hasShares ? { currency: "", unit: "shares" } : null;
  }
  const currency = pickMonetaryCurrency(units);
  return currency ? { currency, unit: currency } : null;
}

function findReportingCurrency(facts: CompanyFacts): string {
  const namespaces = [facts.facts?.["us-gaap"], facts.facts?.["ifrs-full"]];
  const tags = [
    "Assets",
    "Revenues",
    "RevenueFromContractWithCustomerExcludingAssessedTax",
    "NetIncomeLoss",
    "ProfitLoss",
    "StockholdersEquity",
    "Equity",
  ];
  for (const namespace of namespaces) {
    if (!namespace) continue;
    for (const tag of tags) {
      const units = namespace[tag]?.units;
      if (!units) continue;
      const currency = pickMonetaryCurrency(units);
      if (currency) return currency;
    }
  }
  return "USD";
}

interface Candidate {
  tagIndex: number;
  entry: SecFact;
  currency: string;
  unit: string;
}

function addDaysIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

interface EpsFact {
  start: string;
  end: string;
  val: number;
  unit: UnitChoice;
  filed: string;
  accn: string | null;
}

function isPeriodicFiling(entry: SecFact): boolean {
  const form = (entry.form ?? "").toUpperCase();
  return (
    form.startsWith("10-K") ||
    form.startsWith("10-Q") ||
    form === "20-F" ||
    form === "40-F" ||
    form === "20-F/A" ||
    form === "40-F/A"
  );
}

function collectEpsFacts(facts: CompanyFacts): EpsFact[] {
  const usGaap = facts.facts?.["us-gaap"] ?? {};
  const ifrs = facts.facts?.["ifrs-full"] ?? {};
  const candidates = [
    ...US_METRIC_TAGS.diluted_eps.map((tag) => ({ tag, namespace: usGaap })),
    ...ESEF_METRIC_TAGS.diluted_eps.map((tag) => ({ tag, namespace: ifrs })),
  ];
  const byPeriod = new Map<
    string,
    { tagIndex: number; fact: EpsFact }
  >();
  candidates.forEach(({ tag, namespace }, tagIndex) => {
    const concept = namespace[tag];
    if (!concept?.units) return;
    const unit = pickUnit("diluted_eps", concept.units);
    if (!unit) return;
    const unitKey = Object.keys(concept.units).find((key) =>
      /^[A-Z]{3}\/shares?$/i.test(key),
    ) ?? pickMonetaryCurrency(concept.units);
    if (!unitKey) return;
    for (const entry of concept.units[unitKey] ?? []) {
      if (typeof entry.val !== "number" || !Number.isFinite(entry.val)) continue;
      if (!entry.start || !entry.end) continue;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.start)) continue;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.end)) continue;
      if (!isPeriodicFiling(entry)) continue;
      const days = daysBetween(entry.start, entry.end);
      if (days < 60 || days > 400) continue;
      const key = `${entry.start}|${entry.end}`;
      const next = {
        tagIndex,
        fact: {
          start: entry.start,
          end: entry.end,
          val: entry.val,
          unit,
          filed: entry.filed ?? "",
          accn: entry.accn ?? null,
        },
      };
      const current = byPeriod.get(key);
      if (
        !current ||
        next.fact.filed > current.fact.filed ||
        (next.fact.filed === current.fact.filed &&
          next.tagIndex < current.tagIndex)
      ) {
        byPeriod.set(key, next);
      }
    }
  });
  return [...byPeriod.values()]
    .map((item) => item.fact)
    .sort((a, b) => a.end.localeCompare(b.end));
}

function extractUsEpsTtm(
  facts: CompanyFacts,
  meta: {
    companyId: string;
    tickerOrNumber: string;
    name: string;
    market: Market;
    source: string;
  },
): Fundamental[] {
  const epsFacts = collectEpsFacts(facts);
  if (epsFacts.length === 0) return [];
  const latestEnd = epsFacts[epsFacts.length - 1].end;
  const daysOf = (fact: EpsFact) => daysBetween(fact.start, fact.end);
  const annualAtLatest = epsFacts
    .filter(
      (fact) =>
        fact.end === latestEnd && daysOf(fact) >= 330 && daysOf(fact) <= 400,
    )
    .sort((a, b) => b.filed.localeCompare(a.filed))[0];

  const makeRow = (
    fact: EpsFact,
    periodStart: string,
    periodEnd: string,
    value: number,
  ): Fundamental => ({
    company_id: meta.companyId,
    market: meta.market,
    name: meta.name,
    ticker_or_number: meta.tickerOrNumber,
    metric: "diluted_eps_ttm",
    period_start: periodStart,
    period_end: periodEnd,
    fiscal_year: Number.parseInt(periodEnd.slice(0, 4), 10),
    value,
    unit: fact.unit.unit,
    currency: fact.unit.currency,
    source: meta.source,
    filed_date: fact.filed || null,
    accession: fact.accn,
  });

  if (annualAtLatest) {
    return [
      makeRow(
        annualAtLatest,
        annualAtLatest.start,
        latestEnd,
        annualAtLatest.val,
      ),
    ];
  }

  const priorAnnual = epsFacts
    .filter(
      (fact) =>
        daysOf(fact) >= 330 && daysOf(fact) <= 400 && fact.end < latestEnd,
    )
    .sort(
      (a, b) =>
        b.end.localeCompare(a.end) || b.filed.localeCompare(a.filed),
    )[0];
  if (!priorAnnual) return [];
  const currentStart = addDaysIso(priorAnnual.end, 1);
  const currentYtd = epsFacts
    .filter((fact) => fact.end === latestEnd && fact.start === currentStart)
    .sort((a, b) => b.filed.localeCompare(a.filed))[0];
  if (!currentYtd) return [];
  const ytdDays = daysOf(currentYtd);
  const priorYtd = epsFacts
    .filter(
      (fact) =>
        fact.start === priorAnnual.start &&
        fact.end < priorAnnual.end &&
        Math.abs(daysOf(fact) - ytdDays) <= 7,
    )
    .sort((a, b) => b.end.localeCompare(a.end))[0];
  if (!priorYtd) return [];
  const ttm = Math.round(
    (priorAnnual.val - priorYtd.val + currentYtd.val) * 10000,
  ) / 10000;
  return [
    makeRow(
      currentYtd,
      addDaysIso(priorYtd.end, 1),
      latestEnd,
      ttm,
    ),
  ];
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
  const dei = facts.facts?.["dei"] ?? {};
  const name = facts.entityName?.trim() || meta.name || meta.tickerOrNumber;
  const market = meta.market ?? "US";
  const source = meta.source ?? SOURCE;
  const reportingCurrency = findReportingCurrency(facts);
  type Namespace = Record<string, { units?: Record<string, SecFact[]> }>;

  for (const metric of METRICS) {
    const candidates: { tag: string; namespace: Namespace; tagIndex: number }[] = [
      ...US_METRIC_TAGS[metric].map((tag, tagIndex) => ({
        tag,
        namespace: usGaap,
        tagIndex,
      })),
      ...ESEF_METRIC_TAGS[metric].map((tag, index) => ({
        tag,
        namespace: ifrs,
        tagIndex: US_METRIC_TAGS[metric].length + index,
      })),
    ];
    if (
      metric === "shares_outstanding" &&
      dei["EntityCommonStockSharesOutstanding"]
    ) {
      candidates.unshift({
        tag: "EntityCommonStockSharesOutstanding",
        namespace: dei,
        tagIndex: -1,
      });
    }
    const byPeriod = new Map<string, Candidate>();

    candidates.forEach(({ tag, namespace, tagIndex }) => {
      const concept = namespace[tag];
      if (!concept?.units) return;
      const unit = pickUnit(metric, concept.units);
      if (!unit) return;
      const keys = Object.keys(concept.units);
      let unitKey: string | null | undefined;
      if (metric === "diluted_eps") {
        unitKey =
          keys.find((key) => /^[A-Z]{3}\/shares?$/i.test(key)) ??
          pickMonetaryCurrency(concept.units);
      } else if (
        metric === "shares_outstanding" ||
        metric === "weighted_average_shares"
      ) {
        unitKey = keys.find((key) => /^shares?$/i.test(key));
      } else {
        unitKey = pickMonetaryCurrency(concept.units);
      }
      if (!unitKey) return;
      const currency =
        metric === "shares_outstanding" || metric === "weighted_average_shares"
          ? reportingCurrency
          : unit.currency;
      for (const entry of concept.units[unitKey] ?? []) {
        if (!isAnnualPeriod(metric, entry) || !entry.end) continue;
        const key = `${entry.start ?? ""}|${entry.end}`;
        const next: Candidate = { tagIndex, entry, currency, unit: unit.unit };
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

    const picked: Candidate[] = [...byPeriod.values()];
    picked.sort((a, b) => (a.entry.end ?? "").localeCompare(b.entry.end ?? ""));
    const keep = picked.slice(-MAX_YEARS);

    for (const { entry, currency, unit } of keep) {
      if (
        (metric === "shares_outstanding" ||
          metric === "weighted_average_shares") &&
        (entry.val as number) <= 0
      ) {
        continue;
      }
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
        unit,
        currency,
        source,
        filed_date: entry.filed ?? null,
        accession: entry.accn ?? null,
      });
    }
  }

  rows.push(
    ...extractUsEpsTtm(facts, {
      companyId: meta.companyId,
      tickerOrNumber: meta.tickerOrNumber,
      name,
      market,
      source,
    }),
  );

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
