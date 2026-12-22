import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  extractEsefFundamentals,
  extractUkFundamentals,
  getFundamentals,
  mergeFundamentals,
  parseIxbrl,
  resolveUkCompany,
  type EsefDocument,
  type UkDocument,
  type UkFact,
} from "../src/index.js";

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml"
  xmlns:ix="http://www.xbrl.org/2013/inlineXBRL"
  xmlns:xbrli="http://www.xbrl.org/2003/instance"
  xmlns:xbrldi="http://xbrl.org/2006/xbrldi"
  xmlns:core="http://xbrl.frc.org.uk/FRS-102/2024-01-01/core">
<body>
  <xbrli:context id="cy">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">
      00445790</xbrli:identifier></xbrli:entity>
    <xbrli:period>
      <xbrli:startDate>2024-02-25</xbrli:startDate>
      <xbrli:endDate>2025-02-22</xbrli:endDate>
    </xbrli:period>
  </xbrli:context>
  <xbrli:context id="py">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">
      00445790</xbrli:identifier></xbrli:entity>
    <xbrli:period>
      <xbrli:startDate>2023-02-26</xbrli:startDate>
      <xbrli:endDate>2024-02-24</xbrli:endDate>
    </xbrli:period>
  </xbrli:context>
  <xbrli:context id="cy_inst">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">
      00445790</xbrli:identifier></xbrli:entity>
    <xbrli:period><xbrli:instant>2025-02-22</xbrli:instant></xbrli:period>
  </xbrli:context>
  <xbrli:context id="segmented">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">
      00445790</xbrli:identifier>
      <xbrli:segment>
        <xbrldi:explicitMember dimension="core:Segments">core:UK</xbrldi:explicitMember>
      </xbrli:segment>
    </xbrli:entity>
    <xbrli:period>
      <xbrli:startDate>2024-02-25</xbrli:startDate>
      <xbrli:endDate>2025-02-22</xbrli:endDate>
    </xbrli:period>
  </xbrli:context>
  <xbrli:unit id="gbp"><xbrli:measure>iso4217:GBP</xbrli:measure></xbrli:unit>
  <ix:nonFraction name="core:TurnoverRevenue" contextRef="cy" unitRef="gbp" scale="6" decimals="-6">68,190</ix:nonFraction>
  <ix:nonFraction name="core:TurnoverRevenue" contextRef="py" unitRef="gbp" scale="6" decimals="-6">65,762</ix:nonFraction>
  <ix:nonFraction name="core:ProfitLoss" contextRef="cy" unitRef="gbp" scale="6" decimals="-6">1,000</ix:nonFraction>
  <ix:nonFraction name="core:ProfitLoss" contextRef="segmented" unitRef="gbp" scale="6" decimals="-6">500</ix:nonFraction>
  <ix:nonFraction name="core:TotalAssets" contextRef="cy_inst" unitRef="gbp" scale="6" decimals="-6">47,000</ix:nonFraction>
  <ix:nonFraction name="core:Equity" contextRef="cy_inst" unitRef="gbp" scale="6" decimals="-6">8,730</ix:nonFraction>
