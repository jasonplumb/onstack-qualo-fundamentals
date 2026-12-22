/**
 * Starter EU/EEA tickers mapped to Legal Entity Identifiers (LEI), the key
 * used by the ESEF annual report index (filings.xbrl.org).
 *
 * Tickers differ by exchange and broker. Any 20-character LEI also works with
 * getFundamentals("EU", "<LEI>"). LEIs below were checked against GLEIF and a
 * filing was confirmed on filings.xbrl.org on 2026-12-22.
 */
export const EU_COMPANIES: Record<
  string,
  { lei: string; name: string; country: string }
> = {
  OR: { lei: "529900JI1GG6F7RKVI53", name: "L'OREAL", country: "FR" },
  BNP: { lei: "R0MUWSFPU8MPRO8K5P83", name: "BNP PARIBAS", country: "FR" },
  ASML: { lei: "724500Y6DUVHQD6OXN27", name: "ASML Holding N.V.", country: "NL" },
  AIR: { lei: "MINO79WLOO247M1IL051", name: "AIRBUS SE", country: "NL" },
  INGA: { lei: "549300NYKK9MWM7GGW15", name: "ING GROEP N.V.", country: "NL" },
  HEIA: { lei: "724500K5PTPSST86UQ23", name: "Heineken N.V.", country: "NL" },
  ADYEN: { lei: "724500973ODKK3IFQ447", name: "Adyen N.V.", country: "NL" },
  IBE: { lei: "5QK37QC7NWOJ8D7WVQ45", name: "IBERDROLA SA", country: "ES" },
  SAN: { lei: "5493006QMFDDMYWIAM13", name: "BANCO SANTANDER S.A.", country: "ES" },
  ENI: { lei: "BUCRF72VH5RBN7X3VL35", name: "ENI S.P.A.", country: "IT" },
  NOKIA: { lei: "549300A0JPRWG1KI7U06", name: "Nokia Oyj", country: "FI" },
  ABI: { lei: "5493008H3828EMEXB082", name: "ANHEUSER-BUSCH INBEV", country: "BE" },
  "NOVO-B": { lei: "549300DAQ1CVT6CXN342", name: "NOVO NORDISK A/S", country: "DK" },
};
