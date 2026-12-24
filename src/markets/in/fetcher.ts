import type { Fundamental, FundamentalsOptions } from "../../types.js";
import { resolveInCompany } from "./companies.js";

/**
 * India has no free official source for listed-company financial results
 * that allows commercial display and storage. NSE corporate data is licensed
 * (NSE Data & Analytics); BSE corporate data is sold under a licence with KYC
 * and fees; exchange website endpoints are not licensed for automated reuse
 * and are not scraped by this package; MCA21 financial statements are paid.
 *
 * The adapter therefore validates the company (NSE symbol, BSE code or ISIN)
 * and returns no rows. Callers show "No data" for every metric. No figure is
 * guessed or stubbed.
 */
export const IN_NO_FREE_SOURCE_NOTE =
  "No free official source for Indian listed-company fundamentals allows commercial display and storage (NSE and BSE corporate data are licensed). No rows are returned.";

/**
 * Validate an Indian company id and return no fundamentals rows.
 *
 * Accepts an NSE symbol (for example `RELIANCE`), a BSE scrip code
 * (for example `500325`) or an ISIN (for example `INE002A01018`). An unknown
 * id throws `UnknownCompanyError`.
 */
export async function fetchInFundamentals(
  id: string,
  _options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  resolveInCompany(id);
  return [];
}
