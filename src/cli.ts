#!/usr/bin/env node
import {
  getDividends,
  getFxRate,
  getFundamentals,
  getPrice,
  isSupportedMarket,
  listMarketTickers,
  lookupCompany,
  METRICS,
} from "./index.js";

function usage(): void {
  console.error(
    [
      "Usage:",
      "  qualo-fundamentals <market> <ticker-or-number> [--json]",
      "  qualo-fundamentals price TW <code> [--json]",
      "  qualo-fundamentals dividends TW <code> [--json]",
      "  qualo-fundamentals fx <base> <quote> [--json]",
      "  qualo-fundamentals company <ticker-or-name> [--json]",
      "  qualo-fundamentals tickers <market> [--json]",
      "",
      "Examples:",
      "  qualo-fundamentals US AAPL",
      "  qualo-fundamentals US 0000320193 --json",
      "  qualo-fundamentals UK TSCO",
      "  qualo-fundamentals UK 00445790",
      "  qualo-fundamentals NO EQNR",
      "  qualo-fundamentals NO 923609016",
      "  qualo-fundamentals EU ASML",
      "  qualo-fundamentals EU 724500Y6DUVHQD6OXN27",
      "  qualo-fundamentals CA RY",
      "  qualo-fundamentals CA 0001000275",
      "  qualo-fundamentals BR PETR4",
      "  qualo-fundamentals BR 33.000.167/0001-01",
      "  qualo-fundamentals JP 7203",
      "  qualo-fundamentals JP E02144",
      "  qualo-fundamentals NL ASML",
      "  qualo-fundamentals NL 17085815",
      "  qualo-fundamentals IN RELIANCE",
      "  qualo-fundamentals IN 500325",
      "  qualo-fundamentals KR 005930",
      "  qualo-fundamentals KR 00126380",
      "  qualo-fundamentals price TW 2330",
      "  qualo-fundamentals dividends TW 2330",
      "  qualo-fundamentals fx EUR USD",
      "  qualo-fundamentals company tesla",
      "  qualo-fundamentals tickers JP",
      "",
      "Environment:",
      "  SEC_USER_AGENT           Required for US and CA. Must carry a contact email.",
      "  COMPANIES_HOUSE_API_KEY  Required for UK. Free key from Companies House.",
      "  EDINET_API_KEY           Required for JP. Free key from the FSA EDINET site.",
      "  DART_API_KEY             Required for KR. Free key from OpenDART (opendart.fss.or.kr).",
      "  (NO, EU, BR, NL, IN, TW and FX need no key.",
      "  IN returns no results rows: no free official results source.)",
    ].join("\n"),
  );
}

function exitWithError(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Error: ${message}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const rest = args.filter((arg) => arg !== "--json");
  if (rest.some((arg) => arg === "-h" || arg === "--help") || rest.length === 0) {
    usage();
    process.exit(rest.length === 0 ? 2 : 0);
  }

  const command = rest[0].toLowerCase();

  if (command === "price" || command === "dividends") {
    if (rest.length !== 3) {
      usage();
      process.exit(2);
    }
    const [, market, id] = rest;
    try {
      if (command === "price") {
        const quote = await getPrice(market, id);
        if (json) {
          console.log(JSON.stringify(quote, null, 2));
          return;
        }
        console.log(`${quote.name} (${quote.ticker_or_number}) — ${quote.date}`);
        console.log(
          `open ${quote.open} high ${quote.high} low ${quote.low} close ${quote.close} ${quote.currency}`,
        );
        console.log(
          `volume ${quote.volume.toLocaleString("en-US")} turnover ${quote.turnover.toLocaleString("en-US")} — ${quote.source}`,
        );
        return;
      }
      const rows = await getDividends(market, id);
      if (json) {
        console.log(JSON.stringify(rows, null, 2));
        return;
      }
      if (rows.length === 0) {
        console.log(`No dividends returned for ${market} ${id}.`);
        return;
      }
      console.log(`${rows[0].name} (${rows[0].ticker_or_number}) — ${rows[0].source}`);
      console.log("");
      for (const row of rows) {
        const range = `${row.period_start ?? "?"}..${row.period_end ?? "?"}`;
        console.log(
          `${row.fiscal_year}  ${row.period_label.padEnd(6)} ${range.padEnd(24)} cash/share ${row.cash_dividend_per_share}  stock/share ${row.stock_dividend_per_share}  ${row.currency}`,
        );
      }
      return;
    } catch (error) {
      exitWithError(error);
    }
  }

  if (command === "company") {
    if (rest.length !== 2) {
      usage();
      process.exit(2);
    }
    const hit = lookupCompany(rest[1]);
    if (!hit) {
      console.log(`No company found for "${rest[1]}".`);
      return;
    }
    if (json) {
      console.log(JSON.stringify(hit, null, 2));
      return;
    }
    console.log(
      `${hit.name} (${hit.ticker}) — ${hit.exchange}, ${hit.country} — market ${hit.market} — id ${hit.company_id}`,
    );
    return;
  }

  if (command === "tickers") {
    if (rest.length !== 2) {
      usage();
      process.exit(2);
    }
    try {
      const entries = listMarketTickers(rest[1]);
      if (json) {
        console.log(JSON.stringify(entries, null, 2));
        return;
      }
      for (const entry of entries) {
        console.log(
          `${entry.ticker.padEnd(8)} ${entry.name} — ${entry.exchange} — ${entry.company_id}`,
        );
      }
      return;
    } catch (error) {
      exitWithError(error);
    }
  }

  if (command === "fx") {
    if (rest.length !== 3) {
      usage();
      process.exit(2);
    }
    try {
      const rate = await getFxRate(rest[1], rest[2]);
      if (json) {
        console.log(JSON.stringify(rate, null, 2));
        return;
      }
      console.log(
        `1 ${rate.base} = ${rate.rate} ${rate.quote} (${rate.date}) — ${rate.source}`,
      );
      return;
    } catch (error) {
      exitWithError(error);
    }
  }

  if (rest.length !== 2) {
    usage();
    process.exit(2);
  }
  const [market, id] = rest;
  if (!isSupportedMarket(market)) {
    console.error(`Unsupported market "${market}".`);
    usage();
    process.exit(2);
  }

  try {
    const rows = await getFundamentals(market, id);
    if (json) {
      console.log(JSON.stringify(rows, null, 2));
      return;
    }
    if (rows.length === 0) {
      console.log(`No fundamentals returned for ${market} ${id}.`);
      return;
    }
    const first = rows[0];
    console.log(`${first.name} (${first.ticker_or_number}) — ${market} — ${first.source}`);
    console.log("");
    for (const metric of METRICS) {
      const metricRows = rows
        .filter((row) => row.metric === metric)
        .sort((a, b) => a.fiscal_year - b.fiscal_year);
      for (const row of metricRows) {
        console.log(
          [
            row.metric.padEnd(12),
            String(row.fiscal_year).padEnd(6),
            row.period_end.padEnd(12),
            row.value.toLocaleString("en-US").padEnd(20),
            row.currency,
          ].join(" "),
        );
      }
    }
  } catch (error) {
    exitWithError(error);
  }
}

void main();
