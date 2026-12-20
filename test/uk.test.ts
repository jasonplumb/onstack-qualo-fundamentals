import assert from "node:assert/strict";
import test from "node:test";
import {
  getFundamentals,
  parseIxbrl,
  extractUkFundamentals,
  resolveUkCompany,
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
  assert.equal(parsed.contexts.get("cy_inst")?.instant, "2025-02-22");
  assert.equal(parsed.contexts.get("segmented")?.dimensional, true);
  assert.equal(parsed.units.get("gbp"), "GBP");
  const turnover = parsed.facts.find(
    (fact) => fact.localName === "TurnoverRevenue",
  );
  assert.equal(turnover?.value, 68_190_000_000);
  assert.equal(turnover?.prefix, "core");

  const negative = parseIxbrl(
    `<ix:nonFraction name="core:ProfitLoss" contextRef="cy" unitRef="gbp" scale="3" sign="-">(1,234)</ix:nonFraction>`,
  );
  assert.equal(negative.facts[0].value, -1_234_000);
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

test("UK resolution covers starter tickers and company numbers", () => {
  assert.equal(resolveUkCompany("TSCO").number, "00445790");
  assert.equal(resolveUkCompany("LLOY").number, "SC095000");
  assert.equal(resolveUkCompany("00445790").number, "00445790");
  assert.throws(() => resolveUkCompany("NOPE"), /No UK company mapping/);
});

for (const ticker of ["TSCO", "DGE", "LLOY"]) {
  test(`UK live: ${ticker} from Companies House`, async (t) => {
    if (!process.env.COMPANIES_HOUSE_API_KEY) {
      t.skip("COMPANIES_HOUSE_API_KEY is not set");
      return;
    }
    const rows = await getFundamentals("UK", ticker);
    assert.ok(rows.length > 0, `expected rows for ${ticker}`);
    assert.ok(
      rows.some((row) => row.metric === "assets"),
      `expected assets for ${ticker}`,
    );
    assert.equal(rows[0].source, "Companies House iXBRL accounts");
  });
}
