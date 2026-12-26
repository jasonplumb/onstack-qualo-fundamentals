import assert from "node:assert/strict";
import test from "node:test";
import {
  extractBrFundamentals,
  extractEsefFundamentals,
  extractJpFundamentals,
  extractUkFundamentals,
  extractUsFundamentals,
  parseIxbrl,
  type CompanyFacts,
  type EsefDocument,
  type JpFact,
  type UkDocument,
  type UkFact,
} from "../src/index.js";

function ukDocument(html: string): UkDocument {
  const parsed = parseIxbrl(html);
  const facts: UkFact[] = parsed.facts.map((fact) => ({
    ...fact,
    parsedContext: parsed.contexts.get(fact.contextRef) ?? null,
    unit: fact.unitRef ? (parsed.units.get(fact.unitRef) ?? null) : null,
  }));
  return {
    filedDate: "2026-05-01",
    accession: "tx-ps-1",
    parsed: { contexts: parsed.contexts, units: parsed.units, facts },
  };
}

const US_FACTS: CompanyFacts = {
  entityName: "Example Inc.",
  facts: {
    "us-gaap": {
      Assets: {
        units: {
          USD: [
            {
              end: "2025-12-31",
              val: 5000,
              accn: "a",
              fy: 2025,
              fp: "FY",
              form: "10-K",
              filed: "2026-02-15",
            },
          ],
        },
      },
      EarningsPerShareDiluted: {
        units: {
          "USD/shares": [
            {
              start: "2024-01-01",
              end: "2024-12-31",
              val: 4,
              accn: "fy24",
              fy: 2024,
              fp: "FY",
              form: "10-K",
              filed: "2025-02-15",
            },
            {
              start: "2025-01-01",
              end: "2025-03-31",
              val: 1,
              accn: "q125",
              fy: 2025,
              fp: "Q1",
              form: "10-Q",
              filed: "2025-05-01",
            },
            {
              start: "2025-01-01",
              end: "2025-06-30",
              val: 2.1,
              accn: "q225",
              fy: 2025,
              fp: "Q2",
              form: "10-Q",
              filed: "2025-08-01",
            },
            {
              start: "2025-04-01",
              end: "2025-06-30",
              val: 1.1,
              accn: "q225",
              fy: 2025,
              fp: "Q2",
              form: "10-Q",
              filed: "2025-08-01",
            },
            {
              start: "2025-01-01",
              end: "2025-12-31",
              val: 4.4,
              accn: "fy25",
              fy: 2025,
              fp: "FY",
              form: "10-K",
              filed: "2026-02-15",
            },
            {
              start: "2026-01-01",
              end: "2026-03-31",
              val: 1.1,
              accn: "q126",
              fy: 2026,
              fp: "Q1",
              form: "10-Q",
              filed: "2026-05-01",
            },
            {
              start: "2026-01-01",
              end: "2026-06-30",
              val: 2.3,
              accn: "q226",
              fy: 2026,
              fp: "Q2",
              form: "10-Q",
              filed: "2026-08-01",
            },
            {
              start: "2026-04-01",
              end: "2026-06-30",
              val: 1.2,
              accn: "q226",
              fy: 2026,
              fp: "Q2",
              form: "10-Q",
              filed: "2026-08-01",
            },
          ],
        },
      },
      WeightedAverageNumberOfSharesOutstandingBasic: {
        units: {
          shares: [
            {
              start: "2025-01-01",
              end: "2025-12-31",
              val: 1100,
              accn: "fy25",
              fy: 2025,
              fp: "FY",
              form: "10-K",
              filed: "2026-02-15",
            },
          ],
        },
      },
      WeightedAverageNumberOfDilutedSharesOutstanding: {
        units: {
          shares: [
            {
              start: "2025-01-01",
              end: "2025-12-31",
              val: 1000,
              accn: "fy25",
              fy: 2025,
              fp: "FY",
              form: "10-K",
              filed: "2026-02-15",
            },
          ],
        },
      },
    },
    dei: {
      EntityCommonStockSharesOutstanding: {
        units: {
          shares: [
            {
              end: "2026-02-10",
              val: 950,
              accn: "fy25",
              fy: 2025,
              fp: "FY",
              form: "10-K",
              filed: "2026-02-15",
            },
          ],
        },
      },
    },
  },
};

