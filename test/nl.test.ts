import assert from "node:assert/strict";
import test from "node:test";
import {
  extractNlFundamentals,
  getFundamentals,
  NL_SOURCE,
  resolveNlCompany,
  type KvkStatement,
} from "../src/index.js";

const SAMPLE: KvkStatement[] = [
  {
    opendataFields: [
      { key: "DocumentAdoptionDate", value: "2025-01-01" },
      { key: "FinancialYear", value: "2024" },
      {
        key: "ConsolidatedBalanceSheet",
        opendataFields: [
          {
            key: "BalanceSheetTitle",
            opendataFields: [
              {
                key: "EquityAndLiabilities",
                value: "3590000",
                opendataFields: [
                  {
                    key: "EquityGroup",
                    value: "2290000",
                    opendataFields: [
                      { key: "Equity", value: "2290000" },
                    ],
                  },
                  { key: "Assets", opendataFields: [{ key: "Cash", value: "10" }] },
                ],
              },
              {
                key: "Assets",
                value: "3590000",
              },
            ],
          },
        ],
      },
      {
        key: "ConsolidatedIncomeStatement",
        opendataFields: [
          { key: "NetTurnover", value: "12800000" },
          { key: "ResultAfterTax", value: "13700000" },
        ],
      },
      {
        key: "BalanceSheet",
        opendataFields: [
          { key: "Assets", value: "1" },
          { key: "Equity", value: "1" },
        ],
      },
      {
        key: "IncomeStatement",
        opendataFields: [
          { key: "NetTurnover", value: "1" },
          { key: "ResultAfterTax", value: "1" },
        ],
      },
    ],
  },
  {
    opendataFields: [
      { key: "DocumentAdoptionDate", value: "2024-02-01" },
      { key: "FinancialYear", value: "2023" },
      {
        key: "BalanceSheet",
        opendataFields: [
          { key: "Assets", value: "3590000" },
          { key: "Equity", value: "2290000" },
        ],
      },
      {
        key: "IncomeStatement",
        opendataFields: [
          { key: "ResultAfterTax", value: "6700000" },
        ],
      },
    ],
  },
];

test("NL extraction prefers consolidated statements and maps KVK fields", () => {
  const rows = extractNlFundamentals(SAMPLE, {
    kvk: "17085815",
    tickerOrNumber: "ASML",
    fallbackName: "ASML Holding N.V.",
  });
  const find = (metric: string, year: number) =>
    rows.find((row) => row.metric === metric && row.fiscal_year === year);

  assert.equal(find("revenue", 2024)?.value, 12_800_000);
  assert.equal(find("net_income", 2024)?.value, 13_700_000);
  assert.equal(find("assets", 2024)?.value, 3_590_000);
  assert.equal(find("equity", 2024)?.value, 2_290_000);
  assert.equal(find("revenue", 2024)?.currency, "EUR");
  assert.equal(find("revenue", 2024)?.period_start, "2024-01-01");
  assert.equal(find("revenue", 2024)?.period_end, "2024-12-31");
  assert.equal(find("assets", 2024)?.period_start, null);
  assert.equal(find("net_income", 2024)?.filed_date, "2025-01-01");
  assert.equal(find("assets", 2024)?.source, NL_SOURCE);
  assert.equal(find("assets", 2024)?.company_id, "17085815");
  // 2023 falls back to standalone statements and has no revenue field.
  assert.equal(find("assets", 2023)?.value, 3_590_000);
  assert.equal(find("net_income", 2023)?.value, 6_700_000);
  assert.equal(find("revenue", 2023), undefined);
});

test("NL resolution covers tickers and KVK numbers", () => {
  assert.equal(resolveNlCompany("ASML").kvk, "17085815");
  assert.equal(resolveNlCompany("17085815").kvk, "17085815");
  assert.throws(() => resolveNlCompany("NOPE"), /No NL company mapping/);
  assert.throws(() => resolveNlCompany("12345"), /No NL company mapping/);
});

test("NL fetch reads a mocked KVK response", async () => {
  let requested = "";
  const options = {
    fetch: (async (input: string | URL | Request) => {
      requested = String(input);
      return new Response(JSON.stringify(SAMPLE), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch,
  };
  const rows = await getFundamentals("NL", "ASML", options);
  assert.equal(
    requested,
    "https://opendata.kvk.nl/api/v1/hvds/jaarrekeningen/kvknummer/17085815",
  );
  assert.equal(
    rows.find((row) => row.metric === "net_income" && row.fiscal_year === 2024)
      ?.value,
    13_700_000,
  );
  assert.ok(rows.every((row) => row.market === "NL"));
});
