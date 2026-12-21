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
import { NO_COMPANIES } from "./companies.js";
import { NO_FLOW_METRICS, NO_METRIC_FIELDS } from "./metricMap.js";

const BRREG_ACCOUNTS =
  "https://data.brreg.no/regnskapsregisteret/regnskap";
const BRREG_ENTITY =
  "https://data.brreg.no/enhetsregisteret/api/enheter";
const SOURCE = "Brønnøysund Register Centre annual accounts";
const MAX_YEARS = 10;
/**
 * Brreg limits: 30 requests per 30 seconds, 300 per 10 minutes and
 * 15,000 per 12 hours per client IP. 1.2 s between requests stays under
 * the tightest limit.
 */
const noLimiter = new RateLimiter(1200);

export interface NoAccountRecord {
  id?: number;
  journalnr?: string;
  regnskapstype?: string;
  valuta?: string;
  regnskapsperiode?: { fraDato?: string; tilDato?: string };
  regnskapsprinsipper?: { regnskapsregler?: string };
  [key: string]: unknown;
}

export interface NoEntity {
  organisasjonsnummer?: string;
  navn?: string;
}

export function resolveNoCompany(id: string): {
  number: string;
  ticker: string | null;
  fallbackName: string | null;
} {
  const raw = id.trim();
  if (/^\d{9}$/.test(raw)) {
    return { number: raw, ticker: null, fallbackName: null };
  }
  const hit = NO_COMPANIES[raw.toUpperCase()];
  if (!hit) throw new UnknownCompanyError("NO", id);
  return { number: hit.number, ticker: raw.toUpperCase(), fallbackName: hit.name };
}

function readNumber(record: unknown, path: string): number | null {
  let current: unknown = record;
  for (const part of path.split(".")) {
    if (!current || typeof current !== "object") return null;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === "number" && Number.isFinite(current)
    ? current
    : null;
}

function daysBetween(start: string, end: string): number {
  const a = Date.parse(`${start}T00:00:00Z`);
  const b = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return -1;
  return Math.round((b - a) / 86_400_000);
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Turn Brreg annual accounts into rows for the four metrics.
 * Pure function so tests can cover selection and field mapping offline.
 *
 * Rules:
 * - Consolidated group accounts (`KONSERN`) win over parent-only accounts
 *   (`SELSKAP`) for the same period.
 * - Only annual periods (330–400 days) are kept.
 * - A metric is left out when its field is absent or not a number.
 */
export function extractNoFundamentals(
  accounts: NoAccountRecord[],
  meta: {
    companyNumber: string;
    tickerOrNumber: string;
    name: string;
  },
): Fundamental[] {
  const byPeriod = new Map<string, NoAccountRecord>();
  for (const account of accounts) {
    const start = account?.regnskapsperiode?.fraDato;
    const end = account?.regnskapsperiode?.tilDato;
    if (!isIsoDate(start) || !isIsoDate(end)) continue;
    const days = daysBetween(start, end);
    if (days < 330 || days > 400) continue;
    const key = `${start}|${end}`;
    const current = byPeriod.get(key);
    if (!current) {
      byPeriod.set(key, account);
      continue;
    }
    const nextConsolidated = (account.regnskapstype ?? "").toUpperCase() === "KONSERN";
    const currentConsolidated = (current.regnskapstype ?? "").toUpperCase() === "KONSERN";
    if (nextConsolidated && !currentConsolidated) {
      byPeriod.set(key, account);
    } else if (nextConsolidated === currentConsolidated) {
      const nextId = Number(account.id ?? 0);
      const currentId = Number(current.id ?? 0);
      if (nextId > currentId) byPeriod.set(key, account);
    }
  }

  const records = [...byPeriod.values()].sort((a, b) =>
    (a.regnskapsperiode?.tilDato ?? "").localeCompare(
      b.regnskapsperiode?.tilDato ?? "",
    ),
  );
  const rows: Fundamental[] = [];

  for (const metric of METRICS) {
    const picked: { account: NoAccountRecord; value: number }[] = [];
    for (const account of records) {
      let value: number | null = null;
      for (const field of NO_METRIC_FIELDS[metric]) {
        value = readNumber(account, field);
        if (value !== null) break;
      }
      if (value === null) continue;
      picked.push({ account, value });
    }

    for (const { account, value } of picked.slice(-MAX_YEARS)) {
      const start = account.regnskapsperiode?.fraDato as string;
      const end = account.regnskapsperiode?.tilDato as string;
      const currency = (account.valuta ?? "").trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(currency)) continue;
      rows.push({
        company_id: meta.companyNumber,
        market: "NO",
        name: meta.name,
        ticker_or_number: meta.tickerOrNumber,
        metric: metric satisfies MetricName,
        period_start: NO_FLOW_METRICS.has(metric) ? start : null,
        period_end: end,
        fiscal_year: Number.parseInt(end.slice(0, 4), 10),
        value,
        unit: currency,
        currency,
        source: SOURCE,
        filed_date: null,
        accession:
          account.journalnr ?? (account.id != null ? String(account.id) : null),
      });
    }
  }

  return rows;
}

async function noFetch<T>(
  url: string,
  options: FundamentalsOptions | undefined,
): Promise<{ status: number; data: T | null }> {
  const fetcher = pickFetch(options);
  const init: RequestInit & Record<string, unknown> = {
    headers: { Accept: "application/json" },
    ...cacheInit(options),
  };
  const response = await noLimiter.run(() => fetcher(url, init));
  if (response.status === 404) return { status: 404, data: null };
  if (!response.ok) {
    throw new UpstreamError(
      `Brreg request failed with ${response.status} for ${url}`,
      response.status,
    );
  }
  return { status: response.status, data: (await response.json()) as T };
}

export async function fetchNoFundamentals(
  id: string,
  options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  const { number, ticker, fallbackName } = resolveNoCompany(id);

  const entity = await noFetch<NoEntity>(
    `${BRREG_ENTITY}/${encodeURIComponent(number)}`,
    options,
  );
  if (!entity.data) throw new UnknownCompanyError("NO", id);
  const name =
    entity.data.navn?.trim() || fallbackName || number;

  const accounts = await noFetch<NoAccountRecord[]>(
    `${BRREG_ACCOUNTS}/${encodeURIComponent(number)}`,
    options,
  );
  if (!accounts.data || !Array.isArray(accounts.data)) return [];

  return extractNoFundamentals(accounts.data, {
    companyNumber: number,
    tickerOrNumber: ticker ?? number,
    name,
  });
}
