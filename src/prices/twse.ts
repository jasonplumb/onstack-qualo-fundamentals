import { RateLimiter } from "../rateLimit.js";
import {
  UnknownCompanyError,
  UpstreamError,
  cacheInit,
  pickFetch,
  type Dividend,
  type FundamentalsOptions,
  type PriceQuote,
} from "../types.js";

const TWSE_BASE = "https://openapi.twse.com.tw/v1";
export const TWSE_PRICE_URL = `${TWSE_BASE}/exchangeReport/STOCK_DAY_ALL`;
export const TWSE_DIVIDEND_URL = `${TWSE_BASE}/opendata/t187ap45_L`;
export const TWSE_PRICE_SOURCE =
  "Taiwan Stock Exchange OpenAPI STOCK_DAY_ALL";
export const TWSE_DIVIDEND_SOURCE =
  "Taiwan Stock Exchange OpenAPI t187ap45_L";

/**
 * TWSE publishes no numeric rate limit for its OpenAPI. Stay at 4 requests
 * per second. Each dataset updates once a day, after the close.
 */
const twseLimiter = new RateLimiter(250);
const CURRENCY = "TWD";

export type TwseRow = Record<string, string | undefined>;

interface PriceColumns {
  date: string;
  code: string;
  name: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  turnover: string;
}

const PRICE: PriceColumns = {
  date: "Date",
  code: "Code",
  name: "Name",
  open: "OpeningPrice",
  high: "HighestPrice",
  low: "LowestPrice",
  close: "ClosingPrice",
  volume: "TradeVolume",
  turnover: "TradeValue",
};

const DIV = {
  code: "公司代號",
  name: "公司名稱",
  year: "股利年度",
  periodLabel: "股利所屬年(季)度",
  periodRange: "股利所屬期間",
  cashEarnings: "股東配發-盈餘分配之現金股利(元/股)",
  cashReserve: "股東配發-法定盈餘公積發放之現金(元/股)",
  cashCapital: "股東配發-資本公積發放之現金(元/股)",
  cashTotal: "股東配發-股東配發之現金(股利)總金額(元)",
  stockEarnings: "股東配發-盈餘轉增資配股(元/股)",
  stockReserve: "股東配發-法定盈餘公積轉增資配股(元/股)",
  stockCapital: "股東配發-資本公積轉增資配股(元/股)",
} as const;

