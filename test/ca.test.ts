import assert from "node:assert/strict";
import test from "node:test";
import {
  extractUsFundamentals,
  getFundamentals,
  resolveCaCompany,
  type CompanyFacts,
} from "../src/index.js";

/** Saved sample from Barrick Mining Corp Form 40-F (IFRS taxonomy). */
const BARRICK_SAMPLE: CompanyFacts = {
  cik: 756894,
  entityName: "BARRICK MINING CORP",
  facts: {
    "ifrs-full": {
      Revenue: {
        units: {
          USD: [
            {
              start: "2024-01-01",
              end: "2024-12-31",
              val: 12_922_000_000,
              accn: "0000756894-25-000010",
              fy: 2024,
              fp: "FY",
              form: "40-F",
              filed: "2025-03-28",
            },
            {
              start: "2025-01-01",
              end: "2025-12-31",
              val: 16_956_000_000,
              accn: "0000756894-26-000010",
              fy: 2025,
              fp: "FY",
              form: "40-F",
              filed: "2026-03-27",
            },
          ],
        },
      },
      ProfitLoss: {
        units: {
          USD: [
            {
              start: "2025-01-01",
              end: "2025-12-31",
              val: 3_200_000_000,
              accn: "0000756894-26-000010",
              fy: 2025,
              fp: "FY",
              form: "40-F",
              filed: "2026-03-27",
            },
          ],
        },
      },
      Assets: {
        units: {
          USD: [
            {
              end: "2025-12-31",
              val: 48_000_000_000,
              accn: "0000756894-26-000010",
              fy: 2025,
              fp: "FY",
              form: "40-F",
              filed: "2026-03-27",
            },
          ],
        },
      },
      Equity: {
        units: {
          USD: [
            {
              end: "2025-12-31",
              val: 25_000_000_000,
              accn: "0000756894-26-000010",
              fy: 2025,
              fp: "FY",
              form: "40-F",
              filed: "2026-03-27",
            },
          ],
        },
      },
    },
  },
};

test("CA extraction reads IFRS taxonomy from a 40-F companyfacts sample", () => {
  const rows = extractUsFundamentals(BARRICK_SAMPLE, {
    companyId: "CIK0000756894",
    tickerOrNumber: "ABX",
    name: "BARRICK MINING CORP",
    market: "CA",
    source: "SEC XBRL companyfacts (Form 40-F)",
  });
  const find = (metric: string, year: number) =>
    rows.find((row) => row.metric === metric && row.fiscal_year === year);

  assert.equal(find("revenue", 2025)?.value, 16_956_000_000);
  assert.equal(find("revenue", 2025)?.market, "CA");
  assert.equal(find("revenue", 2025)?.currency, "USD");
  assert.equal(find("net_income", 2025)?.value, 3_200_000_000);
  assert.equal(find("assets", 2025)?.value, 48_000_000_000);
  assert.equal(find("equity", 2025)?.value, 25_000_000_000);
  assert.equal(find("revenue", 2025)?.source, "SEC XBRL companyfacts (Form 40-F)");
  assert.equal(find("revenue", 2025)?.period_end, "2025-12-31");
});

test("CA resolution covers starter tickers and CIKs", () => {
  assert.equal(resolveCaCompany("ABX").cik, "0000756894");
  assert.equal(resolveCaCompany("RY").cik, "0001000275");
  assert.equal(resolveCaCompany("0001000275").cik, "0001000275");
  assert.throws(() => resolveCaCompany("NOPE"), /No CA company mapping/);
});

for (const ticker of ["RY", "ABX"]) {
  test(`CA live: ${ticker} from SEC 40-F companyfacts`, async (t) => {
    if (!process.env.SEC_USER_AGENT) {
      t.skip("SEC_USER_AGENT is not set");
      return;
    }
    if (process.env.QUALO_SKIP_LIVE === "1") {
      t.skip("QUALO_SKIP_LIVE=1");
      return;
    }
    const rows = await getFundamentals("CA", ticker);
    assert.ok(rows.some((row) => row.metric === "revenue"));
    assert.ok(rows.some((row) => row.metric === "net_income"));
    assert.ok(rows.every((row) => row.market === "CA"));
  });
}
