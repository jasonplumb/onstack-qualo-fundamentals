/**
 * Starter UK tickers mapped to Companies House company numbers.
 * Add new entries here, or call getFundamentals("UK", "<company number>").
 *
 * `lei` links the company to its ESEF annual report in the FCA National
 * Storage Mechanism (via the filings.xbrl.org index). It is used only when
 * Companies House holds no readable iXBRL accounts (paper or PDF group
 * accounts, as filed by Tesco and Unilever). LEIs were checked on GLEIF.
 */
export const UK_COMPANIES: Record<
  string,
  { number: string; name: string; lei?: string }
> = {
  TSCO: {
    number: "00445790",
    name: "Tesco PLC",
    lei: "2138002P5RNKC5W2JZ46",
  },
  DGE: {
    number: "00023307",
    name: "Diageo PLC",
    lei: "213800ZVIELEA55JMJ32",
  },
  ULVR: {
    number: "00041424",
    name: "Unilever PLC",
    lei: "549300MKFYEKVRWML317",
  },
  HSBA: {
    number: "00617987",
    name: "HSBC Holdings plc",
    lei: "MLU0ZO3ML4LN2LL2TL39",
  },
  LLOY: {
    number: "SC095000",
    name: "Lloyds Banking Group plc",
    lei: "549300PPXHEU2JF0AM85",
  },
  BA: {
    number: "01470151",
    name: "BAE Systems plc",
    lei: "8SVCSVKSGDWMW2QHOH83",
  },
  AZN: {
    number: "02723534",
    name: "AstraZeneca PLC",
    lei: "PY6ZZQWO2IZFZC3IOL08",
  },
  GSK: {
    number: "03888792",
    name: "GSK plc",
    lei: "5493000HZTVUYLO1D793",
  },
};
