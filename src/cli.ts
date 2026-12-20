#!/usr/bin/env node
import { getFundamentals, isSupportedMarket, METRICS } from "./index.js";

function usage(): void {
  console.error(
    [
      "Usage: qualo-fundamentals <market> <ticker-or-number> [--json]",
      "",
      "Examples:",
      "  qualo-fundamentals US AAPL",
      "  qualo-fundamentals US 0000320193 --json",
      "  qualo-fundamentals UK TSCO",
      "  qualo-fundamentals UK 00445790",
      "",
      "Environment:",
      "  SEC_USER_AGENT           Required for US. Must carry a contact email.",
      "  COMPANIES_HOUSE_API_KEY  Required for UK. Free key from Companies House.",
    ].join("\n"),
  );
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const rest = args.filter((arg) => arg !== "--json");
  if (rest.length !== 2 || rest.some((arg) => arg === "-h" || arg === "--help")) {
    usage();
    process.exit(rest.length === 2 ? 0 : 2);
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
    console.log(
      ["metric", "fiscal_year", "period_end", "value", "currency"]
        .map((heading) => heading.padEnd(heading === "metric" ? 12 : 12))
        .join(" "),
    );
    for (const metric of METRICS) {
      const metricRows = rows
        .filter((row) => row.metric === metric)
        .sort((a, b) => a.fiscal_year - b.fiscal_year);
      for (const row of metricRows) {
        console.log(
          [
            row.metric.padEnd(12),
            String(row.fiscal_year).padEnd(12),
            row.period_end.padEnd(12),
            row.value.toLocaleString("en-US").padEnd(20),
            row.currency,
          ].join(" "),
        );
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Error: ${message}`);
    process.exit(1);
  }
}

void main();
