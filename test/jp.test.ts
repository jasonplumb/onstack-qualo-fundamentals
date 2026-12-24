import assert from "node:assert/strict";
import test from "node:test";
import {
  extractJpFundamentals,
  findLatestAnnualReport,
  getFundamentals,
  JP_SOURCE,
  jpLookupWindow,
  parseJpCsv,
  resolveJpCompany,
  type JpFact,
} from "../src/index.js";
import { buildZip, utf16le } from "./zipTestHelper.js";

const HEADER =
  "要素ID\t項目名\tコンテキストID\t相対年度\t連結・個別\t期間・時点\tユニットID\t単位\t値";

function csvRow(
  elementId: string,
  contextId: string,
  relativeYear: string,
  consolidation: string,
  periodType: string,
  value: string,
  unitId = "JPY",
  unit = "円",
): string {
  return [
    `"${elementId}"`,
    `"項目"`,
    `"${contextId}"`,
    `"${relativeYear}"`,
    `"${consolidation}"`,
    `"${periodType}"`,
    `"${unitId}"`,
    `"${unit}"`,
    `"${value}"`,
  ].join("\t");
}

const CSV_TEXT = [
  HEADER,
  csvRow(
    "jpcrp_cor:NetSalesSummaryOfBusinessResults",
    "CurrentYearDuration",
    "当期",
    "連結",
    "期間",
    "50676000000",
  ),
  csvRow(
    "jpcrp_cor:ProfitLossAttributableToOwnersOfParentSummaryOfBusinessResults",
    "CurrentYearDuration",
    "当期",
    "連結",
    "期間",
    "3850000000",
  ),
  csvRow(
    "jpcrp_cor:TotalAssetsSummaryOfBusinessResults",
    "CurrentYearInstant",
    "当期",
    "連結",
    "時点",
    "105520000000",
  ),
  csvRow(
    "jpcrp_cor:NetAssetsSummaryOfBusinessResults",
    "CurrentYearInstant",
    "当期",
    "連結",
    "時点",
    "39800000000",
  ),
  // Prior-year summary rows must be ignored.
  csvRow(
    "jpcrp_cor:NetSalesSummaryOfBusinessResults",
    "Prior1YearDuration",
    "前期",
    "連結",
    "期間",
    "45000000000",
  ),
  // Individual row must lose to the consolidated row.
  csvRow(
    "jpcrp_cor:NetAssetsSummaryOfBusinessResults",
    "CurrentYearInstant_NonConsolidatedMember",
    "当期",
    "個別",
    "時点",
    "1",
  ),
].join("\r\n");

test("JP CSV parser decodes UTF-16LE tab-delimited EDINET rows", () => {
  const facts = parseJpCsv(CSV_TEXT);
  assert.equal(facts.length, 6);
  assert.equal(facts[0].elementId, "jpcrp_cor:NetSalesSummaryOfBusinessResults");
  assert.equal(facts[0].contextId, "CurrentYearDuration");
  assert.equal(facts[0].consolidation, "連結");
  assert.equal(facts[0].value, "50676000000");
});

test("JP extraction picks current-year consolidated figures for the four metrics", () => {
  const rows = extractJpFundamentals(parseJpCsv(CSV_TEXT), {
    edinetCode: "E02144",
    tickerOrNumber: "7203",
    fallbackName: "TOYOTA MOTOR CORPORATION",
    periodStart: "2025-04-01",
    periodEnd: "2026-03-31",
    filedDate: "2026-06-18",
    docID: "S100TEST",
  });
  const find = (metric: string) =>
    rows.find((row) => row.metric === metric);
  assert.equal(find("revenue")?.value, 50_676_000_000);
  assert.equal(find("net_income")?.value, 3_850_000_000);
  assert.equal(find("assets")?.value, 105_520_000_000);
  assert.equal(find("equity")?.value, 39_800_000_000);
  const revenue = find("revenue");
  assert.deepEqual(
    {
      company_id: revenue?.company_id,
      market: revenue?.market,
      name: revenue?.name,
      ticker_or_number: revenue?.ticker_or_number,
      period_start: revenue?.period_start,
      period_end: revenue?.period_end,
      fiscal_year: revenue?.fiscal_year,
      currency: revenue?.currency,
      source: revenue?.source,
      filed_date: revenue?.filed_date,
      accession: revenue?.accession,
    },
    {
      company_id: "E02144",
      market: "JP",
      name: "TOYOTA MOTOR CORPORATION",
      ticker_or_number: "7203",
      period_start: "2025-04-01",
      period_end: "2026-03-31",
      fiscal_year: 2026,
      currency: "JPY",
      source: JP_SOURCE,
      filed_date: "2026-06-18",
      accession: "S100TEST",
    },
  );
  assert.equal(find("assets")?.period_start, null);
});

