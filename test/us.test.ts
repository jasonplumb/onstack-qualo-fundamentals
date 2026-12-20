import assert from "node:assert/strict";
import test from "node:test";
import {
  extractUsFundamentals,
  getFundamentals,
  type CompanyFacts,
  type Fundamental,
} from "../src/index.js";

test("US extraction picks by period and filing across revenue tags", () => {
  const facts: CompanyFacts = {
    entityName: "Example Inc.",
    facts: {
      "us-gaap": {
        Revenues: {
          units: {
            USD: [
              {
                start: "2023-01-01",
                end: "2023-12-31",
                val: 900,
                accn: "old",
                fy: 2023,
                fp: "FY",
                form: "10-K",
                filed: "2024-02-01",
              },
              {
                start: "2024-01-01",
                end: "2024-12-31",
                val: 1000,
                accn: "old2",
                fy: 2024,
                fp: "FY",
                form: "10-K",
                filed: "2025-02-01",
              },
            ],
          },
        },
        RevenueFromContractWithCustomerExcludingAssessedTax: {
          units: {
            USD: [
              {
                start: "2024-01-01",
                end: "2024-12-31",
                val: 1050,
                accn: "new2",
                fy: 2024,
                fp: "FY",
                form: "10-K",
                filed: "2025-02-01",
              },
              {
                start: "2025-01-01",
                end: "2025-12-31",
                val: 1100,
                accn: "new3",
                fy: 2025,
                fp: "FY",
                form: "10-K",
                filed: "2026-02-01",
              },
              // Quarterly duration must be ignored.
              {
                start: "2025-10-01",
                end: "2025-12-31",
                val: 300,
                accn: "q",
                fy: 2025,
                fp: "Q4",
                form: "10-K",
                filed: "2026-02-01",
              },
            ],
          },
        },
        NetIncomeLoss: {
          units: {
            USD: [
              {
                start: "2025-01-01",
                end: "2025-12-31",
                val: 220,
                accn: "new3",
                fy: 2025,
                fp: "FY",
                form: "10-K",
                filed: "2026-02-01",
              },
            ],
          },
        },
        Assets: {
          units: {
            USD: [
              {
                end: "2025-12-31",
                val: 5000,
                accn: "new3",
                fy: 2025,
                fp: "FY",
                form: "10-K",
                filed: "2026-02-01",
              },
            ],
          },
        },
        StockholdersEquity: {
          units: {
            USD: [
              {
                end: "2025-12-31",
                val: 2500,
                accn: "new3",
                fy: 2025,
                fp: "FY",
                form: "10-K",
                filed: "2026-02-01",
              },
            ],
          },
        },
      },
    },
  };

  const rows = extractUsFundamentals(facts, {
    companyId: "CIK0000000001",
    tickerOrNumber: "EX",
  });

  const revenue = rows.filter((row) => row.metric === "revenue");
  assert.deepEqual(
    revenue.map((row) => [row.fiscal_year, row.value]),
    [
      [2023, 900],
      [2024, 1050],
      [2025, 1100],
    ],
  );
  // For the same period, the more specific revenue tag wins over Revenues.
  assert.equal(revenue.find((row) => row.fiscal_year === 2024)?.value, 1050);

  const assets = rows.find((row) => row.metric === "assets");
  assert.equal(assets?.period_start, null);
  assert.equal(assets?.value, 5000);

  const row = rows.find((row) => row.metric === "net_income");
  assert.deepEqual(
    {
      company_id: row?.company_id,
      market: row?.market,
      name: row?.name,
      ticker_or_number: row?.ticker_or_number,
      metric: row?.metric,
      period_start: row?.period_start,
      period_end: row?.period_end,
      fiscal_year: row?.fiscal_year,
      value: row?.value,
      unit: row?.unit,
      currency: row?.currency,
      source: row?.source,
      filed_date: row?.filed_date,
      accession: row?.accession,
    },
    {
      company_id: "CIK0000000001",
      market: "US",
      name: "Example Inc.",
      ticker_or_number: "EX",
      metric: "net_income",
      period_start: "2025-01-01",
      period_end: "2025-12-31",
      fiscal_year: 2025,
      value: 220,
      unit: "USD",
      currency: "USD",
      source: "SEC XBRL companyfacts",
      filed_date: "2026-02-01",
      accession: "new3",
    },
  );
});

test("US live: Apple CIK 0000320193 FY2026 figures", async (t) => {
  if (!process.env.SEC_USER_AGENT) {
    t.skip("SEC_USER_AGENT is not set");
    return;
  }
  const rows = await getFundamentals("US", "0000320193");
  const fy2026 = (metric: string) =>
    rows.find((row) => row.metric === metric && row.fiscal_year === 2026)?.value;
  assert.equal(fy2026("revenue"), 478_834_000_000);
  assert.equal(fy2026("net_income"), 132_175_000_000);
  assert.equal(fy2026("assets"), 404_548_000_000);
  assert.equal(fy2026("equity"), 112_093_000_000);
});

for (const ticker of ["MSFT", "KO"]) {
  test(`US live: ${ticker} annual metrics`, async (t) => {
    if (!process.env.SEC_USER_AGENT) {
      t.skip("SEC_USER_AGENT is not set");
      return;
    }
    const rows: Fundamental[] = await getFundamentals("US", ticker);
    assert.ok(rows.length > 0, "expected rows");
    for (const metric of ["revenue", "net_income", "assets", "equity"]) {
      assert.ok(
        rows.some((row) => row.metric === metric),
        `expected ${metric} for ${ticker}`,
      );
    }
    const latestRevenue = rows
      .filter((row) => row.metric === "revenue")
      .at(-1);
    assert.ok(latestRevenue && latestRevenue.value > 0);
    assert.equal(latestRevenue?.source, "SEC XBRL companyfacts");
  });
}
