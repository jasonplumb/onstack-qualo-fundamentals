import {
  UnknownCompanyError,
  type Fundamental,
  type FundamentalsOptions,
} from "../../types.js";
import {
  extractUsFundamentals,
  fetchCompanyFactsByCik,
} from "../us/fetcher.js";
import { CA_COMPANIES } from "./companies.js";

const SOURCE = "SEC XBRL companyfacts (Form 40-F)";

function padCik(value: string): string {
  return value.replace(/\D/g, "").padStart(10, "0");
}

export function resolveCaCompany(id: string): {
  cik: string;
  ticker: string | null;
  fallbackName: string | null;
} {
  const raw = id.trim();
  if (/^(CIK)?\d{1,10}$/i.test(raw)) {
    return {
      cik: padCik(raw.replace(/^CIK/i, "")),
      ticker: null,
      fallbackName: null,
    };
  }
  const hit = CA_COMPANIES[raw.toUpperCase()];
  if (!hit) throw new UnknownCompanyError("CA", id);
  return { cik: hit.cik, ticker: raw.toUpperCase(), fallbackName: hit.name };
}

export async function fetchCaFundamentals(
  id: string,
  options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  const { cik, ticker, fallbackName } = resolveCaCompany(id);
  const facts = await fetchCompanyFactsByCik(cik, options);
  return extractUsFundamentals(facts, {
    companyId: `CIK${cik}`,
    tickerOrNumber: ticker ?? cik,
    name: fallbackName,
    market: "CA",
    source: SOURCE,
  });
}
