import assert from "node:assert/strict";
import test from "node:test";
import {
  extractKrFundamentals,
  extractKrShares,
  getFundamentals,
  KR_DART_BASE,
  KR_SOURCE,
  parseKrCorpCodes,
  resolveKrCompany,
  type KrAccountRow,
  type KrStockTotalRow,
} from "../src/index.js";
import { buildZip } from "./zipTestHelper.js";

const CORP_XML = `<?xml version="1.0" encoding="UTF-8"?>
<result>
<list>
  <corp_code>00126380</corp_code>
  <corp_name>삼성전자(주)</corp_name>
  <stock_code>005930</stock_code>
  <modify_date>20260101</modify_date>
</list>
<list>
  <corp_code>00164779</corp_code>
  <corp_name>에스케이하이닉스(주)</corp_name>
  <stock_code>000660</stock_code>
  <modify_date>20260101</modify_date>
</list>
<list>
  <corp_code>00999999</corp_code>
  <corp_name>비상장테스트 주식회사</corp_name>
  <stock_code></stock_code>
  <modify_date>20260101</modify_date>
</list>
</result>`;

function row(
  sjDiv: string,
  sjNm: string,
  accountNm: string,
  thstrmAmount: string,
  accountId = "",
  extra: Partial<KrAccountRow> = {},
): KrAccountRow {
  return {
    rcept_no: "20260318000123",
    reprt_code: "11011",
    bsns_year: "2025",
    corp_code: "00126380",
    sj_div: sjDiv,
    sj_nm: sjNm,
    account_id: accountId,
    account_nm: accountNm,
    thstrm_nm: "제 57 기",
    thstrm_amount: thstrmAmount,
    frmtrm_amount: "999",
    currency: "KRW",
    ...extra,
  };
}

const SAMPLE: KrAccountRow[] = [
  row("IS", "손익계산서", "매출액", "300,870,903,000,000", "ifrs-full_Revenue"),
  row("IS", "손익계산서", "당기순이익", "34,451,400,000,000", "ifrs-full_ProfitLoss"),
  row("IS", "손익계산서", "희석주당이익", "5,000", "ifrs-full_DilutedEarningsLossPerShare"),
  // Equity attributable to owners must lose to total net income.
  row(
    "IS",
    "손익계산서",
    "지배기업의 소유주에게 귀속되는 당기순이익",
    "1",
    "ifrs-full_ProfitLossAttributableToOwnersOfParent",
  ),
  row("CIS", "포괄손익계산서", "매출액", "300,870,903,000,000", "ifrs-full_Revenue"),
  row("BS", "재무상태표", "자산총계", "566,942,000,000,000", "ifrs-full_Assets"),
  row("BS", "재무상태표", "자본총계", "402,153,000,000,000", "ifrs-full_Equity"),
  row("BS", "재무상태표", "지배기업의 소유주지분", "1", "ifrs-full_EquityAttributableToOwnersOfParent"),
  // A dash amount is "no data" and must not become zero.
  row("BS", "재무상태표", "비지배지분", "-"),
  // Cash-flow rows must never map to the four metrics.
  row("CF", "현금흐름표", "영업활동현금흐름", "1"),
];

test("KR resolution covers 6-digit stock codes, 8-digit corp codes and mapped keys", () => {
  const samsung = resolveKrCompany("005930");
  assert.equal(samsung.stockCode, "005930");
  assert.equal(samsung.fallbackName, "Samsung Electronics Co., Ltd.");
  assert.equal(samsung.nameKr, "삼성전자(주)");
  assert.equal(samsung.exchange, "KRX KOSPI Market");
  // An unmapped 6-digit code is accepted and resolved through CORPCODE.xml.
  assert.equal(resolveKrCompany("123456").corpCode, null);
  assert.equal(resolveKrCompany("123456").stockCode, "123456");
  assert.equal(resolveKrCompany("00126380").corpCode, "00126380");
  assert.throws(() => resolveKrCompany("SAMSUNG"), /No KR company mapping/);
  assert.throws(() => resolveKrCompany("NOPE"), /No KR company mapping/);
  assert.throws(() => resolveKrCompany("12345"), /No KR company mapping/);
});

