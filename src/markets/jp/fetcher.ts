import { parseDelimited, rowsToObjects } from "../../csv.js";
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
  type MetricName,
} from "../../types.js";
import { readZipEntries } from "../../zip.js";
import { JP_COMPANIES } from "./companies.js";
import { JP_FLOW_METRICS, JP_METRIC_TAGS } from "./metricMap.js";

export const JP_EDINET_BASE = "https://api.edinet-fsa.go.jp/api/v2";
export const JP_SOURCE = "EDINET API v2 XBRL-to-CSV (Japan FSA)";
const API_KEY_ENV = "EDINET_API_KEY";
/**
 * EDINET publishes no numeric limit; it returns 429 for excessive requests.
 * Stay at about 3 requests per second and retry nothing silently.
 */
const jpLimiter = new RateLimiter(350);

export interface JpDocumentMeta {
  docID?: string;
  edinetCode?: string | null;
  secCode?: string | null;
  filerName?: string | null;
  docTypeCode?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  docDescription?: string | null;
  submitDateTime?: string | null;
  xbrlFlag?: string | null;
  csvFlag?: string | null;
  withdrawalStatus?: string | null;
  [key: string]: unknown;
}

export interface JpDocumentList {
  metadata?: Record<string, unknown>;
  results?: JpDocumentMeta[];
}

export interface JpFact {
  elementId: string;
  label: string;
  contextId: string;
  relativeYear: string;
  consolidation: string;
  periodType: string;
  unitId: string;
  unit: string;
  value: string;
}

function requireApiKey(): string {
  const value = process.env[API_KEY_ENV]?.trim();
  if (!value) {
    throw new MissingEnvError(
      API_KEY_ENV,
      "Get a free EDINET API key from the FSA EDINET site (https://disclosure2dl.edinet-fsa.go.jp/) and set it as an env var. The key is sent as the Subscription-Key query parameter.",
    );
  }
  return value;
}

function normalizeSecCode(value: string): string {
  const digits = value.replace(/\D/g, "");
  // TSE tickers are 4 characters; EDINET secCode appends a 0 (7203 -> 72030).
  if (digits.length === 4) return `${digits}0`;
  return digits;
}

/**
 * Resolve a ticker, securities code or EDINET code.
 * A ticker is looked up in the starter map. A 5-digit securities code or an
 * `E#####` EDINET code can be passed directly; the name is then unknown.
 */
export function resolveJpCompany(id: string): {
  edinetCode: string | null;
  secCode: string | null;
  ticker: string | null;
  fallbackName: string | null;
  fiscalYearEnd: string | null;
} {
  const raw = id.trim();
  if (/^E\d{5}$/i.test(raw)) {
    const code = raw.toUpperCase();
    const hit = Object.entries(JP_COMPANIES).find(
      ([, value]) => value.edinetCode === code,
    );
    return {
      edinetCode: code,
      secCode: hit ? hit[1].secCode : null,
      ticker: hit ? hit[0] : null,
      fallbackName: hit ? hit[1].name : null,
      fiscalYearEnd: hit ? hit[1].fiscalYearEnd : null,
    };
  }
  if (/^\d{4,5}$/.test(raw)) {
    const sec = normalizeSecCode(raw);
    const hit = Object.entries(JP_COMPANIES).find(
      ([, value]) => value.secCode === sec,
    );
    return {
      edinetCode: hit ? hit[1].edinetCode : null,
      secCode: sec,
      ticker: hit ? hit[0] : null,
      fallbackName: hit ? hit[1].name : null,
      fiscalYearEnd: hit ? hit[1].fiscalYearEnd : null,
    };
  }
  const hit = JP_COMPANIES[raw.toUpperCase()];
  if (!hit) throw new UnknownCompanyError("JP", id);
  return {
    edinetCode: hit.edinetCode,
    secCode: hit.secCode,
    ticker: raw.toUpperCase(),
    fallbackName: hit.name,
    fiscalYearEnd: hit.fiscalYearEnd,
  };
}

