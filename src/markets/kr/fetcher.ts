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
import { KR_COMPANIES } from "./companies.js";
import {
  KR_FLOW_METRICS,
  KR_METRIC_ACCOUNTS,
  type KrAccountRule,
} from "./metricMap.js";

export const KR_DART_BASE = "https://opendart.fss.or.kr/api";
export const KR_SOURCE = "DART Open API financial statements (FSS Korea)";
const API_KEY_ENV = "DART_API_KEY";
/** Annual business report (`사업보고서`). */
const ANNUAL_REPORT_CODE = "11011";
const MAX_YEARS = 5;
/** DART publishes no per-second limit; stay at 5 requests per second. */
const krLimiter = new RateLimiter(200);

export interface KrCorpEntry {
  corpCode: string;
  corpName: string;
  stockCode: string;
}

export interface KrAccountRow {
  rcept_no?: string;
  reprt_code?: string;
  bsns_year?: string;
  corp_code?: string;
  sj_div?: string;
  sj_nm?: string;
  account_id?: string;
  account_nm?: string;
  account_detail?: string;
  thstrm_nm?: string;
  thstrm_amount?: string;
  frmtrm_amount?: string;
  currency?: string;
  [key: string]: unknown;
}

export interface KrStatementResponse {
  status?: string;
  message?: string;
  list?: KrAccountRow[];
}

export interface KrStockTotalRow {
  rcept_no?: string;
  se?: string;
  istc_totqy?: string;
  tesstk_co?: string;
  distb_stock_co?: string;
  stlm_dt?: string;
  [key: string]: unknown;
}

export interface KrStockTotalResponse {
  status?: string;
  message?: string;
  list?: KrStockTotalRow[];
}

function requireApiKey(): string {
  const value = process.env[API_KEY_ENV]?.trim();
  if (!value) {
    throw new MissingEnvError(
      API_KEY_ENV,
      "Get a free OpenDART API key from https://opendart.fss.or.kr/intro/main.do (English portal: https://engopendart.fss.or.kr/intro/main.do) and set it as an env var. The key is sent as the crtfc_key query parameter.",
    );
  }
  return value;
}

/**
 * Resolve a company id for Korea.
 *
 * - A 6-digit KRX stock code uses the starter map when present. Unmapped
 *   6-digit codes are still accepted; the DART corp code is looked up from
 *   the OpenDART corp code list.
 * - An 8-digit DART `corp_code` is used directly.
 * - A starter name (for example `SAMSUNG` or a mapped key) is also accepted.
 */
export function resolveKrCompany(id: string): {
  stockCode: string | null;
  corpCode: string | null;
  ticker: string | null;
  fallbackName: string | null;
  nameKr: string | null;
  exchange: string | null;
} {
  const raw = id.trim();
  if (/^\d{6}$/.test(raw)) {
    const hit = KR_COMPANIES[raw];
    return {
      stockCode: raw,
      corpCode: null,
      ticker: raw,
      fallbackName: hit ? hit.name : null,
      nameKr: hit ? hit.nameKr : null,
      exchange: hit ? hit.exchange : null,
    };
  }
  if (/^\d{8}$/.test(raw)) {
    return {
      stockCode: null,
      corpCode: raw,
      ticker: null,
      fallbackName: null,
      nameKr: null,
      exchange: null,
    };
  }
  const hit = KR_COMPANIES[raw.toUpperCase()];
  if (!hit) throw new UnknownCompanyError("KR", id);
  return {
    stockCode: raw.toUpperCase(),
    corpCode: null,
    ticker: raw.toUpperCase(),
    fallbackName: hit.name,
    nameKr: hit.nameKr,
    exchange: hit.exchange,
  };
}