test("KR corp code XML parser reads DART CORPCODE.xml", () => {
  const entries = parseKrCorpCodes(CORP_XML);
  assert.equal(entries.length, 3);
  assert.deepEqual(entries[0], {
    corpCode: "00126380",
    corpName: "삼성전자(주)",
    stockCode: "005930",
  });
  assert.equal(entries[2].stockCode, "");
});

test("KR extraction maps DART accounts to the statement metrics", () => {
  const rows = extractKrFundamentals(SAMPLE, {
    corpCode: "00126380",
    tickerOrNumber: "005930",
    fallbackName: "Samsung Electronics Co., Ltd.",
    businessYear: 2025,
  });
  const find = (metric: string) => rows.find((row) => row.metric === metric);
  assert.equal(find("revenue")?.value, 300_870_903_000_000);
  assert.equal(find("net_income")?.value, 34_451_400_000_000);
  assert.equal(find("assets")?.value, 566_942_000_000_000);
  assert.equal(find("equity")?.value, 402_153_000_000_000);
  assert.equal(find("diluted_eps")?.value, 5_000);
  assert.equal(find("diluted_eps")?.unit, "KRW/shares");
  assert.equal(rows.length, 5);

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
      unit: revenue?.unit,
      currency: revenue?.currency,
      source: revenue?.source,
      filed_date: revenue?.filed_date,
      accession: revenue?.accession,
    },
    {
      company_id: "00126380",
      market: "KR",
      name: "Samsung Electronics Co., Ltd.",
      ticker_or_number: "005930",
      period_start: "2025-01-01",
      period_end: "2025-12-31",
      fiscal_year: 2025,
      unit: "KRW",
      currency: "KRW",
      source: KR_SOURCE,
      filed_date: "2026-03-18",
      accession: "20260318000123",
    },
  );
  // Balance-sheet rows have no period start.
  assert.equal(find("assets")?.period_start, null);
});

test("KR extraction falls back to account IDs and skips missing amounts", () => {
  const rows = extractKrFundamentals(
    [
      // Separate statements: bank-style operating revenue with an IFRS ID.
      row("IS", "손익계산서", "영업수익", "50,000", "ifrs-full_Revenue"),
      // 포괄손익계산서 must lose to 손익계산서 for the same tag.
      row("CIS", "포괄손익계산서", "매출액", "1", "ifrs-full_Revenue"),
      row("IS", "손익계산서", "당기순이익", "-"),
      // Falls through to the next rule when the amount is missing.
      row("IS", "손익계산서", "순이익", "2,000"),
      row("BS", "재무상태표", "자산총계", ""),
      row("BS", "재무상태표", "자본총계", "7,000"),
    ],
    {
      corpCode: "00126380",
      tickerOrNumber: "005930",
      fallbackName: null,
      businessYear: 2024,
    },
  );
  const find = (metric: string) => rows.find((row) => row.metric === metric);
  assert.equal(find("revenue")?.value, 50_000);
  assert.equal(find("net_income")?.value, 2_000);
  // Missing amounts are left out; no zero is invented.
  assert.equal(find("assets"), undefined);
  assert.equal(find("equity")?.value, 7_000);
  // A row without a fallback name uses the ticker.
  assert.equal(find("revenue")?.name, "005930");
  // filed_date is null when rcept_no is not present.
  assert.equal(
    extractKrFundamentals([row("BS", "재무상태표", "자산총계", "1", "", { rcept_no: "" })], {
      corpCode: "00126380",
      tickerOrNumber: "005930",
      businessYear: 2025,
    })[0].filed_date,
    null,
  );
});

