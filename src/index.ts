import { fetchBrFundamentals } from "./markets/br/fetcher.js";
import { BR_METRIC_ACCOUNTS } from "./markets/br/metricMap.js";
import { fetchCaFundamentals } from "./markets/ca/fetcher.js";
import { fetchEuFundamentals } from "./markets/eu/fetcher.js";
import { fetchInFundamentals } from "./markets/in/fetcher.js";
import { IN_METRIC_TAGS } from "./markets/in/metricMap.js";
import { fetchJpFundamentals } from "./markets/jp/fetcher.js";
import { fetchKrFundamentals } from "./markets/kr/fetcher.js";
import { KR_METRIC_ACCOUNTS } from "./markets/kr/metricMap.js";
import { JP_METRIC_TAGS } from "./markets/jp/metricMap.js";
import { fetchNlFundamentals } from "./markets/nl/fetcher.js";
import { NL_METRIC_FIELDS } from "./markets/nl/fetcher.js";
import { fetchNoFundamentals } from "./markets/no/fetcher.js";
import { NO_METRIC_FIELDS } from "./markets/no/metricMap.js";
import { fetchUkFundamentals } from "./markets/uk/fetcher.js";
import { UK_METRIC_TAGS } from "./markets/uk/metricMap.js";
import { fetchUsFundamentals } from "./markets/us/fetcher.js";
import { US_METRIC_TAGS } from "./markets/us/metricMap.js";
import type {
  Fundamental,
  FundamentalsOptions,
  Market,
  MetricName,
} from "./types.js";

export * from "./types.js";
export { NO_COMPANIES } from "./markets/no/companies.js";
export { NO_METRIC_FIELDS } from "./markets/no/metricMap.js";
export { UK_COMPANIES } from "./markets/uk/companies.js";
export { UK_METRIC_TAGS } from "./markets/uk/metricMap.js";
export { US_COMPANIES } from "./markets/us/companies.js";
export { US_METRIC_TAGS } from "./markets/us/metricMap.js";
import { ESEF_METRIC_TAGS as EU_METRIC_TAGS_IMPORT } from "./esef/metricMap.js";
export { EU_COMPANIES } from "./markets/eu/companies.js";
export { EU_METRIC_TAGS, resolveEuCompany } from "./markets/eu/fetcher.js";
export { CA_COMPANIES } from "./markets/ca/companies.js";
export { resolveCaCompany } from "./markets/ca/fetcher.js";
export {
  BR_COMPANIES,
  normalizeCnpj,
} from "./markets/br/companies.js";
export {
  BR_DFP_BASE_URL,
  BR_SOURCE,
  extractBrFundamentals,
  fetchBrFundamentals,
  resolveBrCompany,
  type BrRow,
  type BrStatements,
} from "./markets/br/fetcher.js";
export {
  BR_FLOW_METRICS,
  BR_METRIC_ACCOUNTS,
} from "./markets/br/metricMap.js";
export { JP_COMPANIES } from "./markets/jp/companies.js";
export {
  JP_EDINET_BASE,
  JP_SOURCE,
  extractJpFundamentals,
  fetchJpFundamentals,
  findLatestAnnualReport,
  jpLookupWindow,
  parseJpCsv,
  resolveJpCompany,
  type JpDocumentList,
  type JpDocumentMeta,
  type JpFact,
} from "./markets/jp/fetcher.js";
export {
  JP_FLOW_METRICS,
  JP_METRIC_TAGS,
} from "./markets/jp/metricMap.js";
export {
  IN_COMPANIES,
  resolveInCompany,
  type InCompany,
} from "./markets/in/companies.js";
export {
  IN_NO_FREE_SOURCE_NOTE,
  fetchInFundamentals,
} from "./markets/in/fetcher.js";
export { IN_METRIC_TAGS } from "./markets/in/metricMap.js";
export { KR_COMPANIES } from "./markets/kr/companies.js";
export {
  KR_DART_BASE,
  KR_SOURCE,
  extractKrFundamentals,
  extractKrShares,
  fetchKrFundamentals,
  parseKrCorpCodes,
  resolveKrCompany,
  type KrAccountRow,
  type KrCorpEntry,
  type KrStatementResponse,
  type KrStockTotalResponse,
  type KrStockTotalRow,
} from "./markets/kr/fetcher.js";
export {
  KR_FLOW_METRICS,
  KR_METRIC_ACCOUNTS,
  type KrAccountRule,
} from "./markets/kr/metricMap.js";
export { NL_COMPANIES } from "./markets/nl/companies.js";
export {
  NL_KVK_BASE,
  NL_METRIC_FIELDS,
  NL_SOURCE,
  extractNlFundamentals,
  fetchNlFundamentals,
  resolveNlCompany,
  type KvkField,
  type KvkStatement,
} from "./markets/nl/fetcher.js";
export { TW_COMPANIES } from "./markets/tw/companies.js";
export { ESEF_METRIC_TAGS } from "./esef/metricMap.js";
export {
  DIRECTORY,
  DIRECTORY_MARKETS,
  FUNDAMENTALS_DIRECTORY_MARKETS,
  isDirectoryMarket,
  listMarketTickers,
  listTickersByMarket,
  lookupCompany,
  searchCompanies,
  type DirectoryEntry,
  type DirectoryMarket,
  type SearchOptions,
} from "./directory.js";
export {
  parseDelimited,
  rowsToObjects,
} from "./csv.js";
export { readZipEntries } from "./zip.js";
export {
  ESEF_BASE,
  ESEF_SOURCE,
  extractEsefFundamentals,
  fetchEsefFilings,
  mergeFundamentals,
  parseEsefPeriod,
  type EsefDocument,
  type EsefFact,
  type EsefFiling,
} from "./esef/filings.js";
export {
  extractNoFundamentals,
  resolveNoCompany,
  type NoAccountRecord,
  type NoEntity,
} from "./markets/no/fetcher.js";
export {
  extractUkFundamentals,
  resolveUkCompany,
  type UkDocument,
  type UkFact,
} from "./markets/uk/fetcher.js";
export { parseIxbrl, isAnnualContext } from "./markets/uk/ixbrl.js";
export {
  extractUsFundamentals,
  fetchCompanyFactsByCik,
  resolveCik,
  type CompanyFacts,
} from "./markets/us/fetcher.js";
export {
  extractTwseDividends,
  extractTwseQuote,
  getDividends,
  getPrice,
  parseTwseDate,
  parseTwseQuote,
  TWSE_DIVIDEND_SOURCE,
  TWSE_DIVIDEND_URL,
  TWSE_PRICE_SOURCE,
  TWSE_PRICE_URL,
  type TwseRow,
} from "./prices/twse.js";
export { ECB_FX_SOURCE, getFxRate, parseEcbCsv, type EcbObservation } from "./fx/ecb.js";