test("JP extraction falls back to primary statement tags and IFRS tags", () => {
  const make = (
    elementId: string,
    contextId: string,
    consolidation: string,
    periodType: string,
    value: string,
  ): JpFact => ({
    elementId,
    label: "",
    contextId,
    relativeYear: "当期",
    consolidation,
    periodType,
    unitId: "JPY",
    unit: "円",
    value,
  });
  const facts: JpFact[] = [
    make("jppfs_cor:NetSales", "CurrentYearDuration_NonConsolidatedMember", "個別", "期間", "100"),
    make("jppfs_cor:NetSales", "CurrentYearDuration", "連結", "期間", "200"),
    make("jpigp_cor:ProfitLossIFRS", "CurrentYearDuration", "連結", "期間", "30"),
    make("jpigp_cor:AssetsIFRS", "CurrentYearInstant", "連結", "時点", "500"),
    make("jpigp_cor:EquityIFRS", "CurrentYearInstant", "連結", "時点", "250"),
    // Segment context must not be used even if it has a matching tag.
    make("jppfs_cor:NetSales", "CurrentYearDuration_SegmentMember", "連結", "期間", "999"),
  ];
  const rows = extractJpFundamentals(facts, {
    edinetCode: "E01777",
    tickerOrNumber: "6758",
    periodStart: "2025-04-01",
    periodEnd: "2026-03-31",
    filedDate: "2026-06-18",
    docID: "S100TEST",
  });
  assert.equal(rows.find((row) => row.metric === "revenue")?.value, 200);
  assert.equal(rows.find((row) => row.metric === "net_income")?.value, 30);
  assert.equal(rows.find((row) => row.metric === "assets")?.value, 500);
  assert.equal(rows.find((row) => row.metric === "equity")?.value, 250);
});

test("JP resolution covers tickers, securities codes and EDINET codes", () => {
  assert.equal(resolveJpCompany("7203").edinetCode, "E02144");
  assert.equal(resolveJpCompany("72030").edinetCode, "E02144");
  assert.equal(resolveJpCompany("E02144").ticker, "7203");
  assert.equal(resolveJpCompany("E02144").secCode, "72030");
  assert.throws(() => resolveJpCompany("NOPE"), /No JP company mapping/);
});

test("JP lookup window derives a filing window from fiscal year end", () => {
  const window = jpLookupWindow("03-31", undefined, new Date("2026-12-24T00:00:00Z"));
  assert.equal(window.from, "2026-05-25");
  assert.equal(window.to, "2026-07-09");
  assert.equal(window.fiscalYearEnd, "2026-03-31");
  const explicit = jpLookupWindow(
    "03-31",
    { filingDateFrom: "2026-06-18", filingDateTo: "2026-06-18" },
    new Date("2026-12-24T00:00:00Z"),
  );
  assert.equal(explicit.from, "2026-06-18");
  assert.equal(explicit.to, "2026-06-18");
});

test("JP annual report selection picks the latest securities report", () => {
  const results = [
    {
      docID: "S100OLD",
      edinetCode: "E02144",
      secCode: "72030",
      docTypeCode: "120",
      periodEnd: "2025-03-31",
      submitDateTime: "2025-06-18 15:00",
      csvFlag: "1",
      withdrawalStatus: "0",
    },
    {
      docID: "S100NEW",
      edinetCode: "E02144",
      secCode: "72030",
      docTypeCode: "120",
      periodEnd: "2026-03-31",
      submitDateTime: "2026-06-18 15:00",
      csvFlag: "1",
      withdrawalStatus: "0",
    },
    {
      docID: "S100NO",
      edinetCode: "E02144",
      secCode: "72030",
      docTypeCode: "180",
      periodEnd: "2026-12-31",
      submitDateTime: "2026-12-20 15:00",
      csvFlag: "1",
      withdrawalStatus: "0",
    },
  ];
  const hit = findLatestAnnualReport(results, {
    edinetCode: "E02144",
    secCode: "72030",
  });
  assert.equal(hit?.docID, "S100NEW");
  assert.equal(
    findLatestAnnualReport(results, { edinetCode: null, secCode: "7203" })?.docID,
    "S100NEW",
  );
});