test("KR share-count extraction uses the total row and skips missing values", () => {
  const rows: KrStockTotalRow[] = [
    { se: "보통주", istc_totqy: "100,000", tesstk_co: "5,000", distb_stock_co: "95,000" },
    { se: "우선주", istc_totqy: "10,000", tesstk_co: "0", distb_stock_co: "10,000" },
    { se: "합계", istc_totqy: "110,000", tesstk_co: "5,000", distb_stock_co: "105,000", stlm_dt: "2025-12-31", rcept_no: "20260318000123" },
    { se: "비고", distb_stock_co: "999" },
  ];
  const picked = extractKrShares(rows, {
    corpCode: "00126380",
    tickerOrNumber: "005930",
    fallbackName: "Samsung Electronics Co., Ltd.",
    businessYear: 2025,
  });
  assert.equal(picked.length, 1);
  assert.equal(picked[0].metric, "shares_outstanding");
  assert.equal(picked[0].value, 105_000);
  assert.equal(picked[0].unit, "shares");
  assert.equal(picked[0].currency, "KRW");
  assert.equal(picked[0].period_start, null);
  assert.equal(picked[0].period_end, "2025-12-31");
  assert.equal(picked[0].filed_date, "2026-03-18");

  // Without a total row, classes are summed and issued minus treasury is used
  // when the circulating count is absent.
  const classes = extractKrShares(
    [
      { se: "보통주", istc_totqy: "1,000", tesstk_co: "100" },
      { se: "우선주", istc_totqy: "500", tesstk_co: "0" },
      { se: "비고", distb_stock_co: "-" },
    ],
    {
      corpCode: "00126380",
      tickerOrNumber: "005930",
      businessYear: 2024,
    },
  );
  assert.equal(classes[0].value, 1_400);
  assert.equal(classes[0].period_end, "2024-12-31");
  assert.deepEqual(
    extractKrShares([{ se: "합계", distb_stock_co: "-" }], {
      corpCode: "00126380",
      tickerOrNumber: "005930",
      businessYear: 2025,
    }),
    [],
  );
});

test("KR fetch needs DART_API_KEY", async () => {
  const original = process.env.DART_API_KEY;
  delete process.env.DART_API_KEY;
  try {
    await assert.rejects(
      getFundamentals("KR", "005930", {
        fiscalYear: 2025,
        fetch: (async () => new Response("{}")) as typeof fetch,
      }),
      /Missing environment variable DART_API_KEY/,
    );
  } finally {
    if (original !== undefined) process.env.DART_API_KEY = original;
  }
});

