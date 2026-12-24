import { UnknownCompanyError } from "../../types.js";

/**
 * Starter Indian companies listed on both NSE and BSE.
 *
 * Keyed by the NSE symbol. Each company carries its BSE scrip code and its
 * ISIN. NSE symbol and BSE code are two listings of the same company: both
 * directory entries share the ISIN as `company_id`, and
 * getFundamentals("IN", id) accepts the NSE symbol, the BSE code or the ISIN.
 *
 * Symbols, BSE codes, ISINs and names were checked against the NSE listed
 * company list and the BSE scrip master in December 2026.
 *
 * Fundamentals: no free official source for Indian listed-company results
 * allows commercial display and storage (see fetcher.ts). This mapping
 * provides the company profile and directory entries only.
 */
export const IN_COMPANIES: Record<
  string,
  { bse: string; isin: string; name: string }
> = {
  RELIANCE: { bse: "500325", isin: "INE002A01018", name: "Reliance Industries Ltd." },
  TCS: { bse: "532540", isin: "INE467B01029", name: "Tata Consultancy Services Ltd." },
  HDFCBANK: { bse: "500180", isin: "INE040A01034", name: "HDFC Bank Ltd." },
  INFY: { bse: "500209", isin: "INE009A01021", name: "Infosys Ltd." },
  ICICIBANK: { bse: "532174", isin: "INE090A01021", name: "ICICI Bank Ltd." },
  SBIN: { bse: "500112", isin: "INE062A01020", name: "State Bank of India" },
  BHARTIARTL: { bse: "532454", isin: "INE397D01024", name: "Bharti Airtel Ltd." },
  ITC: { bse: "500875", isin: "INE154A01025", name: "ITC Ltd." },
  HINDUNILVR: { bse: "500696", isin: "INE030A01027", name: "Hindustan Unilever Ltd." },
  LT: { bse: "500510", isin: "INE018A01030", name: "Larsen & Toubro Ltd." },
  MARUTI: { bse: "532500", isin: "INE585B01010", name: "Maruti Suzuki India Ltd." },
  ASIANPAINT: { bse: "500820", isin: "INE021A01026", name: "Asian Paints Ltd." },
  AXISBANK: { bse: "532215", isin: "INE238A01034", name: "Axis Bank Ltd." },
  KOTAKBANK: { bse: "500247", isin: "INE237A01036", name: "Kotak Mahindra Bank Ltd." },
  SUNPHARMA: { bse: "524715", isin: "INE044A01036", name: "Sun Pharmaceutical Industries Ltd." },
  BAJFINANCE: { bse: "500034", isin: "INE296A01032", name: "Bajaj Finance Ltd." },
  WIPRO: { bse: "507685", isin: "INE075A01022", name: "Wipro Ltd." },
  TITAN: { bse: "500114", isin: "INE280A01028", name: "Titan Company Ltd." },
  ONGC: { bse: "500312", isin: "INE213A01029", name: "Oil & Natural Gas Corporation Ltd." },
  NTPC: { bse: "532555", isin: "INE733E01010", name: "NTPC Ltd." },
  POWERGRID: { bse: "532898", isin: "INE752E01010", name: "Power Grid Corporation of India Ltd." },
  COALINDIA: { bse: "533278", isin: "INE522F01014", name: "Coal India Ltd." },
  HCLTECH: { bse: "532281", isin: "INE860A01027", name: "HCL Technologies Ltd." },
  NESTLEIND: { bse: "500790", isin: "INE239A01024", name: "Nestle India Ltd." },
  ULTRACEMCO: { bse: "532538", isin: "INE481G01011", name: "UltraTech Cement Ltd." },
  ADANIENT: { bse: "512599", isin: "INE423A01024", name: "Adani Enterprises Ltd." },
};

export interface InCompany {
  /** NSE symbol (for example `RELIANCE`). */
  symbol: string;
  /** BSE scrip code (for example `500325`). */
  bse: string;
  /** 12-character ISIN shared by the NSE and BSE listings. */
  isin: string;
  name: string;
}

/** Resolve an NSE symbol, a BSE scrip code or an ISIN to one Indian company. */
export function resolveInCompany(id: string): InCompany {
  const raw = id.trim().toUpperCase();
  if (!raw) throw new UnknownCompanyError("IN", id);
  const bySymbol = IN_COMPANIES[raw];
  if (bySymbol) return { symbol: raw, ...bySymbol };
  for (const [symbol, item] of Object.entries(IN_COMPANIES)) {
    if (item.bse === raw || item.isin === raw) {
      return { symbol, ...item };
    }
  }
  throw new UnknownCompanyError("IN", id);
}