test("JP fetch needs EDINET_API_KEY", async () => {
  const original = process.env.EDINET_API_KEY;
  delete process.env.EDINET_API_KEY;
  try {
    await assert.rejects(
      getFundamentals("JP", "7203", {
        filingDateFrom: "2026-06-18",
        filingDateTo: "2026-06-18",
        fetch: (async () => new Response("{}")) as typeof fetch,
      }),
      /Missing environment variable EDINET_API_KEY/,
    );
  } finally {
    if (original !== undefined) process.env.EDINET_API_KEY = original;
  }
});

test("JP fetch reports an EDINET error body for an invalid key", async () => {
  const original = process.env.EDINET_API_KEY;
  process.env.EDINET_API_KEY = "bad-key";
  try {
    await assert.rejects(
      getFundamentals("JP", "7203", {
        filingDateFrom: "2026-06-18",
        filingDateTo: "2026-06-18",
        fetch: (async () =>
          new Response(
            JSON.stringify({
              StatusCode: 401,
              message:
                "Access denied due to invalid subscription key.Make sure to provide a valid key for an active subscription.",
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          )) as typeof fetch,
      }),
      /EDINET rejected the document list request \(status 401\).*Check EDINET_API_KEY/,
    );
  } finally {
    if (original === undefined) delete process.env.EDINET_API_KEY;
    else process.env.EDINET_API_KEY = original;
  }
});

test("JP fetch scans the mocked EDINET list and reads the CSV ZIP", async () => {
  const original = process.env.EDINET_API_KEY;
  process.env.EDINET_API_KEY = "test-key";
  try {
    const csvZip = buildZip(
      [
        {
          name: "XBRL_TO_CSV/jpcrp030000-asr-001_E02144-000_2026-03-31_01_2026-06-18.csv",
          content: utf16le(CSV_TEXT),
        },
        {
          name: "XBRL_TO_CSV/jpaud-001_E02144-000_2026-03-31_01_2026-06-18.csv",
          content: utf16le(HEADER),
        },
      ],
      8,
    );
    const urls: string[] = [];
    const options = {
      filingDateFrom: "2026-06-18",
      filingDateTo: "2026-06-18",
      fetch: (async (input: string | URL | Request) => {
        const url = String(input);
        urls.push(url);
        if (url.includes("/documents.json")) {
          assert.ok(url.includes("Subscription-Key=test-key"));
          assert.ok(url.includes("date=2026-06-18"));
          return new Response(
            JSON.stringify({
              results: [
                {
                  docID: "S100TEST",
                  edinetCode: "E02144",
                  secCode: "72030",
                  filerName: "TOYOTA MOTOR CORPORATION",
                  docTypeCode: "120",
                  periodStart: "2025-04-01",
                  periodEnd: "2026-03-31",
                  submitDateTime: "2026-06-18 15:00",
                  csvFlag: "1",
                  withdrawalStatus: "0",
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (url.includes("/documents/S100TEST")) {
          assert.ok(url.includes("type=5"));
          return new Response(csvZip, {
            status: 200,
            headers: { "content-type": "application/octet-stream" },
          });
        }
        return new Response("not found", { status: 404 });
      }) as typeof fetch,
    };
    const rows = await getFundamentals("JP", "7203", options);
    assert.equal(urls.length, 2);
    assert.equal(rows.find((row) => row.metric === "revenue")?.value, 50_676_000_000);
    assert.equal(rows.find((row) => row.metric === "assets")?.value, 105_520_000_000);
    assert.equal(rows.find((row) => row.metric === "revenue")?.ticker_or_number, "7203");
    assert.equal(rows.find((row) => row.metric === "revenue")?.accession, "S100TEST");
    assert.ok(rows.every((row) => row.market === "JP"));
  } finally {
    if (original === undefined) delete process.env.EDINET_API_KEY;
    else process.env.EDINET_API_KEY = original;
  }
});