test("KR fetch resolves the corp code and reads mocked DART statements", async () => {
  const original = process.env.DART_API_KEY;
  process.env.DART_API_KEY = "test-key";
  try {
    const urls: string[] = [];
    const options = {
      fiscalYear: 2025,
      fetch: (async (input: string | URL | Request) => {
        const url = String(input);
        urls.push(url);
        if (url.includes("/corpCode.xml")) {
          assert.ok(url.includes("crtfc_key=test-key"));
          const zip = buildZip(
            [{ name: "CORPCODE.xml", content: CORP_XML }],
            8,
          );
          return new Response(zip, {
            status: 200,
            headers: { "content-type": "application/zip" },
          });
        }
        if (url.includes("/fnlttSinglAcntAll.json")) {
          assert.ok(url.includes("crtfc_key=test-key"));
          assert.ok(url.includes("bsns_year=2025"));
          assert.ok(url.includes("reprt_code=11011"));
          assert.ok(url.includes("fs_div=CFS") || url.includes("fs_div=OFS"));
          if (url.includes("corp_code=00164779")) {
            // Second company: the corp code must come from CORPCODE.xml.
            return new Response(
              JSON.stringify({
                status: "000",
                message: "정상",
                list: [row("IS", "손익계산서", "매출액", "100", "ifrs-full_Revenue", { corp_code: "00164779" })],
              }),
              { status: 200, headers: { "content-type": "application/json" } },
            );
          }
          assert.ok(url.includes("corp_code=00126380"));
          return new Response(
            JSON.stringify({ status: "000", message: "정상", list: SAMPLE }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (url.includes("/stockTotqySttus.json")) {
          assert.ok(url.includes("crtfc_key=test-key"));
          assert.ok(url.includes("reprt_code=11011"));
          if (url.includes("corp_code=00164779")) {
            return new Response(
              JSON.stringify({
                status: "013",
                message: "조회된 데이터가 없습니다.",
              }),
              { status: 200, headers: { "content-type": "application/json" } },
            );
          }
          return new Response(
            JSON.stringify({
              status: "000",
              message: "정상",
              list: [
                { se: "합계", istc_totqy: "6,792,000,000", tesstk_co: "500,000,000", distb_stock_co: "6,292,000,000", stlm_dt: "2025-12-31" },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response("not found", { status: 404 });
      }) as typeof fetch,
    };
    const rows = await getFundamentals("KR", "005930", options);
    assert.equal(urls.length, 3);
    assert.ok(urls[2].includes("/stockTotqySttus.json"));
    assert.equal(
      rows.find((row) => row.metric === "shares_outstanding")?.value,
      6_292_000_000,
    );
    assert.equal(urls[0], `${KR_DART_BASE}/corpCode.xml?crtfc_key=test-key`);
    assert.equal(
      rows.find((row) => row.metric === "revenue")?.value,
      300_870_903_000_000,
    );
    assert.equal(
      rows.find((row) => row.metric === "assets")?.value,
      566_942_000_000_000,
    );
    assert.equal(rows.find((row) => row.metric === "revenue")?.company_id, "00126380");
    assert.equal(rows.find((row) => row.metric === "revenue")?.ticker_or_number, "005930");
    assert.equal(rows.find((row) => row.metric === "revenue")?.source, KR_SOURCE);
    assert.ok(rows.every((row) => row.market === "KR"));

    // A second call reuses the cached corp code list and requests only statements.
    const again = await getFundamentals("KR", "000660", options);
    assert.equal(urls.filter((url) => url.includes("/corpCode.xml")).length, 1);
    assert.ok(urls[urls.length - 1].includes("corp_code=00164779"));
    // SK hynix got only revenue from consolidated statements, so separate
    // statements were read to look for the other metrics, then share counts.
    assert.equal(urls.length, 6);
    assert.equal(again[0].company_id, "00164779");
    assert.equal(again[0].ticker_or_number, "000660");
    assert.equal(again[0].name, "SK hynix Inc.");
  } finally {
    if (original === undefined) delete process.env.DART_API_KEY;
    else process.env.DART_API_KEY = original;
  }
});

test("KR fetch falls back to separate statements and skips years with no data", async () => {
  const original = process.env.DART_API_KEY;
  process.env.DART_API_KEY = "test-key";
  try {
    const requested: string[] = [];
    const options = {
      fiscalYear: 2025,
      fetch: (async (input: string | URL | Request) => {
        const url = String(input);
        requested.push(url);
        if (url.includes("/stockTotqySttus.json")) {
          return new Response(JSON.stringify({ status: "013", message: "조회된 데이터가 없습니다." }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        const fs = new URL(url).searchParams.get("fs_div");
        if (fs === "CFS") {
          return new Response(JSON.stringify({ status: "013", message: "조회된 데이터가 없습니다." }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        // Separate statements carry only revenue and net income here.
        return new Response(
          JSON.stringify({
            status: "000",
            message: "정상",
            list: [
              row("IS", "손익계산서", "매출액", "100", "ifrs-full_Revenue"),
              row("IS", "손익계산서", "당기순이익", "10", "ifrs-full_ProfitLoss"),
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }) as typeof fetch,
    };
    const rows = await getFundamentals("KR", "00126380", options);
    assert.equal(requested.length, 3);
    assert.ok(requested[0].includes("fs_div=CFS"));
    assert.ok(requested[1].includes("fs_div=OFS"));
    assert.ok(requested[2].includes("/stockTotqySttus.json"));
    assert.deepEqual(
      rows.map((item) => [item.metric, item.value]),
      [
        ["net_income", 10],
        ["revenue", 100],
      ],
    );
  } finally {
    if (original === undefined) delete process.env.DART_API_KEY;
    else process.env.DART_API_KEY = original;
  }
});

test("KR fetch reports DART error statuses and unknown companies", async () => {
  const original = process.env.DART_API_KEY;
  process.env.DART_API_KEY = "test-key";
  try {
    const statusFetch = (status: string, message: string): typeof fetch =>
      (async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("/corpCode.xml")) return new Response("not found", { status: 404 });
        return new Response(JSON.stringify({ status, message }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }) as typeof fetch;

    await assert.rejects(
      getFundamentals("KR", "00126380", {
        fiscalYear: 2025,
        fetch: statusFetch("020", "요청 제한을 초과하였습니다."),
      }),
      /rate limit/,
    );
    await assert.rejects(
      getFundamentals("KR", "00126380", {
        fiscalYear: 2025,
        fetch: statusFetch("010", "등록되지 않은 키입니다."),
      }),
      /rejected the key or client/,
    );
    await assert.rejects(
      getFundamentals("KR", "00126380", {
        fiscalYear: 2025,
        fetch: statusFetch("900", "정의되지 않은 오류"),
      }),
      /DART Open API error, status 900/,
    );
    // An unmapped 6-digit code that is not in CORPCODE.xml is an unknown company.
    await assert.rejects(
      getFundamentals("KR", "999999", {
        fiscalYear: 2025,
        fetch: (async () => {
          const zip = buildZip([{ name: "CORPCODE.xml", content: CORP_XML }]);
          return new Response(zip, {
            status: 200,
            headers: { "content-type": "application/zip" },
          });
        }) as typeof fetch,
      }),
      /No KR company mapping/,
    );
  } finally {
    if (original === undefined) delete process.env.DART_API_KEY;
    else process.env.DART_API_KEY = original;
  }
});

test("KR fetch reports a DART XML error body from the corp code request", async () => {
  const original = process.env.DART_API_KEY;
  process.env.DART_API_KEY = "bad-key";
  try {
    const xmlError =
      '<?xml version="1.0" encoding="UTF-8"?><result><status>010</status><message>등록되지 않은 키입니다.</message></result>';
    await assert.rejects(
      getFundamentals("KR", "005930", {
        fiscalYear: 2025,
        fetch: (async () =>
          new Response(xmlError, {
            status: 200,
            headers: { "content-type": "application/xml;charset=UTF-8" },
          })) as typeof fetch,
      }),
      /DART Open API rejected the key or client, status 010.*등록되지 않은 키입니다/,
    );
  } finally {
    if (original === undefined) delete process.env.DART_API_KEY;
    else process.env.DART_API_KEY = original;
  }
});

test("KR live: Samsung Electronics 005930 annual statements", async (t) => {
  if (process.env.QUALO_SKIP_LIVE === "1") {
    t.skip("QUALO_SKIP_LIVE=1");
    return;
  }
  if (!process.env.DART_API_KEY?.trim()) {
    t.skip("DART_API_KEY is not set");
    return;
  }
  const rows = await getFundamentals("KR", "005930", { fiscalYear: 2025 });
  assert.ok(rows.length >= 4, "expected revenue, net income, assets and equity");
  const revenue = rows.find((row) => row.metric === "revenue");
  assert.ok(revenue && revenue.value > 0);
  assert.equal(revenue.company_id, "00126380");
  assert.equal(revenue.currency, "KRW");
  assert.equal(revenue.source, KR_SOURCE);
});
