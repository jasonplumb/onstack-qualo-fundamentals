import assert from "node:assert/strict";
import test from "node:test";
import {
  extractTwseDividends,
  extractTwseQuote,
  getDividends,
  getPrice,
  parseTwseDate,
  TWSE_DIVIDEND_SOURCE,
  TWSE_PRICE_SOURCE,
  type TwseRow,
} from "../src/index.js";

const PRICE_ROWS: TwseRow[] = [
  {
    Date: "1151218",
    Code: "2330",
    Name: "台積電",
    TradeVolume: "54350348",
    TradeValue: "115684916275",
    OpeningPrice: "2155.00",
    HighestPrice: "2165.00",
    LowestPrice: "2105.00",
    ClosingPrice: "2125.00",
    Change: "35.0000",
    Transaction: "79314",
  },
  {
    Date: "1151218",
    Code: "00400A",
    Name: "主動國泰動能高息",
    TradeVolume: "24346277",
    TradeValue: "269654668",
    OpeningPrice: "11.32",
    HighestPrice: "11.37",
    LowestPrice: "10.75",
    ClosingPrice: "10.87",
    Change: "-0.1800",
    Transaction: "4329",
  },
];

const DIVIDEND_ROWS: TwseRow[] = [
  {
    出表日期: "1151220",
    公司代號: "2330",
    公司名稱: "台積電",
    "股利年度": "115",
    "股利所屬年(季)度": "第3季",
    股利所屬期間: "1150701~1150930",
    期別: "1",
    "股東配發-盈餘分配之現金股利(元/股)": "9.00000000",
    "股東配發-資本公積發放之現金(元/股)": "0.0",
    "股東配發-法定盈餘公積發放之現金(元/股)": "0.0",
    "股東配發-股東配發之現金(股利)總金額(元)": "233391284730",
    "股東配發-盈餘轉增資配股(元/股)": "0.0",
    "股東配發-法定盈餘公積轉增資配股(元/股)": "0.0",
    "股東配發-資本公積轉增資配股(元/股)": "0.0",
  },
  {
    // Zero distribution row must be dropped.
    公司代號: "2330",
    公司名稱: "台積電",
    "股利年度": "114",
    "股利所屬年(季)度": "年度",
    股利所屬期間: "1140101~1141231",
    "股東配發-盈餘分配之現金股利(元/股)": "0.0",
    "股東配發-法定盈餘公積發放之現金(元/股)": "0.0",
    "股東配發-資本公積發放之現金(元/股)": "0.0",
  },
  {
    公司代號: "1101",
    公司名稱: "台泥",
    "股利年度": "114",
    "股利所屬年(季)度": "年度",
    股利所屬期間: "1140101~1141231",
    "股東配發-盈餘分配之現金股利(元/股)": "0.0",
    "股東配發-資本公積發放之現金(元/股)": "0.80000000",
    "股東配發-股東配發之現金(股利)總金額(元)": "5994545394",
  },
];

test("TWSE ROC dates convert to ISO dates", () => {
  assert.equal(parseTwseDate("1151218"), "2026-12-18");
  assert.equal(parseTwseDate("115/12/18"), "2026-12-18");
  assert.equal(parseTwseDate(""), null);
  assert.equal(parseTwseDate("bad"), null);
});

test("TWSE price row maps to an end-of-day quote", () => {
  const quote = extractTwseQuote(PRICE_ROWS, "2330");
  assert.ok(quote);
  assert.deepEqual(
    {
      market: quote.market,
      ticker_or_number: quote.ticker_or_number,
      name: quote.name,
      date: quote.date,
      open: quote.open,
      high: quote.high,
      low: quote.low,
      close: quote.close,
      volume: quote.volume,
      turnover: quote.turnover,
      currency: quote.currency,
      source: quote.source,
    },
    {
      market: "TW",
      ticker_or_number: "2330",
      name: "台積電",
      date: "2026-12-18",
      open: 2155,
      high: 2165,
      low: 2105,
      close: 2125,
      volume: 54_350_348,
      turnover: 115_684_916_275,
      currency: "TWD",
      source: TWSE_PRICE_SOURCE,
    },
  );
  // Codes are matched without case sensitivity, for ETF codes like 00400A.
  assert.equal(extractTwseQuote(PRICE_ROWS, "00400a")?.close, 10.87);
  assert.equal(extractTwseQuote(PRICE_ROWS, "9999"), null);
});

test("TWSE dividends sum cash and stock fields per period", () => {
  const rows = extractTwseDividends(DIVIDEND_ROWS, "2330");
  assert.equal(rows.length, 1);
  const row = rows[0];
  assert.deepEqual(
    {
      market: row.market,
      ticker_or_number: row.ticker_or_number,
      name: row.name,
      fiscal_year: row.fiscal_year,
      period_label: row.period_label,
      period_start: row.period_start,
      period_end: row.period_end,
      cash_dividend_per_share: row.cash_dividend_per_share,
      stock_dividend_per_share: row.stock_dividend_per_share,
      cash_dividend_total: row.cash_dividend_total,
      currency: row.currency,
      source: row.source,
    },
    {
      market: "TW",
      ticker_or_number: "2330",
      name: "台積電",
      fiscal_year: 2026,
      period_label: "第3季",
      period_start: "2026-07-01",
      period_end: "2026-09-30",
      cash_dividend_per_share: 9,
      stock_dividend_per_share: 0,
      cash_dividend_total: 233_391_284_730,
      currency: "TWD",
      source: TWSE_DIVIDEND_SOURCE,
    },
  );
  // Capital-reserve cash dividend is added to the per-share cash amount.
  const tccc = extractTwseDividends(DIVIDEND_ROWS, "1101");
  assert.equal(tccc[0].cash_dividend_per_share, 0.8);
});

function mockFetch(routes: Record<string, unknown>): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    const match = Object.keys(routes).find((part) => url.includes(part));
    if (!match) return new Response("not found", { status: 404 });
    return new Response(JSON.stringify(routes[match]), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
}

test("getPrice and getDividends read mocked OpenAPI responses", async () => {
  const options = {
    fetch: mockFetch({
      "STOCK_DAY_ALL": PRICE_ROWS,
      "t187ap45_L": DIVIDEND_ROWS,
    }),
  };
  const quote = await getPrice("TW", "2330", options);
  assert.equal(quote.close, 2125);
  const dividends = await getDividends("TW", "2330", options);
  assert.equal(dividends.length, 1);
  assert.equal(dividends[0].cash_dividend_per_share, 9);
  // A valid code with no distribution returns an empty list, not an error.
  assert.deepEqual(await getDividends("TW", "9999", options), []);
  await assert.rejects(
    getPrice("TW", "9999", options),
    /No TW company mapping/,
  );
  await assert.rejects(
    getPrice("US", "AAPL", options),
    /Unsupported price market/,
  );
});

test("TWSE live: TSMC 2330 latest price and dividends", async (t) => {
  if (process.env.QUALO_SKIP_LIVE === "1") {
    t.skip("QUALO_SKIP_LIVE=1");
    return;
  }
  const quote = await getPrice("TW", "2330");
  assert.equal(quote.ticker_or_number, "2330");
  assert.equal(quote.currency, "TWD");
  assert.ok(quote.close > 0);
  assert.match(quote.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(quote.source, TWSE_PRICE_SOURCE);

  const dividends = await getDividends("TW", "2330");
  assert.ok(dividends.length > 0, "expected TSMC dividends");
  assert.ok(dividends.some((row) => row.cash_dividend_per_share > 0));
  assert.equal(dividends[0].currency, "TWD");
});
