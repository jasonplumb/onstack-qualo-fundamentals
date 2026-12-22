import assert from "node:assert/strict";
import test from "node:test";
import {
  EU_COMPANIES,
  getFundamentals,
  parseEsefPeriod,
  resolveEuCompany,
} from "../src/index.js";

test("ESEF period conversion turns end-exclusive OIM dates into filed dates", () => {
  assert.deepEqual(
    parseEsefPeriod("2025-02-23T00:00:00/2026-03-01T00:00:00"),
    { start: "2025-02-23", end: "2026-02-28" },
  );
  assert.deepEqual(parseEsefPeriod("2026-01-01T00:00:00"), {
    start: null,
    end: "2025-12-31",
  });
  assert.equal(parseEsefPeriod("not-a-date"), null);
});

test("EU resolution covers starter tickers and LEIs", () => {
  assert.equal(resolveEuCompany("ASML").lei, EU_COMPANIES.ASML.lei);
  assert.equal(resolveEuCompany("novo-b").lei, "549300DAQ1CVT6CXN342");
  assert.equal(
    resolveEuCompany("724500Y6DUVHQD6OXN27").lei,
    "724500Y6DUVHQD6OXN27",
  );
  assert.throws(() => resolveEuCompany("NOPE"), /No EU company mapping/);
});

test("EU live: ASML annual figures from ESEF index", async (t) => {
  if (process.env.QUALO_SKIP_LIVE === "1") {
    t.skip("QUALO_SKIP_LIVE=1");
    return;
  }
  if (process.env.QUALO_LIVE_ESEF !== "1") {
    t.skip("Set QUALO_LIVE_ESEF=1 to run the slow filings.xbrl.org check");
    return;
  }
  const rows = await getFundamentals("EU", "ASML");
  assert.ok(rows.some((row) => row.metric === "revenue"));
  assert.ok(rows.some((row) => row.metric === "net_income"));
});