function toNumber(value: string | undefined): number | null {
  if (value === undefined) return null;
  const text = value.trim().replace(/,/g, "");
  if (!text || text === "-" || text === "--") return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Convert a Taiwan (ROC) date to ISO. Accepts 7-digit dates such as
 * `1151218` and slash dates such as `115/12/18` (year 115 = 2026).
 */
export function parseTwseDate(value: string | undefined): string | null {
  if (!value) return null;
  const text = value.trim();
  let match = /^(\d{2,3})(\d{2})(\d{2})$/.exec(text);
  if (!match) match = /^(\d{2,3})\/(\d{1,2})\/(\d{1,2})$/.exec(text);
  if (!match) return null;
  const year = Number(match[1]) + 1911;
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

/** Parse one STOCK_DAY_ALL row into an end-of-day quote. */
export function parseTwseQuote(row: TwseRow): PriceQuote | null {
  const code = row[PRICE.code]?.trim();
  const name = row[PRICE.name]?.trim();
  const date = parseTwseDate(row[PRICE.date]);
  if (!code || !name || !date) return null;
  const open = toNumber(row[PRICE.open]);
  const high = toNumber(row[PRICE.high]);
  const low = toNumber(row[PRICE.low]);
  const close = toNumber(row[PRICE.close]);
  const volume = toNumber(row[PRICE.volume]);
  const turnover = toNumber(row[PRICE.turnover]);
  if (
    open === null ||
    high === null ||
    low === null ||
    close === null ||
    volume === null ||
    turnover === null
  ) {
    return null;
  }
  return {
    market: "TW",
    ticker_or_number: code,
    name,
    date,
    open,
    high,
    low,
    close,
    volume,
    turnover,
    currency: CURRENCY,
    source: TWSE_PRICE_SOURCE,
  };
}

/** Find one stock in the TWSE STOCK_DAY_ALL rows. */
export function extractTwseQuote(
  rows: TwseRow[],
  code: string,
): PriceQuote | null {
  const wanted = code.trim().toUpperCase();
  const row = rows.find(
    (item) => (item[PRICE.code] ?? "").trim().toUpperCase() === wanted,
  );
  return row ? parseTwseQuote(row) : null;
}

/**
 * Turn TWSE dividend distribution rows into Dividend records for one stock.
 * A company can have several rows per fiscal year (quarterly or interim
 * dividends). Cash and stock per-share amounts are the sum of the earnings,
 * legal-reserve and capital-reserve columns, as filed.
 */
export function extractTwseDividends(
  rows: TwseRow[],
  code: string,
): Dividend[] {
  const wanted = code.trim().toUpperCase();
  const out: Dividend[] = [];
  for (const row of rows) {
    if ((row[DIV.code] ?? "").trim().toUpperCase() !== wanted) continue;
    const name = row[DIV.name]?.trim();
    const rocYear = Number((row[DIV.year] ?? "").trim());
    const range = (row[DIV.periodRange] ?? "").split("~");
    const periodStart = parseTwseDate(range[0]);
    const periodEnd = parseTwseDate(range[1]);
    if (!name || !Number.isFinite(rocYear) || rocYear <= 0) continue;
    const cashParts = [
      toNumber(row[DIV.cashEarnings]),
      toNumber(row[DIV.cashReserve]),
      toNumber(row[DIV.cashCapital]),
    ];
    const stockParts = [
      toNumber(row[DIV.stockEarnings]),
      toNumber(row[DIV.stockReserve]),
      toNumber(row[DIV.stockCapital]),
    ];
    const cash = cashParts.reduce<number>((sum, v) => sum + (v ?? 0), 0);
    const stock = stockParts.reduce<number>((sum, v) => sum + (v ?? 0), 0);
    if (cash <= 0 && stock <= 0) continue;
    const cashTotal = toNumber(row[DIV.cashTotal]);
    out.push({
      market: "TW",
      ticker_or_number: (row[DIV.code] ?? code).trim(),
      name,
      fiscal_year: rocYear + 1911,
      period_label: (row[DIV.periodLabel] ?? "").trim(),
      period_start: periodStart,
      period_end: periodEnd,
      cash_dividend_per_share: Math.round(cash * 1e6) / 1e6,
      stock_dividend_per_share: Math.round(stock * 1e6) / 1e6,
      cash_dividend_total: cashTotal,
      currency: CURRENCY,
      source: TWSE_DIVIDEND_SOURCE,
    });
  }
  out.sort((a, b) =>
    (a.period_start ?? "").localeCompare(b.period_start ?? ""),
  );
  return out;
}

async function twseFetchJson<T>(
  url: string,
  options: FundamentalsOptions | undefined,
): Promise<T> {
  const fetcher = pickFetch(options);
  const init: RequestInit & Record<string, unknown> = {
    headers: { Accept: "application/json" },
    ...cacheInit(options),
  };
  const response = await twseLimiter.run(() => fetcher(url, init));
  if (!response.ok) {
    throw new UpstreamError(
      `TWSE request failed with ${response.status} for ${url}`,
      response.status,
    );
  }
  return (await response.json()) as T;
}

/**
 * Latest end-of-day quote for a Taiwan listed stock or ETF.
 * TWSE OpenAPI publishes the latest trading day only; to build history,
 * store one quote per trading day.
 */
export async function getPrice(
  market: string,
  id: string,
  options?: FundamentalsOptions,
): Promise<PriceQuote> {
  const key = market.trim().toUpperCase();
  if (key !== "TW") {
    throw new Error(`Unsupported price market "${market}". Use one of: TW.`);
  }
  const code = id.trim();
  if (!code) throw new Error("Ticker is required.");
  const rows = await twseFetchJson<TwseRow[]>(TWSE_PRICE_URL, options);
  if (!Array.isArray(rows)) {
    throw new UpstreamError("TWSE returned an unexpected price payload");
  }
  const quote = extractTwseQuote(rows, code);
  if (!quote) throw new UnknownCompanyError("TW", id);
  return quote;
}

/**
 * Dividend distributions for a Taiwan listed stock.
 * Returns an empty list when the stock has no distribution in the dataset.
 */
export async function getDividends(
  market: string,
  id: string,
  options?: FundamentalsOptions,
): Promise<Dividend[]> {
  const key = market.trim().toUpperCase();
  if (key !== "TW") {
    throw new Error(`Unsupported dividend market "${market}". Use one of: TW.`);
  }
  const code = id.trim();
  if (!code) throw new Error("Ticker is required.");
  const rows = await twseFetchJson<TwseRow[]>(
    TWSE_DIVIDEND_URL,
    options,
  );
  if (!Array.isArray(rows)) {
    throw new UpstreamError("TWSE returned an unexpected dividend payload");
  }
  return extractTwseDividends(rows, code);
}
