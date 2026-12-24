/**
 * Starter US tickers for the searchable company directory. The US adapter
 * itself resolves any ticker through the SEC company_tickers.json file; this
 * list gives the directory a static set of well-known companies with CIKs
 * and primary exchange labels.
 */
export const US_COMPANIES: Record<
  string,
  { cik: string; name: string; exchange: string }
> = {
  AAPL: { cik: "0000320193", name: "Apple Inc.", exchange: "NASDAQ" },
  MSFT: { cik: "0000789019", name: "Microsoft Corporation", exchange: "NASDAQ" },
  GOOGL: { cik: "0001652044", name: "Alphabet Inc.", exchange: "NASDAQ" },
  AMZN: { cik: "0001018724", name: "Amazon.com, Inc.", exchange: "NASDAQ" },
  NVDA: { cik: "0001045810", name: "NVIDIA Corporation", exchange: "NASDAQ" },
  META: { cik: "0001326801", name: "Meta Platforms, Inc.", exchange: "NASDAQ" },
  TSLA: { cik: "0001318605", name: "Tesla, Inc.", exchange: "NASDAQ" },
  KO: { cik: "0000021344", name: "The Coca-Cola Company", exchange: "NYSE" },
  JPM: { cik: "0000019617", name: "JPMorgan Chase & Co.", exchange: "NYSE" },
  V: { cik: "0001403161", name: "Visa Inc.", exchange: "NYSE" },
  XOM: { cik: "0000034088", name: "Exxon Mobil Corporation", exchange: "NYSE" },
  JNJ: { cik: "0000200406", name: "Johnson & Johnson", exchange: "NYSE" },
  WMT: { cik: "0000104169", name: "Walmart Inc.", exchange: "NYSE" },
  DIS: { cik: "0001744489", name: "The Walt Disney Company", exchange: "NYSE" },
  INTC: { cik: "0000050863", name: "Intel Corporation", exchange: "NASDAQ" },
  ORCL: { cik: "0001341439", name: "Oracle Corporation", exchange: "NYSE" },
};