test("US extraction returns annual diluted EPS, TTM EPS, outstanding and weighted shares", () => {
  const rows = extractUsFundamentals(US_FACTS, {
    companyId: "CIK0000000001",
    tickerOrNumber: "EX",
  });
  const find = (metric: string, year?: number) =>
    rows.find(
      (row) =>
        row.metric === metric && (year === undefined || row.fiscal_year === year),
    );

  assert.equal(find("diluted_eps", 2024)?.value, 4);
  assert.equal(find("diluted_eps", 2025)?.value, 4.4);
  assert.equal(find("diluted_eps", 2025)?.unit, "USD/shares");
  assert.equal(find("diluted_eps", 2025)?.currency, "USD");
  assert.equal(find("diluted_eps", 2025)?.period_start, "2025-01-01");
  assert.equal(find("diluted_eps", 2025)?.period_end, "2025-12-31");
  // The Q facts must not be returned as annual diluted EPS.
  assert.equal(rows.filter((row) => row.metric === "diluted_eps").length, 2);

  const ttm = find("diluted_eps_ttm");
  assert.equal(ttm?.value, 4.6);
  assert.equal(ttm?.period_start, "2025-07-01");
  assert.equal(ttm?.period_end, "2026-06-30");
  assert.equal(ttm?.fiscal_year, 2026);
  assert.equal(ttm?.unit, "USD/shares");

  const weighted = find("weighted_average_shares", 2025);
  assert.equal(weighted?.value, 1000);
  assert.equal(weighted?.unit, "shares");
  assert.equal(weighted?.currency, "USD");
  assert.equal(weighted?.period_start, "2025-01-01");

  const outstanding = find("shares_outstanding", 2026);
  assert.equal(outstanding?.value, 950);
  assert.equal(outstanding?.unit, "shares");
  assert.equal(outstanding?.currency, "USD");
  assert.equal(outstanding?.period_start, null);
  assert.equal(outstanding?.period_end, "2026-02-10");
});

test("Canada 40-F IFRS facts return diluted EPS and shares", () => {
  const facts: CompanyFacts = {
    entityName: "Example Bank",
    facts: {
      "ifrs-full": {
        Assets: {
          units: {
            CAD: [
              {
                end: "2025-10-31",
                val: 100,
                accn: "a",
                fy: 2025,
                fp: "FY",
                form: "40-F",
                filed: "2025-12-01",
              },
            ],
          },
        },
        EarningsPerShareDiluted: {
          units: {
            "CAD/shares": [
              {
                start: "2024-11-01",
                end: "2025-10-31",
                val: 8.5,
                accn: "a",
                fy: 2025,
                fp: "FY",
                form: "40-F",
                filed: "2025-12-01",
              },
            ],
          },
        },
        NumberOfSharesOutstanding: {
          units: {
            shares: [
              {
                end: "2025-10-31",
                val: 500,
                accn: "a",
                fy: 2025,
                fp: "FY",
                form: "40-F",
                filed: "2025-12-01",
              },
            ],
          },
        },
        WeightedAverageNumberOfDilutedSharesOutstanding: {
          units: {
            shares: [
              {
                start: "2024-11-01",
                end: "2025-10-31",
                val: 495,
                accn: "a",
                fy: 2025,
                fp: "FY",
                form: "40-F",
                filed: "2025-12-01",
              },
            ],
          },
        },
      },
    },
  };
  const rows = extractUsFundamentals(facts, {
    companyId: "CIK0001000275",
    tickerOrNumber: "RY",
    market: "CA",
    source: "SEC XBRL companyfacts (Form 40-F)",
  });
  const find = (metric: string) => rows.find((row) => row.metric === metric);
  assert.equal(find("diluted_eps")?.value, 8.5);
  assert.equal(find("diluted_eps")?.unit, "CAD/shares");
  assert.equal(find("shares_outstanding")?.value, 500);
  assert.equal(find("shares_outstanding")?.currency, "CAD");
  assert.equal(find("shares_outstanding")?.market, "CA");
  assert.equal(find("weighted_average_shares")?.value, 495);
  assert.equal(find("diluted_eps_ttm")?.value, 8.5);
});