/**
 * Parse EDINET XBRL-to-CSV (type=5) text. The file is UTF-16LE and
 * tab-delimited with a Japanese header row.
 */
export function parseJpCsv(text: string): JpFact[] {
  const rows = parseDelimited(text, "\t");
  const objects = rowsToObjects(rows);
  const facts: JpFact[] = [];
  for (const row of objects) {
    const elementId = row["要素ID"];
    if (!elementId) continue;
    facts.push({
      elementId,
      label: row["項目名"] ?? "",
      contextId: row["コンテキストID"] ?? "",
      relativeYear: row["相対年度"] ?? "",
      consolidation: row["連結・個別"] ?? "",
      periodType: row["期間・時点"] ?? "",
      unitId: row["ユニットID"] ?? "",
      unit: row["単位"] ?? "",
      value: row["値"] ?? "",
    });
  }
  return facts;
}

function jpNumber(raw: string): number | null {
  const text = raw.trim().replace(/,/g, "");
  if (text === "-") return 0;
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function jpCurrency(unitId: string, unit: string): string | null {
  const id = unitId.trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(id)) return id;
  if (unit.includes("円") || id.includes("JPY")) return "JPY";
  if (unit.includes("米ドル") || id.includes("USD")) return "USD";
  if (unit.includes("ユーロ") || id.includes("EUR")) return "EUR";
  return null;
}

function jpIsShareUnit(fact: JpFact): boolean {
  const id = fact.unitId.trim().toLowerCase();
  return id.includes("share") || fact.unit.includes("株");
}

function jpReportingCurrency(facts: JpFact[]): string {
  for (const fact of facts) {
    if (jpIsShareUnit(fact)) continue;
    const currency = jpCurrency(fact.unitId, fact.unit);
    if (currency) return currency;
  }
  return "JPY";
}

/** True for a current-year consolidated/individual context that is not a segment. */
function isCurrentPeriodFact(fact: JpFact): boolean {
  if (fact.relativeYear && fact.relativeYear !== "当期") return false;
  const context = fact.contextId;
  if (!context) return false;
  if (context.includes("Prior") || context.includes("Next")) return false;
  if (!context.includes("CurrentYear")) return false;
  const member = context.replace(/^CurrentYear(Duration|Instant)/, "");
  if (member && member !== "_NonConsolidatedMember") return false;
  return fact.consolidation === "連結" || fact.consolidation === "個別";
}

/**
 * Turn EDINET CSV facts into one annual row per metric for the filing period.
 * Pure function so tests can cover selection and mapping offline.
 *
 * Rules:
 * - Uses the current year (`当期`) only, never prior-year columns in the same
 *   report. Segment contexts are dropped.
 * - Consolidated facts (`連結`) win over individual facts (`個別`).
 * - Revenue and net income come from duration contexts; assets and equity
 *   come from instant contexts. A fact with the wrong period type is skipped.
 * - Values are in yen (JPY) unless the unit column names another currency.
 */
