import {
  UnknownCompanyError,
  type Fundamental,
  type FundamentalsOptions,
} from "../../types.js";
import {
  extractEsefFundamentals,
  fetchEsefFilings,
} from "../../esef/filings.js";
import { ESEF_METRIC_TAGS } from "../../esef/metricMap.js";
import { EU_COMPANIES } from "./companies.js";

/**
 * ESEF / UKSEF listed companies in the EU and EEA. The source is the
 * filings.xbrl.org index of annual reports filed to EU regulators (ESEF).
 * UK companies stay on the UK adapter.
 */
export const EU_METRIC_TAGS = ESEF_METRIC_TAGS;

export function resolveEuCompany(id: string): {
  lei: string;
  ticker: string | null;
  fallbackName: string | null;
} {
  const raw = id.trim();
  if (/^[A-Z0-9]{20}$/i.test(raw) && /[A-Z]/i.test(raw)) {
    return { lei: raw.toUpperCase(), ticker: null, fallbackName: null };
  }
  const hit = EU_COMPANIES[raw.toUpperCase()];
  if (!hit) throw new UnknownCompanyError("EU", id);
  return { lei: hit.lei, ticker: raw.toUpperCase(), fallbackName: hit.name };
}

export async function fetchEuFundamentals(
  id: string,
  options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  const { lei, ticker, fallbackName } = resolveEuCompany(id);
  const filings = await fetchEsefFilings(lei, options, 2);
  return extractEsefFundamentals(filings, {
    companyId: lei,
    tickerOrNumber: ticker ?? lei,
    name: fallbackName ?? ticker ?? lei,
    market: "EU",
  });
}
