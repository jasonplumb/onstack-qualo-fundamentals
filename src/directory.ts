import { BR_COMPANIES } from "./markets/br/companies.js";
import { CA_COMPANIES } from "./markets/ca/companies.js";
import { IN_COMPANIES } from "./markets/in/companies.js";
import { EU_COMPANIES } from "./markets/eu/companies.js";
import { JP_COMPANIES } from "./markets/jp/companies.js";
import { KR_COMPANIES } from "./markets/kr/companies.js";
import { NL_COMPANIES } from "./markets/nl/companies.js";
import { NO_COMPANIES } from "./markets/no/companies.js";
import { TW_COMPANIES } from "./markets/tw/companies.js";
import { UK_COMPANIES } from "./markets/uk/companies.js";
import { US_COMPANIES } from "./markets/us/companies.js";
import type { Market } from "./types.js";

/** Markets that appear in the company and ticker directory. */
export const DIRECTORY_MARKETS = [
  "US",
  "UK",
  "CA",
  "EU",
  "NO",
  "BR",
  "JP",
  "NL",
  "TW",
  "IN",
  "KR",
] as const;
export type DirectoryMarket = (typeof DIRECTORY_MARKETS)[number];

export interface DirectoryEntry {
  /** Trading ticker or symbol as used by the market adapter. */
  ticker: string;
  /** Market code used by getFundamentals (TW is prices only). */
  market: DirectoryMarket;
  /** Primary exchange name. */
  exchange: string;
  /** ISO 3166-1 alpha-2 country code of the listing / company. */
  country: string;
  /** Company name. */
  name: string;
  /** Native-language company name when known (for example Korean). */
  local_name?: string;
  /** Canonical company id used by the market adapter. */
  company_id: string;
}

const EU_EXCHANGES: Record<string, string> = {
  AT: "Vienna Stock Exchange",
  BE: "Euronext Brussels",
  DE: "Xetra",
  DK: "Nasdaq Copenhagen",
  ES: "BME Madrid",
  FI: "Nasdaq Helsinki",
  FR: "Euronext Paris",
  GR: "Athens Stock Exchange",
  IE: "Euronext Dublin",
  IT: "Borsa Italiana",
  LU: "Luxembourg Stock Exchange",
  NL: "Euronext Amsterdam",
  NO: "Oslo Børs",
  PL: "Warsaw Stock Exchange",
  PT: "Euronext Lisbon",
  SE: "Nasdaq Stockholm",
};

function buildDirectory(): DirectoryEntry[] {
  const entries: DirectoryEntry[] = [];

  for (const [ticker, item] of Object.entries(US_COMPANIES)) {
    entries.push({
      ticker,
      market: "US",
      exchange: item.exchange,
      country: "US",
      name: item.name,
      company_id: `CIK${item.cik}`,
    });
  }
  for (const [ticker, item] of Object.entries(UK_COMPANIES)) {
    entries.push({
      ticker,
      market: "UK",
      exchange: "London Stock Exchange",
      country: "GB",
      name: item.name,
      company_id: item.number,
    });
  }
  for (const [ticker, item] of Object.entries(CA_COMPANIES)) {
    entries.push({
      ticker,
      market: "CA",
      exchange: "Toronto Stock Exchange",
      country: "CA",
      name: item.name,
      company_id: `CIK${item.cik}`,
    });
  }
  for (const [ticker, item] of Object.entries(EU_COMPANIES)) {
    entries.push({
      ticker,
      market: "EU",
      exchange: EU_EXCHANGES[item.country] ?? "EU regulated market",
      country: item.country,
      name: item.name,
      company_id: item.lei,
    });
  }
  for (const [ticker, item] of Object.entries(NO_COMPANIES)) {
    entries.push({
      ticker,
      market: "NO",
      exchange: "Oslo Børs",
      country: "NO",
      name: item.name,
      company_id: item.number,
    });
  }
  for (const [ticker, item] of Object.entries(BR_COMPANIES)) {
    entries.push({
      ticker,
      market: "BR",
      exchange: item.exchange,
      country: "BR",
      name: item.name,
      company_id: item.cnpj,
    });
  }
  for (const [ticker, item] of Object.entries(JP_COMPANIES)) {
    entries.push({
      ticker,
      market: "JP",
      exchange: "Tokyo Stock Exchange",
      country: "JP",
      name: item.name,
      company_id: item.edinetCode,
    });
  }
  for (const [ticker, item] of Object.entries(NL_COMPANIES)) {
    entries.push({
      ticker,
      market: "NL",
      exchange: item.exchange,
      country: "NL",
      name: item.name,
      company_id: item.kvk,
    });
  }
  for (const [ticker, item] of Object.entries(TW_COMPANIES)) {
    entries.push({
      ticker,
      market: "TW",
      exchange: item.exchange,
      country: "TW",
      name: item.name,
      company_id: ticker,
    });
  }
  // India: the NSE symbol and the BSE code are two listings of one company.
  // Both entries share the ISIN as company_id, so they link to one company.
  for (const [symbol, item] of Object.entries(IN_COMPANIES)) {
    entries.push({
      ticker: symbol,
      market: "IN",
      exchange: "National Stock Exchange of India",
      country: "IN",
      name: item.name,
      company_id: item.isin,
    });
    entries.push({
      ticker: item.bse,
      market: "IN",
      exchange: "BSE",
      country: "IN",
      name: item.name,
      company_id: item.isin,
    });
  }
  for (const [ticker, item] of Object.entries(KR_COMPANIES)) {
    entries.push({
      ticker,
      market: "KR",
      exchange: item.exchange,
      country: "KR",
      name: item.name,
      local_name: item.nameKr,
      company_id: ticker,
    });
  }

  return entries.sort(
    (a, b) =>
      a.market.localeCompare(b.market) || a.ticker.localeCompare(b.ticker),
  );
}