/**
 * A market adapter is a folder with a fetcher and a metric map.
 * Register it here to make it available through getFundamentals.
 */
export interface MarketAdapter {
  fetch: (id: string, options?: FundamentalsOptions) => Promise<Fundamental[]>;
  metricTags: Record<MetricName, readonly unknown[]>;
}

export const MARKETS: Record<Market, MarketAdapter> = {
  US: { fetch: fetchUsFundamentals, metricTags: US_METRIC_TAGS },
  UK: { fetch: fetchUkFundamentals, metricTags: UK_METRIC_TAGS },
  NO: { fetch: fetchNoFundamentals, metricTags: NO_METRIC_FIELDS },
  EU: { fetch: fetchEuFundamentals, metricTags: EU_METRIC_TAGS_IMPORT },
  CA: { fetch: fetchCaFundamentals, metricTags: US_METRIC_TAGS },
  BR: { fetch: fetchBrFundamentals, metricTags: BR_METRIC_ACCOUNTS },
  JP: { fetch: fetchJpFundamentals, metricTags: JP_METRIC_TAGS },
  NL: { fetch: fetchNlFundamentals, metricTags: NL_METRIC_FIELDS },
  IN: { fetch: fetchInFundamentals, metricTags: IN_METRIC_TAGS },
  KR: { fetch: fetchKrFundamentals, metricTags: KR_METRIC_ACCOUNTS },
};

/** True when the market has an adapter. */
export function isSupportedMarket(market: string): market is Market {
  return market.trim().toUpperCase() in MARKETS;
}

/**
 * Return the unified annual fundamentals for a company.
 *
 * @param market "US", "UK", "NO", "EU", "CA", "BR", "JP", "NL", "IN" or "KR"
 * @param id US ticker or CIK (for example "AAPL" or "0000320193");
 *           UK ticker (for example "TSCO") or Companies House number
 *           (for example "00445790");
 *           Norwegian ticker (for example "EQNR") or organisation number
 *           (for example "923609016");
 *           EU ticker (for example "ASML") or 20-character LEI;
 *           Canadian ticker (for example "RY") or SEC CIK;
 *           Brazilian ticker (for example "PETR4") or 14-digit CNPJ;
 *           Japanese ticker (for example "7203"), 5-digit securities code or
 *           EDINET code (for example "E02144");
 *           Dutch ticker (for example "ASML") or 8-digit KVK number;
 *           Indian NSE symbol (for example "RELIANCE"), BSE scrip code
 *           (for example "500325") or ISIN (for example "INE002A01018") —
 *           returns no rows: India has no free official results source;
 *           Korean 6-digit KRX stock code (for example "005930") or 8-digit
 *           DART corp code (for example "00126380").
 */
export async function getFundamentals(
  market: string,
  id: string,
  options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  const key = market.trim().toUpperCase();
  if (!isSupportedMarket(key)) {
    throw new Error(`Unsupported market "${market}". Use one of: ${Object.keys(MARKETS).join(", ")}.`);
  }
  if (!id || !id.trim()) {
    throw new Error("Company id is required.");
  }
  return MARKETS[key].fetch(id.trim(), options);
}