export function extractJpFundamentals(
  facts: JpFact[],
  meta: {
    edinetCode: string;
    tickerOrNumber: string;
    fallbackName?: string | null;
    periodStart: string | null;
    periodEnd: string;
    filedDate: string | null;
    docID: string | null;
  },
): Fundamental[] {
  const rows: Fundamental[] = [];
  const current = facts.filter(isCurrentPeriodFact);
  const reportingCurrency = jpReportingCurrency(current);

  for (const metric of METRICS) {
    const tags = JP_METRIC_TAGS[metric];
    if (tags.length === 0) continue;
    const isShareMetric =
      metric === "shares_outstanding" || metric === "weighted_average_shares";
    const isPerShare = metric === "diluted_eps";
    let picked: { fact: JpFact; value: number; tagIndex: number } | null = null;

    for (const fact of current) {
      const tagIndex = tags.indexOf(fact.elementId);
      if (tagIndex < 0) continue;
      if (JP_FLOW_METRICS.has(metric)) {
        if (fact.periodType === "時点") continue;
        if (fact.periodType && fact.periodType !== "期間") continue;
      } else {
        if (fact.periodType === "期間") continue;
        if (fact.periodType && fact.periodType !== "時点") continue;
      }
      if (isShareMetric) {
        if (!jpIsShareUnit(fact)) continue;
      } else {
        const currency = jpCurrency(fact.unitId, fact.unit);
        if (!currency) continue;
      }
      const value =
        (isShareMetric || isPerShare) && fact.value.trim() === "-"
          ? null
          : jpNumber(fact.value);
      if (value === null) continue;
      if (isShareMetric && value <= 0) continue;
      const next = { fact, value, tagIndex };
      if (!picked) {
        picked = next;
        continue;
      }
      if (tagIndex < picked.tagIndex) {
        picked = next;
      } else if (tagIndex === picked.tagIndex) {
        const nextCon = next.fact.consolidation === "連結";
        const curCon = picked.fact.consolidation === "連結";
        if (nextCon && !curCon) picked = next;
      }
    }

    if (!picked) continue;
    const end = meta.periodEnd;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) continue;
    const currency = isShareMetric
      ? reportingCurrency
      : (jpCurrency(picked.fact.unitId, picked.fact.unit) ??
        reportingCurrency);
    const unit = isShareMetric
      ? "shares"
      : isPerShare
        ? `${currency}/shares`
        : currency;
    const start =
      JP_FLOW_METRICS.has(metric) && meta.periodStart
        ? meta.periodStart
        : null;
    rows.push({
      company_id: meta.edinetCode,
      market: "JP",
      name: meta.fallbackName || meta.tickerOrNumber,
      ticker_or_number: meta.tickerOrNumber,
      metric: metric satisfies MetricName,
      period_start: start,
      period_end: end,
      fiscal_year: Number.parseInt(end.slice(0, 4), 10),
      value: picked.value,
      unit,
      currency,
      source: JP_SOURCE,
      filed_date: meta.filedDate,
      accession: meta.docID,
    });
  }

  return rows;
}

