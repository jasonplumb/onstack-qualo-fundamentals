import assert from "node:assert/strict";
import test from "node:test";
import {
  DIRECTORY,
  DIRECTORY_MARKETS,
  listMarketTickers,
  listTickersByMarket,
  lookupCompany,
  searchCompanies,
} from "../src/index.js";

test("directory lookup finds companies by ticker and by company name", () => {
  const apple = lookupCompany("AAPL");
  assert.deepEqual(apple, {
    ticker: "AAPL",
    market: "US",
    exchange: "NASDAQ",
    country: "US",
    name: "Apple Inc.",
    company_id: "CIK0000320193",
  });

  const tesco = lookupCompany("tesco");
  assert.equal(tesco?.ticker, "TSCO");
  assert.equal(tesco?.market, "UK");
  assert.equal(tesco?.country, "GB");
  assert.equal(tesco?.company_id, "00445790");

  const tsmc = lookupCompany("taiwan semiconductor");
  assert.equal(tsmc?.ticker, "2330");
  assert.equal(tsmc?.market, "TW");
  assert.equal(tsmc?.country, "TW");

  const petrobras = lookupCompany("petrobras");
  assert.equal(petrobras?.market, "BR");
  assert.equal(petrobras?.exchange, "B3");
  assert.equal(petrobras?.company_id, "33000167000101");

  const toyota = lookupCompany("toyota");
  assert.equal(toyota?.ticker, "7203");
  assert.equal(toyota?.market, "JP");
  assert.equal(toyota?.company_id, "E02144");

  // India: NSE symbol and BSE code share the ISIN as company_id.
  const relianceNse = lookupCompany("RELIANCE", { market: "IN" });
  assert.equal(relianceNse?.exchange, "National Stock Exchange of India");
  assert.equal(relianceNse?.company_id, "INE002A01018");
  const relianceBse = lookupCompany("500325", { market: "IN" });
  assert.equal(relianceBse?.exchange, "BSE");
  assert.equal(relianceBse?.company_id, "INE002A01018");

  // Korea: 6-digit code with English name and Korean local name.
  const samsung = lookupCompany("005930", { market: "KR" });
  assert.equal(samsung?.market, "KR");
  assert.equal(samsung?.exchange, "KRX KOSPI Market");
  assert.equal(samsung?.name, "Samsung Electronics Co., Ltd.");
  assert.equal(samsung?.local_name, "삼성전자(주)");
  assert.equal(samsung?.company_id, "005930");

  // Canonical id lookup also works.
  assert.equal(lookupCompany("724500Y6DUVHQD6OXN27")?.ticker, "ASML");
  assert.equal(lookupCompany("923609016")?.ticker, "EQNR");
  assert.equal(lookupCompany("not-a-real-company"), null);
});

test("directory search ranks ticker matches first and accepts a market filter", () => {
  const hits = searchCompanies("asml");
  assert.ok(hits.length >= 2);
  assert.ok(hits.every((entry) => entry.ticker === "ASML"));
  const markets = new Set(hits.map((entry) => entry.market));
  assert.ok(markets.has("EU"));
  assert.ok(markets.has("NL"));

  const nlOnly = searchCompanies("asml", { market: "NL" });
  assert.equal(nlOnly.length, 1);
  assert.equal(nlOnly[0].exchange, "Euronext Amsterdam");

  const banks = searchCompanies("bank", { market: "CA" });
  assert.ok(banks.some((entry) => entry.ticker === "RY"));
  assert.ok(banks.every((entry) => entry.market === "CA"));

  assert.deepEqual(searchCompanies("   "), []);
  assert.throws(
    () => searchCompanies("apple", { market: "XX" }),
    /Unsupported directory market/,
  );
});

test("directory lists all tickers per market for every covered market", () => {
  const all = listTickersByMarket();
  assert.deepEqual(Object.keys(all).sort(), [...DIRECTORY_MARKETS].sort());
  for (const market of DIRECTORY_MARKETS) {
    const entries = all[market];
    assert.ok(entries.length > 0, `expected tickers for ${market}`);
    const tickers = entries.map((entry) => entry.ticker);
    assert.deepEqual(tickers, [...tickers].sort());
    for (const entry of entries) {
      assert.equal(entry.market, market);
      assert.ok(entry.ticker.trim().length > 0);
      assert.ok(entry.company_id.trim().length > 0);
      assert.ok(entry.name.trim().length > 0);
      assert.ok(entry.country.trim().length > 0);
      assert.ok(entry.exchange.trim().length > 0);
    }
  }
  const jp = listMarketTickers("jp");
  assert.ok(jp.some((entry) => entry.ticker === "7203"));
  assert.ok(jp.every((entry) => entry.exchange === "Tokyo Stock Exchange"));
  const kr = listMarketTickers("KR");
  assert.ok(kr.some((entry) => entry.ticker === "005930"));
  assert.ok(kr.some((entry) => entry.exchange === "KRX KOSDAQ Market"));
  assert.ok(kr.every((entry) => /^\d{6}$/.test(entry.ticker)));
  assert.ok(kr.every((entry) => entry.country === "KR" && entry.local_name));
  const ind = listMarketTickers("IN");
  assert.ok(ind.some((entry) => entry.ticker === "RELIANCE"));
  assert.ok(ind.some((entry) => entry.ticker === "500325"));
  assert.throws(() => listMarketTickers(""), /Market is required/);
  assert.throws(() => listMarketTickers("ZZ"), /Unsupported directory market/);
  assert.equal(
    DIRECTORY.length,
    DIRECTORY_MARKETS.reduce(
      (sum, market) => sum + listMarketTickers(market).length,
      0,
    ),
  );
});