function decodeXml(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/**
 * Parse the OpenDART `CORPCODE.xml` list. Each `<list>` block has
 * `corp_code`, `corp_name` and `stock_code`. Entries with an empty stock
 * code are non-listed companies and are kept too (they can still be reached
 * by 8-digit corp code, but never by a 6-digit lookup).
 */
export function parseKrCorpCodes(xml: string): KrCorpEntry[] {
  const entries: KrCorpEntry[] = [];
  const blocks = xml.match(/<list>[\s\S]*?<\/list>/g) ?? [];
  for (const block of blocks) {
    const pick = (tag: string): string => {
      const match = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`).exec(block);
      return match ? decodeXml(match[1].trim()) : "";
    };
    const corpCode = pick("corp_code");
    if (!/^\d{8}$/.test(corpCode)) continue;
    entries.push({
      corpCode,
      corpName: pick("corp_name"),
      stockCode: pick("stock_code"),
    });
  }
  return entries;
}

function krNumber(raw: string | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  const text = String(raw).trim().replace(/,/g, "");
  if (!text || text === "-") return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function krCurrency(raw: string | undefined): string {
  const key = (raw ?? "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(key) ? key : "KRW";
}

function filedDateFromRcept(rceptNo: string): string | null {
  if (!/^\d{8}/.test(rceptNo)) return null;
  const year = Number.parseInt(rceptNo.slice(0, 4), 10);
  const month = Number.parseInt(rceptNo.slice(4, 6), 10);
  const day = Number.parseInt(rceptNo.slice(6, 8), 10);
  if (year < 1990 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${rceptNo.slice(0, 4)}-${rceptNo.slice(4, 6)}-${rceptNo.slice(6, 8)}`;
}

function statementRank(row: KrAccountRow, metric: MetricName): number | null {
  const div = (row.sj_div ?? "").trim().toUpperCase();
  const nm = (row.sj_nm ?? "").trim();
  if (KR_FLOW_METRICS.has(metric)) {
    if (div === "IS") return 0;
    if (div === "CIS") return 1;
    if (!div && (nm.includes("손익계산서") || nm.includes("포괄손익"))) return 1;
    return null;
  }
  if (div === "BS") return 0;
  if (!div && nm.includes("재무상태표")) return 0;
  return null;
}

function ruleMatches(rule: KrAccountRule, name: string, id: string): boolean {
  if (rule.name !== undefined && rule.name !== name) return false;
  if (rule.id !== undefined && rule.id !== id) return false;
  return true;
}

/**
 * Turn one DART financial-statement response into annual rows for the four
 * metrics. Pure function so tests can cover selection and mapping offline.
 *
 * Rules:
 * - `assets` and `equity` come from the balance sheet (`sj_div` BS);
 *   `revenue` and `net_income` come from the income statement (IS, then CIS).
 * - The income statement (`sj_div` IS) wins over the statement of
 *   comprehensive income (CIS). Within one statement, account rules apply in
 *   priority order (`KR_METRIC_ACCOUNTS`).
 * - Only the current column (`thstrm_amount`) is used; prior-year columns
 *   in the same response are ignored because each year is fetched on its own.
 * - A missing or `-` amount is skipped; no value is guessed.
 */
export function extractKrFundamentals(
  rows: KrAccountRow[],
  meta: {
    corpCode: string;
    tickerOrNumber: string;
    fallbackName?: string | null;
    businessYear: number;
  },
): Fundamental[] {
  const out: Fundamental[] = [];
  const periodEnd = `${meta.businessYear}-12-31`;

  for (const metric of METRICS) {
    const rules = KR_METRIC_ACCOUNTS[metric];
    if (rules.length === 0) continue;
    let picked:
      | { row: KrAccountRow; value: number; ruleIndex: number; rank: number }
      | null = null;

    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const rank = statementRank(row, metric);
      if (rank === null) continue;
      const value = krNumber(row.thstrm_amount);
      if (value === null) continue;
      const name = (row.account_nm ?? "").trim();
      const id = (row.account_id ?? "").trim();
      const ruleIndex = rules.findIndex((rule) => ruleMatches(rule, name, id));
      if (ruleIndex < 0) continue;
      const next = { row, value, ruleIndex, rank };
      if (
        !picked ||
        next.rank < picked.rank ||
        (next.rank === picked.rank && next.ruleIndex < picked.ruleIndex)
      ) {
        picked = next;
      }
    }

    if (!picked) continue;
    const currency = krCurrency(picked.row.currency);
    const rcept = (picked.row.rcept_no ?? "").trim();
    out.push({
      company_id: meta.corpCode,
      market: "KR",
      name: meta.fallbackName || meta.tickerOrNumber,
      ticker_or_number: meta.tickerOrNumber,
      metric: metric satisfies MetricName,
      period_start: KR_FLOW_METRICS.has(metric)
        ? `${meta.businessYear}-01-01`
        : null,
      period_end: periodEnd,
      fiscal_year: meta.businessYear,
      value: picked.value,
      unit: metric === "diluted_eps" ? `${currency}/shares` : currency,
      currency,
      source: KR_SOURCE,
      filed_date: rcept ? filedDateFromRcept(rcept) : null,
      accession: rcept || null,
    });
  }

  return out;
}

function stockTotalValue(row: KrStockTotalRow): number | null {
  const outstanding = krNumber(row.distb_stock_co);
  if (outstanding !== null) return outstanding;
  const issued = krNumber(row.istc_totqy);
  const treasury = krNumber(row.tesstk_co);
  if (issued === null || treasury === null) return null;
  const value = issued - treasury;
  return value >= 0 ? value : null;
}

/**
 * Turn an OpenDART `stockTotqySttus` response into one share-count row.
 * Uses the total row (`합계`) when present, otherwise sums the share classes
 * (excluding the note row `비고`). Missing or `-` values are skipped.
 */
export function extractKrShares(
  rows: KrStockTotalRow[],
  meta: {
    corpCode: string;
    tickerOrNumber: string;
    fallbackName?: string | null;
    businessYear: number;
    currency?: string;
  },
): Fundamental[] {
  const valid = rows
    .map((row) => ({ row, value: stockTotalValue(row), se: (row.se ?? "").trim() }))
    .filter(
      (item) =>
        item.value !== null && item.value > 0 && item.se !== "비고",
    );
  if (valid.length === 0) return [];
  const totalRow = valid.find((item) => item.se === "합계");
  const picked = totalRow
    ? { row: totalRow.row, value: totalRow.value as number }
    : {
        row: valid[0].row,
        value: valid.reduce((sum, item) => sum + (item.value as number), 0),
      };
  const periodEnd =
    picked.row.stlm_dt && /^\d{4}-\d{2}-\d{2}$/.test(picked.row.stlm_dt)
      ? picked.row.stlm_dt
      : `${meta.businessYear}-12-31`;
  const rcept = (picked.row.rcept_no ?? "").trim();
  return [
    {
      company_id: meta.corpCode,
      market: "KR",
      name: meta.fallbackName || meta.tickerOrNumber,
      ticker_or_number: meta.tickerOrNumber,
      metric: "shares_outstanding",
      period_start: null,
      period_end: periodEnd,
      fiscal_year: Number.parseInt(periodEnd.slice(0, 4), 10),
      value: picked.value,
      unit: "shares",
      currency: meta.currency ?? "KRW",
      source: KR_SOURCE,
      filed_date: rcept ? filedDateFromRcept(rcept) : null,
      accession: rcept || null,
    },
  ];
}

function dartError(status: string, message: string | undefined): UpstreamError {
  const detail = message ? ` (${message})` : "";
  if (status === "020" || status === "021") {
    return new UpstreamError(
      `DART Open API rate limit reached, status ${status}${detail}. Try again later.`,
      null,
    );
  }
  if (status === "010" || status === "011" || status === "012") {
    return new UpstreamError(
      `DART Open API rejected the key or client, status ${status}${detail}.`,
      null,
    );
  }
  return new UpstreamError(
    `DART Open API error, status ${status}${detail}.`,
    null,
  );
}

const corpCache = new WeakMap<
  typeof fetch,
  Map<string, Map<string, KrCorpEntry>>
>();

function getCorpCache(fetcher: typeof fetch): Map<string, Map<string, KrCorpEntry>> {
  let cache = corpCache.get(fetcher);
  if (!cache) {
    cache = new Map();
    corpCache.set(fetcher, cache);
  }
  return cache;
}

/**
 * Download and cache the OpenDART corp code list, keyed by 6-digit stock
 * code. The list is a ZIP with one UTF-8 XML file (`CORPCODE.xml`).
 */
async function loadCorpCodes(
  apiKey: string,
  options: FundamentalsOptions | undefined,
): Promise<Map<string, KrCorpEntry>> {
  const fetcher = pickFetch(options);
  const cache = getCorpCache(fetcher);
  const cached = cache.get(apiKey);
  if (cached) return cached;
  const url = `${KR_DART_BASE}/corpCode.xml?crtfc_key=${encodeURIComponent(apiKey)}`;
  const init: RequestInit & Record<string, unknown> = {
    headers: { Accept: "application/zip, application/octet-stream" },
    ...cacheInit(options),
  };
  const response = await krLimiter.run(() => fetcher(url, init));
  if (!response.ok) {
    throw new UpstreamError(
      `DART Open API corp code request failed with ${response.status}`,
      response.status,
    );
  }
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    let body: { status?: string; message?: string } = {};
    try {
      body = (await response.json()) as { status?: string; message?: string };
    } catch {
      body = {};
    }
    throw dartError(String(body.status ?? "900"), body.message);
  }
  const archive = new Uint8Array(await response.arrayBuffer());
  if (archive.length < 4 || archive[0] !== 0x50 || archive[1] !== 0x4b) {
    // DART returns HTTP 200 with an XML (or JSON) error body for a bad key.
    const text = new TextDecoder("utf-8").decode(archive);
    const status = /<status>([\s\S]*?)<\/status>/.exec(text)?.[1]?.trim();
    if (status) {
      const message = /<message>([\s\S]*?)<\/message>/.exec(text)?.[1]?.trim();
      throw dartError(status, message ? decodeXml(message) : undefined);
    }
    try {
      const body = JSON.parse(text) as { status?: string; message?: string };
      if (body && typeof body.status === "string") {
        throw dartError(body.status, body.message);
      }
    } catch (error) {
      if (error instanceof UpstreamError) throw error;
    }
    throw new UpstreamError("DART Open API corp code response was not a ZIP archive");
  }
  const entries = readZipEntries(archive);
  const name = [...entries.keys()].find((item) => /corpcode\.xml$/i.test(item));
  if (!name) {
    throw new UpstreamError("DART Open API corp code archive has no CORPCODE.xml");
  }
  const xml = new TextDecoder("utf-8").decode(entries.get(name) as Uint8Array);
  const byStock = new Map<string, KrCorpEntry>();
  for (const entry of parseKrCorpCodes(xml)) {
    if (entry.stockCode) byStock.set(entry.stockCode, entry);
  }
  cache.set(apiKey, byStock);
  return byStock;
}

async function fetchStockTotals(
  apiKey: string,
  corpCode: string,
  businessYear: number,
  options: FundamentalsOptions | undefined,
): Promise<KrStockTotalResponse> {
  const params = new URLSearchParams({
    crtfc_key: apiKey,
    corp_code: corpCode,
    bsns_year: String(businessYear),
    reprt_code: ANNUAL_REPORT_CODE,
  });
  const url = `${KR_DART_BASE}/stockTotqySttus.json?${params.toString()}`;
  const init: RequestInit & Record<string, unknown> = {
    headers: { Accept: "application/json" },
    ...cacheInit(options),
  };
  const fetcher = pickFetch(options);
  const response = await krLimiter.run(() => fetcher(url, init));
  if (!response.ok) {
    throw new UpstreamError(
      `DART Open API share-count request failed with ${response.status} for ${corpCode} ${businessYear}`,
      response.status,
    );
  }
  const data = (await response.json()) as KrStockTotalResponse;
  if (!data || typeof data !== "object" || typeof data.status !== "string") {
    throw new UpstreamError("DART Open API returned an unexpected payload");
  }
  return data;
}

async function fetchStatement(
  apiKey: string,
  corpCode: string,
  businessYear: number,
  fsDiv: "CFS" | "OFS",
  options: FundamentalsOptions | undefined,
): Promise<KrStatementResponse> {
  const params = new URLSearchParams({
    crtfc_key: apiKey,
    corp_code: corpCode,
    bsns_year: String(businessYear),
    reprt_code: ANNUAL_REPORT_CODE,
    fs_div: fsDiv,
  });
  const url = `${KR_DART_BASE}/fnlttSinglAcntAll.json?${params.toString()}`;
  const init: RequestInit & Record<string, unknown> = {
    headers: { Accept: "application/json" },
    ...cacheInit(options),
  };
  const fetcher = pickFetch(options);
  const response = await krLimiter.run(() => fetcher(url, init));
  if (!response.ok) {
    throw new UpstreamError(
      `DART Open API request failed with ${response.status} for ${corpCode} ${businessYear}`,
      response.status,
    );
  }
  const data = (await response.json()) as KrStatementResponse;
  if (!data || typeof data !== "object" || typeof data.status !== "string") {
    throw new UpstreamError("DART Open API returned an unexpected payload");
  }
  return data;
}

/**
 * Fetch annual fundamentals for a Korean listed company from OpenDART.
 * Requires the free `DART_API_KEY` environment variable.
 *
 * For each business year the adapter asks for the annual business report
 * (`reprt_code` 11011) and reads consolidated statements (`fs_div` CFS)
 * first, then separate statements (OFS) for any metric that is still
 * missing. Status `013` (no data) skips that year. By default the last three
 * completed business years are read; pass `fiscalYear` to read one year.
 */
export async function fetchKrFundamentals(
  id: string,
  options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  const apiKey = requireApiKey();
  const resolved = resolveKrCompany(id);
  let corpCode = resolved.corpCode;
  let ticker = resolved.ticker;
  let name = resolved.fallbackName;

  if (!corpCode) {
    const map = await loadCorpCodes(apiKey, options);
    const entry = ticker ? map.get(ticker) : undefined;
    if (!entry) throw new UnknownCompanyError("KR", id);
    corpCode = entry.corpCode;
    ticker = ticker ?? entry.stockCode;
    name = name ?? entry.corpName;
  }
  if (!ticker) ticker = corpCode;

  const nowYear = new Date().getUTCFullYear();
  const years =
    options?.fiscalYear !== undefined
      ? [options.fiscalYear]
      : [nowYear - 1, nowYear - 2, nowYear - 3].slice(0, MAX_YEARS);

  const rows: Fundamental[] = [];
  const statementMetrics = METRICS.filter(
    (metric) => KR_METRIC_ACCOUNTS[metric].length > 0,
  );
  for (const businessYear of years) {
    const picked = new Map<MetricName, Fundamental>();
    for (const fsDiv of ["CFS", "OFS"] as const) {
      if (statementMetrics.every((metric) => picked.has(metric))) break;
      const data = await fetchStatement(apiKey, corpCode, businessYear, fsDiv, options);
      const status = data.status ?? "";
      if (status === "013") continue;
      if (status !== "000") throw dartError(status, data.message);
      const list = Array.isArray(data.list) ? data.list : [];
      if (list.length === 0) continue;
      const extracted = extractKrFundamentals(list, {
        corpCode,
        tickerOrNumber: ticker,
        fallbackName: name,
        businessYear,
      });
      for (const row of extracted) {
        if (!picked.has(row.metric)) picked.set(row.metric, row);
      }
    }
    const sharesData = await fetchStockTotals(
      apiKey,
      corpCode,
      businessYear,
      options,
    );
    const sharesStatus = sharesData.status ?? "";
    if (sharesStatus !== "013") {
      if (sharesStatus !== "000") {
        throw dartError(sharesStatus, sharesData.message);
      }
      const shareRows = extractKrShares(
        Array.isArray(sharesData.list) ? sharesData.list : [],
        {
          corpCode,
          tickerOrNumber: ticker,
          fallbackName: name,
          businessYear,
        },
      );
      for (const row of shareRows) {
        if (!picked.has(row.metric)) picked.set(row.metric, row);
      }
    }
    rows.push(...picked.values());
  }

  return rows.sort(
    (a, b) =>
      a.metric.localeCompare(b.metric) ||
      a.period_end.localeCompare(b.period_end),
  );
}