/**
 * Searchable company and ticker directory across every covered market.
 * Built from the per-market starter mappings. A ticker can appear in more
 * than one market (for example ASML in EU and NL).
 */
export const DIRECTORY: DirectoryEntry[] = buildDirectory();

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTicker(value: string): string {
  return normalize(value).replace(/\.(t|us|pa|l|sw|de|to|sa|ax|hk)$/i, "");
}

function marketFilter(market?: string): DirectoryMarket | null {
  if (!market || !market.trim()) return null;
  const key = market.trim().toUpperCase();
  if ((DIRECTORY_MARKETS as readonly string[]).includes(key)) {
    return key as DirectoryMarket;
  }
  throw new Error(
    `Unsupported directory market "${market}". Use one of: ${DIRECTORY_MARKETS.join(", ")}.`,
  );
}

function scoreEntry(entry: DirectoryEntry, rawQuery: string): number | null {
  const q = normalize(rawQuery);
  const qt = normalizeTicker(rawQuery);
  if (!q) return null;
  const ticker = normalizeTicker(entry.ticker);
  const name = normalize(entry.name);
  const id = normalize(entry.company_id);
  if (ticker === qt) return 0;
  if (id === q || id === qt || id === `cik${q}`) return 1;
  if (ticker.startsWith(qt)) return 2;
  const words = name.split(/[\s.,()&/-]+/).filter(Boolean);
  if (name === q) return 3;
  if (name.startsWith(q)) return 4;
  if (words.some((word) => word.startsWith(q))) return 5;
  if (name.includes(q)) return 6;
  return null;
}

/** All directory tickers for one market, sorted by ticker. */
export function listMarketTickers(market: string): DirectoryEntry[] {
  const key = marketFilter(market);
  if (!key) {
    throw new Error(
      `Market is required. Use one of: ${DIRECTORY_MARKETS.join(", ")}.`,
    );
  }
  return DIRECTORY.filter((entry) => entry.market === key).sort((a, b) =>
    a.ticker.localeCompare(b.ticker),
  );
}

/** List of all available tickers per market. */
export function listTickersByMarket(): Record<DirectoryMarket, DirectoryEntry[]> {
  const out = {} as Record<DirectoryMarket, DirectoryEntry[]>;
  for (const market of DIRECTORY_MARKETS) {
    out[market] = listMarketTickers(market);
  }
  return out;
}

export interface SearchOptions {
  /** Limit to one market code (US, UK, CA, EU, NO, BR, JP, NL, TW, IN, KR). */
  market?: string;
  /** Maximum results. Default 25. */
  limit?: number;
}

/**
 * Search companies by ticker, company name or canonical id.
 * Diacritics and letter case are ignored. Exact ticker matches come first,
 * then ticker prefixes, then company-name matches.
 */
export function searchCompanies(
  query: string,
  options?: SearchOptions,
): DirectoryEntry[] {
  const market = marketFilter(options?.market);
  const limit = Math.max(1, options?.limit ?? 25);
  if (!query || !query.trim()) return [];
  const pool = market
    ? DIRECTORY.filter((entry) => entry.market === market)
    : DIRECTORY;
  const scored: { entry: DirectoryEntry; score: number }[] = [];
  for (const entry of pool) {
    const score = scoreEntry(entry, query);
    if (score !== null) scored.push({ entry, score });
  }
  scored.sort(
    (a, b) =>
      a.score - b.score ||
      a.entry.ticker.localeCompare(b.entry.ticker) ||
      a.entry.market.localeCompare(b.entry.market),
  );
  return scored.slice(0, limit).map((item) => item.entry);
}

/**
 * Look up one company by ticker, canonical id or company name.
 * Returns the best match, or null when nothing matches.
 */
export function lookupCompany(
  query: string,
  options?: { market?: string },
): DirectoryEntry | null {
  const hits = searchCompanies(query, {
    market: options?.market,
    limit: 1,
  });
  return hits[0] ?? null;
}

/** Type helper: true when a code is a directory market. */
export function isDirectoryMarket(market: string): market is DirectoryMarket {
  return (DIRECTORY_MARKETS as readonly string[]).includes(
    market.trim().toUpperCase(),
  );
}

/** All market codes that have fundamentals adapters and directory entries. */
export const FUNDAMENTALS_DIRECTORY_MARKETS: readonly Market[] = [
  "US",
  "UK",
  "NO",
  "EU",
  "CA",
  "BR",
  "JP",
  "NL",
  "IN",
  "KR",
];
