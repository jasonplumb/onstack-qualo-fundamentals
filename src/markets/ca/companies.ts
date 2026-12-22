/**
 * Starter Canadian tickers mapped to the SEC CIK used for their Form 40-F
 * annual report. Canadian companies that list in the US file 40-F with the
 * SEC, and those filings are free public XBRL on SEC EDGAR.
 *
 * This covers 40-F filers only. Companies that do not file with the SEC are
 * not covered (SEDAR+ has no free API and bans automated storage).
 */
export const CA_COMPANIES: Record<string, { cik: string; name: string }> = {
  SHOP: { cik: "0001594805", name: "SHOPIFY INC." },
  ABX: { cik: "0000756894", name: "BARRICK MINING CORP" },
  NTR: { cik: "0001725964", name: "Nutrien Ltd." },
  CNQ: { cik: "0001017413", name: "CANADIAN NATURAL RESOURCES Ltd" },
  ENB: { cik: "0000895728", name: "ENBRIDGE INC" },
  RY: { cik: "0001000275", name: "ROYAL BANK OF CANADA" },
  TD: { cik: "0000947263", name: "TORONTO DOMINION BANK" },
  BCE: { cik: "0000718940", name: "BCE INC" },
  CP: { cik: "0000016875", name: "CANADIAN PACIFIC KANSAS CITY LTD" },
  TRI: { cik: "0001075124", name: "THOMSON REUTERS CORP" },
  AEM: { cik: "0000002809", name: "AGNICO EAGLE MINES LTD" },
  TECK: { cik: "0000886986", name: "TECK RESOURCES LTD" },
  MFC: { cik: "0001086888", name: "MANULIFE FINANCIAL CORP" },
  SLF: { cik: "0001097362", name: "SUN LIFE FINANCIAL INC" },
  MGA: { cik: "0000749098", name: "MAGNA INTERNATIONAL INC" },
  SU: { cik: "0000311337", name: "SUNCOR ENERGY INC" },
  IMO: { cik: "0000049938", name: "IMPERIAL OIL LTD" },
  WCN: { cik: "0001318220", name: "Waste Connections, Inc." },
  QSR: { cik: "0001618756", name: "Restaurant Brands International Inc." },
};