/** Pick the latest annual securities report (docTypeCode 120/130) for a company. */
export function findLatestAnnualReport(
  results: JpDocumentMeta[],
  code: { edinetCode: string | null; secCode: string | null },
): JpDocumentMeta | null {
  const wantedEdinet = code.edinetCode?.toUpperCase() ?? null;
  const wantedSec = code.secCode ? normalizeSecCode(code.secCode) : null;
  const matches = results.filter((item) => {
    if (!item || !item.docID) return false;
    const type = String(item.docTypeCode ?? "");
    if (type !== "120" && type !== "130") return false;
    if (item.withdrawalStatus && item.withdrawalStatus !== "0") return false;
    if (String(item.csvFlag ?? "") !== "1") return false;
    const edinet = (item.edinetCode ?? "").toUpperCase();
    const sec = normalizeSecCode(item.secCode ?? "");
    const byEdinet = wantedEdinet ? edinet === wantedEdinet : false;
    const bySec = wantedSec ? sec === wantedSec : false;
    return byEdinet || bySec;
  });
  if (matches.length === 0) return null;
  matches.sort((a, b) => {
    const byPeriod = String(b.periodEnd ?? "").localeCompare(
      String(a.periodEnd ?? ""),
    );
    if (byPeriod !== 0) return byPeriod;
    return String(b.submitDateTime ?? "").localeCompare(
      String(a.submitDateTime ?? ""),
    );
  });
  return matches[0];
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

/**
 * Work out the filing-date window to scan in the EDINET document list.
 * Without an explicit window, choose the latest fiscal year end that is at
 * least 80 days in the past and scan from 55 to 100 days after it
 * (for example 2026-05-25 to 2026-07-09 for a March 31 year end).
 */
export function jpLookupWindow(
  fiscalYearEnd: string | null,
  options: FundamentalsOptions | undefined,
  today = new Date(),
): { from: string; to: string; fiscalYearEnd: string | null } {
  if (options?.filingDateFrom && options?.filingDateTo) {
    return {
      from: options.filingDateFrom,
      to: options.filingDateTo,
      fiscalYearEnd,
    };
  }
  if (!fiscalYearEnd || !/^\d{2}-\d{2}$/.test(fiscalYearEnd)) {
    const to = toIsoDate(today);
    return {
      from: addDays(to, -14),
      to,
      fiscalYearEnd: null,
    };
  }
  const todayIso = toIsoDate(today);
  const cutoff = addDays(todayIso, -80);
  let year = Number.parseInt(cutoff.slice(0, 4), 10);
  const candidate = `${year}-${fiscalYearEnd}`;
  if (candidate > cutoff) year -= 1;
  const endDate = `${year}-${fiscalYearEnd}`;
  const from = options?.filingDateFrom ?? addDays(endDate, 55);
  let to = options?.filingDateTo ?? addDays(endDate, 100);
  if (to > todayIso) to = todayIso;
  return { from, to, fiscalYearEnd: endDate };
}

function listDates(from: string, to: string): string[] {
  const dates: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    return dates;
  }
  let current = from;
  let guard = 0;
  while (current <= to && guard < 400) {
    dates.push(current);
    current = addDays(current, 1);
    guard += 1;
  }
  return dates;
}

const listCache = new WeakMap<
  typeof fetch,
  Map<string, JpDocumentMeta[]>
>();

function getListCache(fetcher: typeof fetch): Map<string, JpDocumentMeta[]> {
  let cache = listCache.get(fetcher);
  if (!cache) {
    cache = new Map();
    listCache.set(fetcher, cache);
  }
  return cache;
}