const UK_HTML = `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml"
  xmlns:ix="http://www.xbrl.org/2013/inlineXBRL"
  xmlns:xbrli="http://www.xbrl.org/2003/instance"
  xmlns:core="http://xbrl.frc.org.uk/FRS-102/2024-01-01/core"
  xmlns:ifrs-full="http://xbrl.ifrs.org/taxonomy/2024-03-27/ifrs-full">
<body>
  <xbrli:context id="fy">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">00445790</xbrli:identifier></xbrli:entity>
    <xbrli:period><xbrli:startDate>2025-01-01</xbrli:startDate><xbrli:endDate>2025-12-31</xbrli:endDate></xbrli:period>
  </xbrli:context>
  <xbrli:context id="inst">
    <xbrli:entity><xbrli:identifier scheme="http://www.companieshouse.gov.uk/">00445790</xbrli:identifier></xbrli:entity>
    <xbrli:period><xbrli:instant>2025-12-31</xbrli:instant></xbrli:period>
  </xbrli:context>
  <xbrli:unit id="gbp"><xbrli:measure>iso4217:GBP</xbrli:measure></xbrli:unit>
  <xbrli:unit id="gbpShares">
    <xbrli:divide>
      <xbrli:unitNumerator><xbrli:measure>iso4217:GBP</xbrli:measure></xbrli:unitNumerator>
      <xbrli:unitDenominator><xbrli:measure>xbrli:shares</xbrli:measure></xbrli:unitDenominator>
    </xbrli:divide>
  </xbrli:unit>
  <xbrli:unit id="shares"><xbrli:measure>xbrli:shares</xbrli:measure></xbrli:unit>
  <ix:nonFraction name="core:TurnoverRevenue" contextRef="fy" unitRef="gbp" scale="6">1,000</ix:nonFraction>
  <ix:nonFraction name="core:DilutedEarningsLossPerShare" contextRef="fy" unitRef="gbpShares">12.34</ix:nonFraction>
  <ix:nonFraction name="core:NumberOrdinarySharesInIssueExcludingTreasuryOwnShares" contextRef="inst" unitRef="shares">950,000,000</ix:nonFraction>
  <ix:nonFraction name="ifrs-full:WeightedAverageNumberOfDilutedSharesOutstanding" contextRef="fy" unitRef="shares">940,000,000</ix:nonFraction>
</body>
</html>`;

test("UK iXBRL extraction returns diluted EPS, outstanding and weighted shares", () => {
  const rows = extractUkFundamentals([ukDocument(UK_HTML)], {
    companyNumber: "00445790",
    tickerOrNumber: "TSCO",
    name: "TESCO PLC",
  });
  const find = (metric: string) => rows.find((row) => row.metric === metric);
  assert.equal(find("diluted_eps")?.value, 12.34);
  assert.equal(find("diluted_eps")?.unit, "GBP/shares");
  assert.equal(find("diluted_eps")?.currency, "GBP");
  assert.equal(find("diluted_eps")?.period_start, "2025-01-01");
  assert.equal(find("shares_outstanding")?.value, 950_000_000);
  assert.equal(find("shares_outstanding")?.unit, "shares");
  assert.equal(find("shares_outstanding")?.currency, "GBP");
  assert.equal(find("shares_outstanding")?.period_start, null);
  assert.equal(find("weighted_average_shares")?.value, 940_000_000);
  assert.equal(find("weighted_average_shares")?.unit, "shares");
});

function esefDoc(facts: { concept: string; period: string; unit: string; value: number }[]): EsefDocument {
  return {
    facts: facts.map((fact) => ({
      value: fact.value,
      dimensions: {
        concept: fact.concept,
        period: fact.period,
        unit: fact.unit,
      },
    })),
  };
}

test("ESEF extraction returns diluted EPS and share counts in EUR", () => {
  const doc = esefDoc([
    {
      concept: "ifrs-full:Revenue",
      period: "2025-01-01T00:00:00/2026-01-01T00:00:00",
      unit: "iso4217:EUR",
      value: 1000,
    },
    {
      concept: "ifrs-full:EarningsPerShareDiluted",
      period: "2025-01-01T00:00:00/2026-01-01T00:00:00",
      unit: "iso4217:EUR/xbrli:shares",
      value: 1.23,
    },
    {
      concept: "ifrs-full:WeightedAverageNumberOfDilutedSharesOutstanding",
      period: "2025-01-01T00:00:00/2026-01-01T00:00:00",
      unit: "xbrli:shares",
      value: 980000,
    },
    {
      concept: "ifrs-full:NumberOfSharesOutstanding",
      period: "2026-01-01T00:00:00",
      unit: "xbrli:shares",
      value: 1000000,
    },
  ]);
  const rows = extractEsefFundamentals(
    [{ accession: "esef-ps-1", filedDate: "2026-03-01", document: doc }],
    {
      companyId: "724500Y6DUVHQD6OXN27",
      tickerOrNumber: "ASML",
      name: "ASML HOLDING N.V.",
      market: "EU",
    },
  );
  const find = (metric: string) => rows.find((row) => row.metric === metric);
  assert.equal(find("diluted_eps")?.value, 1.23);
  assert.equal(find("diluted_eps")?.unit, "EUR/shares");
  assert.equal(find("diluted_eps")?.currency, "EUR");
  assert.equal(find("diluted_eps")?.period_end, "2025-12-31");
  assert.equal(find("weighted_average_shares")?.value, 980000);
  assert.equal(find("weighted_average_shares")?.unit, "shares");
  assert.equal(find("weighted_average_shares")?.currency, "EUR");
  assert.equal(find("shares_outstanding")?.value, 1000000);
  assert.equal(find("shares_outstanding")?.period_start, null);
  assert.equal(find("shares_outstanding")?.period_end, "2025-12-31");
});