</body>
</html>`;

/** Group filing: Consolidated member holds the group figures, undimensioned
 *  contexts hold the parent-only figures. The year is 53 weeks (370 days). */
const CONSOLIDATED_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml"
  xmlns:ix="http://www.xbrl.org/2013/inlineXBRL"
  xmlns:xbrli="http://www.xbrl.org/2003/instance"
  xmlns:xbrldi="http://xbrl.org/2006/xbrldi"
  xmlns:uk-core="http://xbrl.frc.org.uk/FRS-102/2024-01-01/core">
<body>
  <xbrli:context id="group_cy">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">00445790</xbrli:identifier>
      <xbrli:segment>
        <xbrldi:explicitMember dimension="uk-core:GroupCompanyDataDimension">uk-core:Consolidated</xbrldi:explicitMember>
      </xbrli:segment>
    </xbrli:entity>
    <xbrli:period>
      <xbrli:startDate>2025-02-23</xbrli:startDate>
      <xbrli:endDate>2026-02-28</xbrli:endDate>
    </xbrli:period>
  </xbrli:context>
  <xbrli:context id="company_cy">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">00445790</xbrli:identifier></xbrli:entity>
    <xbrli:period>
      <xbrli:startDate>2025-02-23</xbrli:startDate>
      <xbrli:endDate>2026-02-28</xbrli:endDate>
    </xbrli:period>
  </xbrli:context>
  <xbrli:context id="group_inst">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">00445790</xbrli:identifier>
      <xbrli:segment>
        <xbrldi:explicitMember dimension="uk-core:GroupCompanyDataDimension">uk-core:Consolidated</xbrldi:explicitMember>
      </xbrli:segment>
    </xbrli:entity>
    <xbrli:period><xbrli:instant>2026-02-28</xbrli:instant></xbrli:period>
  </xbrli:context>
  <xbrli:context id="seg_cy">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">00445790</xbrli:identifier>
      <xbrli:segment>
        <xbrldi:explicitMember dimension="uk-core:Segments">uk-core:UK</xbrldi:explicitMember>
      </xbrli:segment>
    </xbrli:entity>
    <xbrli:period>
      <xbrli:startDate>2025-02-23</xbrli:startDate>
      <xbrli:endDate>2026-02-28</xbrli:endDate>
    </xbrli:period>
  </xbrli:context>
  <xbrli:unit id="gbp"><xbrli:measure>iso4217:GBP</xbrli:measure></xbrli:unit>
  <ix:nonFraction name="uk-core:TurnoverRevenue" contextRef="group_cy" unitRef="gbp" scale="6">73,712</ix:nonFraction>
  <ix:nonFraction name="uk-core:TurnoverRevenue" contextRef="company_cy" unitRef="gbp" scale="6">12</ix:nonFraction>
  <ix:nonFraction name="uk-core:TurnoverRevenue" contextRef="seg_cy" unitRef="gbp" scale="6">9,999</ix:nonFraction>
  <ix:nonFraction name="uk-core:ProfitLoss" contextRef="group_cy" unitRef="gbp" scale="6">1,787</ix:nonFraction>
  <ix:nonFraction name="uk-core:ProfitLoss" contextRef="company_cy" unitRef="gbp" scale="6">50</ix:nonFraction>
  <ix:nonFraction name="uk-core:TotalAssets" contextRef="group_inst" unitRef="gbp" scale="6">47,000</ix:nonFraction>
</body>
</html>`;

/** IFRS filing with a EUR unit, as filed by Unilever PLC. */
const IFRS_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml"
  xmlns:ix="http://www.xbrl.org/2013/inlineXBRL"
  xmlns:xbrli="http://www.xbrl.org/2003/instance"
  xmlns:ifrs-full="http://xbrl.ifrs.org/taxonomy/2024-03-27/ifrs-full">
<body>
  <xbrli:context id="fy">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">00041424</xbrli:identifier></xbrli:entity>
    <xbrli:period>
      <xbrli:startDate>2025-01-01</xbrli:startDate>
      <xbrli:endDate>2025-12-31</xbrli:endDate>
    </xbrli:period>
  </xbrli:context>
  <xbrli:context id="inst">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">00041424</xbrli:identifier></xbrli:entity>
    <xbrli:period><xbrli:instant>2025-12-31</xbrli:instant></xbrli:period>
  </xbrli:context>
  <xbrli:unit id="eur"><xbrli:measure>iso4217:EUR</xbrli:measure></xbrli:unit>
  <ix:nonFraction name="ifrs-full:Revenue" contextRef="fy" unitRef="eur" scale="6">50,503</ix:nonFraction>
  <ix:nonFraction name="ifrs-full:ProfitLoss" contextRef="fy" unitRef="eur" scale="6">10,011</ix:nonFraction>
  <ix:nonFraction name="ifrs-full:Equity" contextRef="inst" unitRef="eur" scale="6">17,587</ix:nonFraction>
