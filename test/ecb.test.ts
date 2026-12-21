import assert from "node:assert/strict";
import test from "node:test";
import {
  ECB_FX_SOURCE,
  getFxRate,
  parseEcbCsv,
} from "../src/index.js";

const HEADER =
  "KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE,OBS_STATUS,UNIT";

function csv(currency: string, rows: [string, number][]): string {
  const lines = [HEADER];
  for (const [date, value] of rows) {
    lines.push(
      `EXR.D.${currency}.EUR.SP00.A,D,${currency},EUR,SP00,A,${date},${value},A,EUR`,
    );
  }
  return lines.join("\r\n");
}

function mockFetch(byCurrency: Record<string, string>): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    const currency = Object.keys(byCurrency).find((code) =>
      url.includes(`/D.${code}.EUR.SP00.A`),
    );
    if (!currency) return new Response("not found", { status: 404 });
    return new Response(byCurrency[currency], {
      status: 200,
      headers: { "content-type": "text/csv" },
    });
  }) as typeof fetch;
}

test("ECB CSV parser reads dates and values", () => {
  const rows = parseEcbCsv(csv("USD", [["2026-12-18", 1.0721], ["2026-12-21", 1.0707]]));
  assert.deepEqual(rows, [
    { date: "2026-12-18", value: 1.0721 },
    { date: "2026-12-21", value: 1.0707 },
  ]);
  assert.deepEqual(parseEcbCsv(""), []);
  assert.deepEqual(parseEcbCsv("a,b\r\n1,2"), []);
});

test("getFxRate derives EUR, inverse and cross rates on the latest common date", async () => {
  const options = {
    fetch: mockFetch({
      USD: csv("USD", [["2026-12-18", 1.0721], ["2026-12-21", 1.0707]]),
      GBP: csv("GBP", [["2026-12-18", 0.8365], ["2026-12-21", 0.84]]),
    }),
  };

  const eurUsd = await getFxRate("EUR", "USD", options);
  assert.equal(eurUsd.base, "EUR");
  assert.equal(eurUsd.quote, "USD");
  assert.equal(eurUsd.date, "2026-12-21");
  assert.equal(eurUsd.rate, 1.0707);
  assert.equal(eurUsd.source, ECB_FX_SOURCE);

  const usdEur = await getFxRate("USD", "EUR", options);
  assert.equal(usdEur.date, "2026-12-21");
  assert.ok(Math.abs(usdEur.rate - 1 / 1.0707) < 1e-12);

  const gbpUsd = await getFxRate("GBP", "USD", options);
  assert.equal(gbpUsd.date, "2026-12-21");
  assert.ok(Math.abs(gbpUsd.rate - 1.0707 / 0.84) < 1e-12);

  await assert.rejects(getFxRate("USD", "USD", options), /must differ/);
  await assert.rejects(getFxRate("US", "EUR", options), /ISO 4217/);
});

test("getFxRate uses the latest date present in both series", async () => {
  const options = {
    fetch: mockFetch({
      USD: csv("USD", [["2026-12-18", 1.07], ["2026-12-21", 1.08]]),
      GBP: csv("GBP", [["2026-12-17", 0.84], ["2026-12-18", 0.85]]),
    }),
  };
  const rate = await getFxRate("GBP", "USD", options);
  assert.equal(rate.date, "2026-12-18");
  assert.ok(Math.abs(rate.rate - 1.07 / 0.85) < 1e-12);
});

test("ECB live: EUR/USD and GBP/USD reference rates", async (t) => {
  if (process.env.QUALO_SKIP_LIVE === "1") {
    t.skip("QUALO_SKIP_LIVE=1");
    return;
  }
  const eurUsd = await getFxRate("EUR", "USD");
  assert.ok(eurUsd.rate > 0.5 && eurUsd.rate < 2);
  assert.match(eurUsd.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(eurUsd.source, ECB_FX_SOURCE);

  const gbpUsd = await getFxRate("GBP", "USD");
  assert.ok(gbpUsd.rate > 0.5 && gbpUsd.rate < 3);
  assert.match(gbpUsd.date, /^\d{4}-\d{2}-\d{2}$/);
});