test("Brazil DFP extraction returns outstanding shares and no invented EPS", () => {
  const rows = extractBrFundamentals(
    {
      "DRE_con": [
        {
          CNPJ_CIA: "33.000.167/0001-01",
          DT_REFER: "2024-12-31",
          VERSAO: "1",
          DENOM_CIA: "PETROLEO BRASILEIRO S.A. PETROBRAS",
          MOEDA: "REAL",
          DT_INI_EXERC: "2024-01-01",
          DT_FIM_EXERC: "2024-12-31",
          CD_CONTA: "3.99.02",
          VL_CONTA: "9.5700000000",
          ESCALA_MOEDA: "MIL",
        },
      ],
      composicao_capital: [
        {
          CNPJ_CIA: "33.000.167/0001-01",
          DT_REFER: "2024-12-31",
          VERSAO: "0",
          DENOM_CIA: "PETROLEO BRASILEIRO S.A. PETROBRAS",
          QT_ACAO_TOTAL_CAP_INTEGR: "1",
          QT_ACAO_TOTAL_TESOURO: "0",
        },
        {
          CNPJ_CIA: "33.000.167/0001-01",
          DT_REFER: "2024-12-31",
          VERSAO: "1",
          DENOM_CIA: "PETROLEO BRASILEIRO S.A. PETROBRAS",
          QT_ACAO_TOTAL_CAP_INTEGR: "13044496930",
          QT_ACAO_TOTAL_TESOURO: "155764169",
        },
      ],
    },
    {
      cnpj: "33.000.167/0001-01",
      tickerOrNumber: "PETR4",
      fallbackName: "PETROBRAS",
    },
  );
  const shares = rows.find((row) => row.metric === "shares_outstanding");
  assert.equal(shares?.value, 13044496930 - 155764169);
  assert.equal(shares?.unit, "shares");
  assert.equal(shares?.currency, "BRL");
  assert.equal(shares?.period_end, "2024-12-31");
  assert.equal(shares?.filed_date, null);
  assert.match(shares?.accession ?? "", /-v1$/);
  // The DRE 3.99.02 row is class-specific diluted EPS; the adapter does not
  // pick a share class, so diluted EPS stays absent.
  assert.equal(rows.some((row) => row.metric === "diluted_eps"), false);
});

test("Japan EDINET extraction returns diluted EPS and issued shares", () => {
  const facts: JpFact[] = [
    {
      elementId: "jpcrp_cor:DilutedEarningsPerShareSummaryOfBusinessResults",
      label: "1株当たり当期純利益（希薄化後）",
      contextId: "CurrentYearDuration",
      relativeYear: "当期",
      consolidation: "連結",
      periodType: "期間",
      unitId: "JPY",
      unit: "円",
      value: "500.25",
    },
    {
      elementId: "jpcrp_cor:TotalNumberOfIssuedSharesSummaryOfBusinessResults",
      label: "発行済株式総数",
      contextId: "CurrentYearInstant",
      relativeYear: "当期",
      consolidation: "連結",
      periodType: "時点",
      unitId: "shares",
      unit: "株",
      value: "1,000,000",
    },
  ];
  const rows = extractJpFundamentals(facts, {
    edinetCode: "E02144",
    tickerOrNumber: "7203",
    fallbackName: "TOYOTA MOTOR CORPORATION",
    periodStart: "2025-04-01",
    periodEnd: "2026-03-31",
    filedDate: "2026-06-18",
    docID: "S100TEST",
  });
  const eps = rows.find((row) => row.metric === "diluted_eps");
  assert.equal(eps?.value, 500.25);
  assert.equal(eps?.unit, "JPY/shares");
  assert.equal(eps?.currency, "JPY");
  const shares = rows.find((row) => row.metric === "shares_outstanding");
  assert.equal(shares?.value, 1_000_000);
  assert.equal(shares?.unit, "shares");
  assert.equal(shares?.currency, "JPY");
  assert.equal(shares?.period_start, null);

  // A filed dash means "not applicable" and must not become zero.
  const dash = extractJpFundamentals(
    [{ ...facts[0], value: "-" }],
    {
      edinetCode: "E02144",
      tickerOrNumber: "7203",
      periodStart: "2025-04-01",
      periodEnd: "2026-03-31",
      filedDate: "2026-06-18",
      docID: "S100TEST",
    },
  );
  assert.equal(dash.some((row) => row.metric === "diluted_eps"), false);
});