</body>
</html>`;

function toDocument(html: string, filedDate: string, accession: string): UkDocument {
  const parsed = parseIxbrl(html);
  const facts: UkFact[] = parsed.facts.map((fact) => ({
    ...fact,
    parsedContext: parsed.contexts.get(fact.contextRef) ?? null,
    unit: fact.unitRef ? (parsed.units.get(fact.unitRef) ?? null) : null,
  }));
  return {
    filedDate,
    accession,
    parsed: { contexts: parsed.contexts, units: parsed.units, facts },
  };
}

test("iXBRL parser reads scale, sign, contexts, units and dimensions", () => {
  const parsed = parseIxbrl(SAMPLE);
  assert.equal(parsed.contexts.get("cy")?.start, "2024-02-25");
  assert.equal(parsed.contexts.get("cy")?.groupBasis, "company");
  assert.equal(parsed.contexts.get("cy_inst")?.instant, "2025-02-22");
  assert.equal(parsed.contexts.get("segmented")?.dimensional, true);
  assert.equal(parsed.contexts.get("segmented")?.groupBasis, "other");
  assert.equal(parsed.units.get("gbp"), "GBP");
  const turnover = parsed.facts.find(
    (fact) => fact.localName === "TurnoverRevenue",
  );
  assert.equal(turnover?.value, 68_190_000_000);
  assert.equal(turnover?.prefix, "core");

  const negative = parseIxbrl(
    `<ix:nonFraction name="core:ProfitLoss" contextRef="cy" unitRef="gbp" scale="3" sign="-">(1,234)</ix:nonFraction>`,
  );
  assert.equal(negative.facts[0]?.value, -1_234_000);
});

test("UK extraction maps FRS tags and drops dimensional facts", () => {
  const rows = extractUkFundamentals(
    [toDocument(SAMPLE, "2025-05-01", "tx-1")],
    { companyNumber: "00445790", tickerOrNumber: "TSCO", name: "TESCO PLC" },
  );
  const find = (metric: string, year: number) =>
    rows.find((row) => row.metric === metric && row.fiscal_year === year);

  assert.equal(find("revenue", 2025)?.value, 68_190_000_000);
  assert.equal(find("revenue", 2024)?.value, 65_762_000_000);
  assert.equal(find("net_income", 2025)?.value, 1_000_000_000);
  assert.equal(find("assets", 2025)?.value, 47_000_000_000);
  assert.equal(find("equity", 2025)?.value, 8_730_000_000);

  assert.deepEqual(
    {
      company_id: find("revenue", 2025)?.company_id,
      market: find("revenue", 2025)?.market,
      name: find("revenue", 2025)?.name,
      ticker_or_number: find("revenue", 2025)?.ticker_or_number,
      metric: find("revenue", 2025)?.metric,
      period_start: find("revenue", 2025)?.period_start,
      period_end: find("revenue", 2025)?.period_end,
      fiscal_year: find("revenue", 2025)?.fiscal_year,
      value: find("revenue", 2025)?.value,
      unit: find("revenue", 2025)?.unit,
      currency: find("revenue", 2025)?.currency,
      source: find("revenue", 2025)?.source,
      filed_date: find("revenue", 2025)?.filed_date,
      accession: find("revenue", 2025)?.accession,
    },
    {
      company_id: "00445790",
      market: "UK",
      name: "TESCO PLC",
      ticker_or_number: "TSCO",
      metric: "revenue",
      period_start: "2024-02-25",
      period_end: "2025-02-22",
      fiscal_year: 2025,
      value: 68_190_000_000,
      unit: "GBP",
      currency: "GBP",
      source: "Companies House iXBRL accounts",
      filed_date: "2025-05-01",
      accession: "tx-1",
    },
  );
  assert.equal(find("assets", 2025)?.period_start, null);
});

test("UK extraction picks consolidated group facts over parent-only facts", () => {
  const parsed = parseIxbrl(CONSOLIDATED_SAMPLE);
  assert.equal(parsed.contexts.get("group_cy")?.groupBasis, "consolidated");
  assert.equal(parsed.contexts.get("company_cy")?.groupBasis, "company");
  assert.equal(parsed.contexts.get("seg_cy")?.groupBasis, "other");

  const rows = extractUkFundamentals(
    [toDocument(CONSOLIDATED_SAMPLE, "2026-07-25", "tx-2")],
    { companyNumber: "00445790", tickerOrNumber: "TSCO", name: "TESCO PLC" },
  );
  const find = (metric: string, year: number) =>
    rows.find((row) => row.metric === metric && row.fiscal_year === year);

  // 53-week year: 2025-02-23 to 2026-02-28 (370 days) must be kept.
  assert.equal(find("revenue", 2026)?.value, 73_712_000_000);
  assert.equal(find("revenue", 2026)?.period_start, "2025-02-23");
  assert.equal(find("revenue", 2026)?.period_end, "2026-02-28");
  assert.equal(find("net_income", 2026)?.value, 1_787_000_000);
  assert.equal(find("assets", 2026)?.value, 47_000_000_000);
});

test("UK extraction maps IFRS tags and keeps the filed EUR currency", () => {
  const rows = extractUkFundamentals(
    [toDocument(IFRS_SAMPLE, "2026-04-26", "tx-3")],
    { companyNumber: "00041424", tickerOrNumber: "ULVR", name: "UNILEVER PLC" },
  );
  const find = (metric: string, year: number) =>
    rows.find((row) => row.metric === metric && row.fiscal_year === year);

  assert.equal(find("revenue", 2025)?.value, 50_503_000_000);
  assert.equal(find("revenue", 2025)?.currency, "EUR");
  assert.equal(find("net_income", 2025)?.value, 10_011_000_000);
  assert.equal(find("equity", 2025)?.value, 17_587_000_000);
});

function loadFixture(name: string): EsefDocument {
  const url = new URL(`../../test/fixtures/${name}`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8")) as EsefDocument;
}

test("ESEF saved Tesco filing yields group revenue and net income", () => {
  const rows = extractEsefFundamentals(
    [
      {
        accession: "2138002P5RNKC5W2JZ46-2026-02-28-ESEF-GB-0",
        filedDate: null,
        document: loadFixture("tesco-esef-2026.json"),
      },
    ],
    {
      companyId: "00445790",
      tickerOrNumber: "TSCO",
      name: "TESCO PLC",
      market: "UK",
    },
  );
  const find = (metric: string, year: number) =>
    rows.find((row) => row.metric === metric && row.fiscal_year === year);

  assert.equal(find("revenue", 2026)?.value, 73_712_000_000);
  assert.equal(find("revenue", 2026)?.currency, "GBP");
  assert.equal(find("revenue", 2026)?.period_start, "2025-02-23");
  assert.equal(find("revenue", 2026)?.period_end, "2026-02-28");
  assert.equal(find("revenue", 2025)?.value, 69_916_000_000);
  assert.equal(find("net_income", 2026)?.value, 1_787_000_000);
  assert.equal(find("net_income", 2026)?.period_end, "2026-02-28");
  assert.equal(find("equity", 2026)?.value, 11_457_000_000);
  // Tesco does not tag total assets as a single IFRS concept in this filing.
  assert.equal(find("assets", 2026), undefined);
});

test("ESEF saved Unilever filing yields group revenue, net income, assets, equity", () => {
  const rows = extractEsefFundamentals(
    [
      {
        accession: "549300MKFYEKVRWML317-2026-02-12-ESEF-NL-0",
        filedDate: null,
        document: loadFixture("unilever-esef-2025.json"),
      },
    ],
    {
      companyId: "00041424",
      tickerOrNumber: "ULVR",
      name: "UNILEVER PLC",
      market: "UK",
    },
  );
  const find = (metric: string, year: number) =>
    rows.find((row) => row.metric === metric && row.fiscal_year === year);

  assert.equal(find("revenue", 2025)?.value, 50_503_000_000);
  assert.equal(find("revenue", 2025)?.currency, "EUR");
  assert.equal(find("revenue", 2025)?.period_end, "2025-12-31");
  assert.equal(find("net_income", 2025)?.value, 10_011_000_000);
  assert.equal(find("assets", 2025)?.value, 70_471_000_000);
  assert.equal(find("equity", 2025)?.value, 17_587_000_000);
});

test("mergeFundamentals keeps primary rows and fills missing periods only", () => {
  const primary = extractUkFundamentals(
    [toDocument(SAMPLE, "2025-05-01", "tx-1")],
    { companyNumber: "00445790", tickerOrNumber: "TSCO", name: "TESCO PLC" },
  );
  const fallback = extractEsefFundamentals(
    [
      {
        accession: "esef-1",
        filedDate: null,
        document: loadFixture("tesco-esef-2026.json"),
      },
    ],
    { companyId: "00445790", tickerOrNumber: "TSCO", name: "TESCO PLC", market: "UK" },
  );
  const merged = mergeFundamentals(primary, fallback);
  const rev2025 = merged.filter((row) => row.metric === "revenue" && row.fiscal_year === 2025);
  assert.equal(rev2025.length, 1);
  assert.equal(rev2025[0].source, "Companies House iXBRL accounts");
  assert.ok(merged.some((row) => row.metric === "revenue" && row.fiscal_year === 2026));
});

function ukMockFetch(esefDocument?: EsefDocument): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    const json = (body: unknown) =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    if (url.includes("api.company-information.service.gov.uk/company/") && url.endsWith("/00445790")) {
      return json({ company_name: "TESCO PLC" });
    }
    if (url.includes("/filing-history")) {
      return json({
        items: [
          {
            transaction_id: "tx-paper",
            date: "2026-07-25",
            type: "AA",
            paper_filed: true,
            links: { document_metadata: "https://document-api.company-information.service.gov.uk/document/paper" },
          },
        ],
      });
    }
    if (url.includes("/api/entities/2138002P5RNKC5W2JZ46/filings")) {
      return json({
        data: [
          {
            attributes: {
              fxo_id: "2138002P5RNKC5W2JZ46-2026-02-28-ESEF-GB-0",
              json_url: "/tesco-esef.json",
              period_end: "2026-02-28",
              date_added: "2026-05-27 09:24:34",
            },
          },
        ],
      });
    }
    if (url.endsWith("/tesco-esef.json") && esefDocument) {
      return json(esefDocument);
    }
    return new Response("not found", { status: 404 });
  }) as typeof fetch;
}

test("UK fetch uses Companies House iXBRL group facts when available", async () => {
  const fetcher = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("/filing-history")) {
      return new Response(
        JSON.stringify({
          items: [
            {
              transaction_id: "tx-ixbrl",
              date: "2026-05-01",
              type: "AA",
              paper_filed: false,
              links: { document_metadata: "https://document-api.company-information.service.gov.uk/document/abc" },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("/document/abc/content")) {
      return new Response(CONSOLIDATED_SAMPLE, {
        status: 200,
        headers: { "content-type": "application/xhtml+xml" },
      });
    }
    if (url.includes("/document/abc")) {
      return new Response(
        JSON.stringify({
          id: "abc",
          resources: { "application/xhtml+xml": { content_length: 100 } },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (url.includes("api.company-information.service.gov.uk/company/")) {
      return new Response(JSON.stringify({ company_name: "TESCO PLC" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response("unexpected " + url, { status: 500 });
  }) as typeof fetch;

  const previous = process.env.COMPANIES_HOUSE_API_KEY;
  process.env.COMPANIES_HOUSE_API_KEY = "test-key";
  try {
    const rows = await getFundamentals("UK", "TSCO", { fetch: fetcher });
    const revenue = rows.find((row) => row.metric === "revenue" && row.fiscal_year === 2026);
    assert.equal(revenue?.value, 73_712_000_000);
    assert.equal(revenue?.source, "Companies House iXBRL accounts");
  } finally {
    if (previous === undefined) delete process.env.COMPANIES_HOUSE_API_KEY;
    else process.env.COMPANIES_HOUSE_API_KEY = previous;
  }
});

test("UK fetch falls back to ESEF when Companies House holds PDF-only accounts", async () => {
  const previous = process.env.COMPANIES_HOUSE_API_KEY;
  process.env.COMPANIES_HOUSE_API_KEY = "test-key";
  try {
    const rows = await getFundamentals("UK", "TSCO", {
      fetch: ukMockFetch(loadFixture("tesco-esef-2026.json")),
    });
    const revenue = rows.find((row) => row.metric === "revenue" && row.fiscal_year === 2026);
    const netIncome = rows.find((row) => row.metric === "net_income" && row.fiscal_year === 2026);
    assert.equal(revenue?.value, 73_712_000_000);
    assert.equal(netIncome?.value, 1_787_000_000);
    assert.equal(revenue?.company_id, "00445790");
    assert.equal(revenue?.market, "UK");
    assert.match(revenue?.source ?? "", /ESEF/);
  } finally {
    if (previous === undefined) delete process.env.COMPANIES_HOUSE_API_KEY;
    else process.env.COMPANIES_HOUSE_API_KEY = previous;
  }
});

test("UK resolution covers starter tickers and company numbers", () => {
  assert.equal(resolveUkCompany("TSCO").number, "00445790");
  assert.equal(resolveUkCompany("TSCO").lei, "2138002P5RNKC5W2JZ46");
  assert.equal(resolveUkCompany("ULVR").lei, "549300MKFYEKVRWML317");
  assert.equal(resolveUkCompany("LLOY").number, "SC095000");
  assert.equal(resolveUkCompany("00445790").number, "00445790");
  assert.throws(() => resolveUkCompany("NOPE"), /No UK company mapping/);
});

for (const ticker of ["TSCO", "ULVR", "DGE", "LLOY"]) {
  test(`UK live: ${ticker} from Companies House or ESEF fallback`, async (t) => {
    if (!process.env.COMPANIES_HOUSE_API_KEY) {
      t.skip("COMPANIES_HOUSE_API_KEY is not set");
      return;
    }
    if (process.env.QUALO_SKIP_LIVE === "1") {
      t.skip("QUALO_SKIP_LIVE=1");
      return;
    }
    const rows = await getFundamentals("UK", ticker);
    assert.ok(rows.length > 0, `expected rows for ${ticker}`);
    assert.ok(
      rows.some((row) => row.metric === "revenue"),
      `expected revenue for ${ticker}`,
    );
    assert.ok(
      rows.some((row) => row.metric === "net_income"),
      `expected net_income for ${ticker}`,
    );
  });
}