async function edinetList(
  date: string,
  apiKey: string,
  options: FundamentalsOptions | undefined,
): Promise<JpDocumentMeta[]> {
  const fetcher = pickFetch(options);
  const cache = getListCache(fetcher);
  const cacheKey = `${date}|${apiKey}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  const url = `${JP_EDINET_BASE}/documents.json?date=${encodeURIComponent(
    date,
  )}&type=2&Subscription-Key=${encodeURIComponent(apiKey)}`;
  const init: RequestInit & Record<string, unknown> = {
    headers: { Accept: "application/json" },
    ...cacheInit(options),
  };
  const response = await jpLimiter.run(() => fetcher(url, init));
  if (!response.ok) {
    if (response.status === 429) {
      throw new UpstreamError(
        "EDINET rate limit reached (429 Too Many Requests). Try again later.",
        429,
      );
    }
    throw new UpstreamError(
      `EDINET document list request failed with ${response.status} for ${date}`,
      response.status,
    );
  }
  const data = (await response.json()) as JpDocumentList & {
    StatusCode?: number;
    message?: string;
  };
  // EDINET returns HTTP 200 with a JSON error body for a bad subscription key
  // ({"StatusCode": 401, "message": "Access denied due to invalid subscription key..."}).
  if (typeof data?.StatusCode === "number" && data.StatusCode !== 200) {
    throw new UpstreamError(
      `EDINET rejected the document list request (status ${data.StatusCode}): ${data.message ?? "no message"}. Check EDINET_API_KEY.`,
      data.StatusCode,
    );
  }
  const results = Array.isArray(data?.results) ? data.results : [];
  cache.set(cacheKey, results);
  return results;
}

async function edinetCsvText(
  docID: string,
  apiKey: string,
  options: FundamentalsOptions | undefined,
): Promise<string> {
  const fetcher = pickFetch(options);
  const url = `${JP_EDINET_BASE}/documents/${encodeURIComponent(
    docID,
  )}?type=5&Subscription-Key=${encodeURIComponent(apiKey)}`;
  const init: RequestInit & Record<string, unknown> = {
    headers: { Accept: "application/zip, application/octet-stream" },
    ...cacheInit(options),
  };
  const response = await jpLimiter.run(() => fetcher(url, init));
  if (!response.ok) {
    throw new UpstreamError(
      `EDINET document request failed with ${response.status} for ${docID}`,
      response.status,
    );
  }
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    // EDINET returns HTTP 200 with a JSON error body when a document fails.
    let message = "";
    try {
      message = await response.text();
    } catch {
      message = "";
    }
    throw new UpstreamError(
      `EDINET returned an error payload for ${docID}: ${message.slice(0, 200)}`,
      response.status,
    );
  }
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new UpstreamError(
      `EDINET document ${docID} did not return a ZIP archive`,
      response.status,
    );
  }
  const entries = readZipEntries(buffer);
  const names = [...entries.keys()].filter((name) =>
    /\.csv$/i.test(name),
  );
  const mainName =
    names.find((name) => /jpcrp030000-asr/i.test(name)) ??
    names.find((name) => /jpcrp/i.test(name)) ??
    names[0];
  if (!mainName) {
    throw new UpstreamError(`EDINET archive for ${docID} has no CSV file`);
  }
  const content = entries.get(mainName) as Uint8Array;
  return new TextDecoder("utf-16le").decode(content);
}

/**
 * Fetch annual fundamentals for a Japanese listed company from EDINET.
 * Requires the free `EDINET_API_KEY` environment variable.
 *
 * EDINET's document list API is keyed by date only, so the adapter scans the
 * expected filing window for the company's fiscal year end (or the explicit
 * `filingDateFrom` / `filingDateTo` options), finds the latest annual
 * securities report, then downloads its XBRL-to-CSV ZIP (type=5).
 */
export async function fetchJpFundamentals(
  id: string,
  options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  const apiKey = requireApiKey();
  const resolved = resolveJpCompany(id);
  if (!resolved.edinetCode && !resolved.secCode) {
    throw new UnknownCompanyError("JP", id);
  }
  const window = jpLookupWindow(resolved.fiscalYearEnd, options);
  const dates = listDates(window.from, window.to);
  if (dates.length === 0) {
    throw new UpstreamError(
      `Invalid EDINET lookup window ${window.from}..${window.to}`,
    );
  }

  const matches: JpDocumentMeta[] = [];
  for (const date of dates) {
    const results = await edinetList(date, apiKey, options);
    const hit = findLatestAnnualReport(results, {
      edinetCode: resolved.edinetCode,
      secCode: resolved.secCode,
    });
    if (hit) matches.push(hit);
  }
  if (matches.length === 0) {
    throw new UnknownCompanyError("JP", id);
  }
  const report = findLatestAnnualReport(matches, {
    edinetCode: resolved.edinetCode,
    secCode: resolved.secCode,
  }) as JpDocumentMeta;
  const docID = String(report.docID);
  const text = await edinetCsvText(docID, apiKey, options);
  const facts = parseJpCsv(text);
  const edinetCode = String(report.edinetCode ?? resolved.edinetCode ?? "");
  const tickerOrNumber = resolved.ticker ?? resolved.secCode ?? edinetCode;
  const periodEnd = (report.periodEnd ?? "").slice(0, 10);
  const periodStart = report.periodStart
    ? report.periodStart.slice(0, 10)
    : null;
  const filedDate = report.submitDateTime
    ? report.submitDateTime.slice(0, 10)
    : null;

  return extractJpFundamentals(facts, {
    edinetCode,
    tickerOrNumber,
    fallbackName: resolved.fallbackName ?? report.filerName ?? null,
    periodStart,
    periodEnd,
    filedDate,
    docID,
  });
}
