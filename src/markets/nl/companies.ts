/**
 * Starter Dutch tickers mapped to KVK (Chamber of Commerce) numbers.
 * KVK numbers were checked against AFM filings and KVK records in
 * December 2026. Any 8-digit KVK number also works with getFundamentals("NL", id).
 */
export const NL_COMPANIES: Record<
  string,
  { kvk: string; name: string; exchange: string }
> = {
  ASML: { kvk: "17085815", name: "ASML Holding N.V.", exchange: "Euronext Amsterdam" },
  INGA: { kvk: "33231073", name: "ING Groep N.V.", exchange: "Euronext Amsterdam" },
  ADYEN: { kvk: "34259528", name: "Adyen N.V.", exchange: "Euronext Amsterdam" },
  HEIA: { kvk: "33011433", name: "Heineken N.V.", exchange: "Euronext Amsterdam" },
  AD: { kvk: "35000363", name: "Koninklijke Ahold Delhaize N.V.", exchange: "Euronext Amsterdam" },
};
