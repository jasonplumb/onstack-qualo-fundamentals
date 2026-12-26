import { parseDelimited, rowsToObjects } from "../../csv.js";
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
import { readZipEntries } from "../../zip.js";
import { BR_COMPANIES, normalizeCnpj } from "./companies.js";
import { BR_FLOW_METRICS, BR_METRIC_ACCOUNTS } from "./metricMap.js";

export const BR_DFP_BASE_URL =
  "https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/DFP/DADOS";
export const BR_SOURCE = "CVM open data DFP (Brazil)";
const MAX_YEARS = 10;
/** CVM asks robots not to run many simultaneous downloads. One per second. */
const brLimiter = new RateLimiter(1000);

export type BrRow = Record<string, string>;

export interface BrStatements {
  "DRE_con"?: BrRow[];
  "DRE_ind"?: BrRow[];
  "BPA_con"?: BrRow[];
  "BPA_ind"?: BrRow[];
  "BPP_con"?: BrRow[];
  "BPP_ind"?: BrRow[];
  "composicao_capital"?: BrRow[];
}

export function resolveBrCompany(id: string): {
  cnpj: string;
  ticker: string | null;
  fallbackName: string | null;
} {
  const raw = id.trim();
  const cnpj = normalizeCnpj(raw);
  if (cnpj) return { cnpj, ticker: null, fallbackName: null };
  const hit = BR_COMPANIES[raw.toUpperCase()];
  if (!hit) throw new UnknownCompanyError("BR", id);
  return { cnpj: hit.cnpj, ticker: raw.toUpperCase(), fallbackName: hit.name };
}

function brCurrency(raw: string): string {
  const key = raw.trim().toUpperCase();
  if (key === "REAL" || key === "REAIS" || key === "R$" || key === "BRL") {
    return "BRL";
  }
  if (key === "DOLAR" || key === "DÓLAR" || key === "US$" || key === "USD") {
    return "USD";
  }
  if (key === "EURO" || key === "EUR") return "EUR";
  return /^[A-Z]{3}$/.test(key) ? key : "BRL";
}

function brScale(raw: string): number {
  const key = raw.trim().toUpperCase();
  if (key === "MIL") return 1000;
  if (key === "MILHAO" || key === "MILHÃO" || key === "MILHOES") return 1_000_000;
  return 1;
}

function brNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const text = raw.trim().replace(/\s/g, "").replace(",", ".");
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function isIsoDate(value: string | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Turn CVM DFP statement rows into annual rows for the four metrics.
 * Pure function so tests can cover selection and field mapping offline.
 *
 * Rules:
 * - Consolidated rows (`_con`) win over individual rows (`_ind`) for the
 *   same period and account.
 * - Restatements keep the highest `VERSAO` (and latest `DT_REFER`).
 * - `ESCALA_MOEDA` = MIL multiplies the filed value by 1,000.
 * - Only rows for the requested CNPJ are used.
 */
export function extractBrFundamentals(
  statements: BrStatements,
  meta: {
    cnpj: string;
    tickerOrNumber: string;
    fallbackName?: string | null;
  },
): Fundamental[] {
  const cnpj = normalizeCnpj(meta.cnpj) ?? meta.cnpj;
  const rows: Fundamental[] = [];

  for (const metric of METRICS) {
    const accounts = BR_METRIC_ACCOUNTS[metric];
    if (accounts.length === 0) continue;
    const statement =
      metric === "assets" ? "BPA" : metric === "equity" ? "BPP" : "DRE";
    const picked = new Map<
      string,
      {
        tagIndex: number;
        consolidated: boolean;
        version: number;
        refer: string;
        row: BrRow;
        value: number;
      }
    >();

    for (const scope of ["con", "ind"] as const) {
      const fileRows = statements[`${statement}_${scope}`] ?? [];
      for (const row of fileRows) {
        if (normalizeCnpj(row.CNPJ_CIA ?? "") !== cnpj) continue;
        const end = row.DT_FIM_EXERC;
        if (!isIsoDate(end)) continue;
        const tagIndex = accounts.indexOf(row.CD_CONTA ?? "");
        if (tagIndex < 0) continue;
        const rawValue = brNumber(row.VL_CONTA);
        if (rawValue === null) continue;
        const value = rawValue * brScale(row.ESCALA_MOEDA ?? "");
        const key = end;
        const next = {
          tagIndex,
          consolidated: scope === "con",
          version: Number(row.VERSAO ?? 0) || 0,
          refer: row.DT_REFER ?? "",
          row,
          value,
        };
        const current = picked.get(key);
        if (!current) {
          picked.set(key, next);
          continue;
        }
        if (next.tagIndex < current.tagIndex) {
          picked.set(key, next);
        } else if (next.tagIndex === current.tagIndex) {
          if (next.consolidated && !current.consolidated) {
            picked.set(key, next);
          } else if (next.consolidated === current.consolidated) {
            if (
              next.version > current.version ||
              (next.version === current.version && next.refer > current.refer)
            ) {
              picked.set(key, next);
            }
          }
        }
      }
    }

    const ordered = [...picked.entries()].sort((a, b) =>
      a[0].localeCompare(b[0]),
    );
    for (const [end, item] of ordered.slice(-MAX_YEARS)) {
      const row = item.row;
      const currency = brCurrency(row.MOEDA ?? "");
      const version = row.VERSAO?.trim();
      const refer = row.DT_REFER?.trim();
      rows.push({
        company_id: cnpj,
        market: "BR",
        name: row.DENOM_CIA?.trim() || meta.fallbackName || meta.tickerOrNumber,
        ticker_or_number: meta.tickerOrNumber,
        metric: metric satisfies MetricName,
        period_start:
          BR_FLOW_METRICS.has(metric) && isIsoDate(row.DT_INI_EXERC)
            ? row.DT_INI_EXERC
            : null,
        period_end: end,
        fiscal_year: Number.parseInt(end.slice(0, 4), 10),
        value: item.value,
        unit: currency,
        currency,
        source: BR_SOURCE,
        filed_date: null,
        accession: refer
          ? `${refer}${version ? `-v${version}` : ""}`
          : (version ?? null),
      });
    }
  }

  const reportingCurrency = (() => {
    for (const key of [
      "DRE_con",
      "DRE_ind",
      "BPA_con",
      "BPA_ind",
      "BPP_con",
      "BPP_ind",
    ] as const) {
      for (const row of statements[key] ?? []) {
        if (normalizeCnpj(row.CNPJ_CIA ?? "") !== cnpj) continue;
        if (row.MOEDA) return brCurrency(row.MOEDA);
      }
    }
    return "BRL";
  })();

  const sharesByPeriod = new Map<
    string,
    {
      row: BrRow;
      version: number;
      total: number;
      treasury: number;
    }
  >();
  for (const row of statements.composicao_capital ?? []) {
    if (normalizeCnpj(row.CNPJ_CIA ?? "") !== cnpj) continue;
    const end = row.DT_REFER;
    if (!isIsoDate(end)) continue;
    const total = brNumber(row.QT_ACAO_TOTAL_CAP_INTEGR);
    const treasury = brNumber(row.QT_ACAO_TOTAL_TESOURO);
    if (total === null || treasury === null) continue;
    if (total - treasury <= 0) continue;
    const version = Number(row.VERSAO ?? 0) || 0;
    const current = sharesByPeriod.get(end);
    if (!current || version > current.version) {
      sharesByPeriod.set(end, { row, version, total, treasury });
    }
  }
  const orderedShares = [...sharesByPeriod.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  );
  for (const [end, item] of orderedShares.slice(-MAX_YEARS)) {
    const row = item.row;
    const version = row.VERSAO?.trim();
    const refer = row.DT_REFER?.trim();
    rows.push({
      company_id: cnpj,
      market: "BR",
      name: row.DENOM_CIA?.trim() || meta.fallbackName || meta.tickerOrNumber,
      ticker_or_number: meta.tickerOrNumber,
      metric: "shares_outstanding",
      period_start: null,
      period_end: end,
      fiscal_year: Number.parseInt(end.slice(0, 4), 10),
      value: item.total - item.treasury,
      unit: "shares",
      currency: reportingCurrency,
      source: BR_SOURCE,
      filed_date: null,
      accession: refer
        ? `${refer}${version ? `-v${version}` : ""}`
        : (version ?? null),
    });
  }

  return rows;
}

function isArchiveResponse(response: Response): boolean {
  const type = response.headers.get("content-type") ?? "";
  return (
    type.includes("zip") ||
    type.includes("octet-stream") ||
    type.includes("text/csv")
  );
}

/**
 * Fetch the CVM DFP annual archive and read one company's statements.
 * The annual ZIP is about 13 MB; the package reads the archive for the
 * requested `fiscalYear` (default: current year, then the previous year).
 */
export async function fetchBrFundamentals(
  id: string,
  options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  const { cnpj, ticker, fallbackName } = resolveBrCompany(id);
  const fetcher = pickFetch(options);
  const nowYear = new Date().getUTCFullYear();
  const years =
    options?.fiscalYear !== undefined
      ? [options.fiscalYear]
      : [nowYear, nowYear - 1];

  let lastStatus: number | null = null;
  const merged = new Map<string, Fundamental>();
  const decoder = new TextDecoder("windows-1252");
  const pattern = /(BPA|BPP|DRE)_(con|ind)_(\d{4})\.csv$/i;

  for (const year of years) {
    const url = `${BR_DFP_BASE_URL}/dfp_cia_aberta_${year}.zip`;
    const init: RequestInit & Record<string, unknown> = {
      headers: { Accept: "application/zip, application/octet-stream" },
      ...cacheInit(options),
    };
    const response = await brLimiter.run(() => fetcher(url, init));
    if (response.status === 404) {
      lastStatus = 404;
      continue;
    }
    if (!response.ok) {
      throw new UpstreamError(
        `CVM request failed with ${response.status} for ${url}`,
        response.status,
      );
    }
    if (!isArchiveResponse(response)) {
      throw new UpstreamError(
        `CVM returned an unexpected payload for ${url}`,
      );
    }
    const archive = new Uint8Array(await response.arrayBuffer());
    const entries = readZipEntries(archive);
    const statements: BrStatements = {};
    for (const [name, content] of entries) {
      if (/composicao_capital_\d{4}\.csv$/i.test(name)) {
        const text = decoder.decode(content);
        statements.composicao_capital = rowsToObjects(
          parseDelimited(text, ";"),
        );
        continue;
      }
      const match = pattern.exec(name);
      if (!match) continue;
      const key = `${match[1].toUpperCase()}_${match[2].toLowerCase()}` as keyof BrStatements;
      const text = decoder.decode(content);
      statements[key] = rowsToObjects(parseDelimited(text, ";"));
    }
    const rows = extractBrFundamentals(statements, {
      cnpj,
      tickerOrNumber: ticker ?? cnpj,
      fallbackName,
    });
    for (const row of rows) {
      const key = `${row.metric}|${row.period_end}`;
      if (!merged.has(key)) merged.set(key, row);
    }
  }

  if (merged.size === 0 && lastStatus === 404) {
    throw new UpstreamError(
      "CVM DFP archive not found (404)",
      lastStatus,
    );
  }

  return [...merged.values()].sort(
    (a, b) =>
      a.metric.localeCompare(b.metric) ||
      a.period_end.localeCompare(b.period_end),
  );
}
