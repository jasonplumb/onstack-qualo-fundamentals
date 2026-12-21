import assert from "node:assert/strict";
import test from "node:test";
import {
  extractNoFundamentals,
  getFundamentals,
  resolveNoCompany,
  type NoAccountRecord,
} from "../src/index.js";

const SAMPLE: NoAccountRecord[] = [
  {
    id: 1,
    journalnr: "2025511111",
    regnskapstype: "KONSERN",
    valuta: "USD",
    regnskapsperiode: { fraDato: "2023-01-01", tilDato: "2023-12-31" },
    resultatregnskapResultat: {
      aarsresultat: 11_904_000_000,
      driftsresultat: {
        driftsinntekter: {
          sumDriftsinntekter: 107_174_000_000,
          salgsinntekter: 106_848_000_000,
        },
      },
    },
    eiendeler: { sumEiendeler: 143_580_000_000 },
    egenkapitalGjeld: { egenkapital: { sumEgenkapital: 48_500_000_000 } },
  },
  {
    // Parent-only accounts for the same period must lose to KONSERN.
    id: 2,
    journalnr: "2025511112",
    regnskapstype: "SELSKAP",
    valuta: "USD",
    regnskapsperiode: { fraDato: "2023-01-01", tilDato: "2023-12-31" },
    resultatregnskapResultat: {
      aarsresultat: 1,
      driftsresultat: {
        driftsinntekter: { sumDriftsinntekter: 1 },
      },
    },
    eiendeler: { sumEiendeler: 1 },
    egenkapitalGjeld: { egenkapital: { sumEgenkapital: 1 } },
  },
  {
    // Consolidated 2024: total operating income is absent, sales revenue is used.
    id: 3,
    journalnr: "2026511113",
    regnskapstype: "KONSERN",
    valuta: "NOK",
    regnskapsperiode: { fraDato: "2024-01-01", tilDato: "2024-12-31" },
    resultatregnskapResultat: {
      aarsresultat: 8_000_000_000,
      driftsresultat: {
        driftsinntekter: { salgsinntekter: 90_000_000_000 },
      },
    },
    eiendeler: { sumEiendeler: 200_000_000_000 },
    egenkapitalGjeld: { egenkapital: { sumEgenkapital: 70_000_000_000 } },
  },
  {
    // A six-month period must be dropped.
    id: 4,
    journalnr: "2026511114",
    regnskapstype: "KONSERN",
    valuta: "NOK",
    regnskapsperiode: { fraDato: "2025-01-01", tilDato: "2025-06-30" },
    resultatregnskapResultat: { aarsresultat: 999 },
    eiendeler: { sumEiendeler: 999 },
    egenkapitalGjeld: { egenkapital: { sumEgenkapital: 999 } },
  },
];

test("NO extraction prefers consolidated accounts and maps Brreg fields", () => {
  const rows = extractNoFundamentals(SAMPLE, {
    companyNumber: "923609016",
    tickerOrNumber: "EQNR",
    name: "EQUINOR ASA",
  });

  const find = (metric: string, year: number) =>
    rows.find((row) => row.metric === metric && row.fiscal_year === year);

  // KONSERN value wins over SELSKAP for 2023.
  assert.equal(find("revenue", 2023)?.value, 107_174_000_000);
  assert.equal(find("net_income", 2023)?.value, 11_904_000_000);
  assert.equal(find("assets", 2023)?.value, 143_580_000_000);
  assert.equal(find("equity", 2023)?.value, 48_500_000_000);

  // 2024 falls back to sales revenue when total operating income is missing.
  assert.equal(find("revenue", 2024)?.value, 90_000_000_000);
  assert.equal(find("revenue", 2024)?.currency, "NOK");

  // The six-month period is not returned.
  assert.equal(find("net_income", 2025), undefined);

  const revenue = find("revenue", 2023);
  assert.deepEqual(
    {
      company_id: revenue?.company_id,
      market: revenue?.market,
      name: revenue?.name,
      ticker_or_number: revenue?.ticker_or_number,
      metric: revenue?.metric,
      period_start: revenue?.period_start,
      period_end: revenue?.period_end,
      fiscal_year: revenue?.fiscal_year,
      value: revenue?.value,
      unit: revenue?.unit,
      currency: revenue?.currency,
      source: revenue?.source,
      filed_date: revenue?.filed_date,
      accession: revenue?.accession,
    },
    {
      company_id: "923609016",
      market: "NO",
      name: "EQUINOR ASA",
      ticker_or_number: "EQNR",
      metric: "revenue",
      period_start: "2023-01-01",
      period_end: "2023-12-31",
      fiscal_year: 2023,
      value: 107_174_000_000,
      unit: "USD",
      currency: "USD",
      source: "Brønnøysund Register Centre annual accounts",
      filed_date: null,
      accession: "2025511111",
    },
  );
  assert.equal(find("assets", 2023)?.period_start, null);
});

test("NO extraction leaves out a metric when the field is missing", () => {
  const rows = extractNoFundamentals(
    [
      {
        id: 9,
        journalnr: "2026000009",
        regnskapstype: "KONSERN",
        valuta: "NOK",
        regnskapsperiode: { fraDato: "2025-01-01", tilDato: "2025-12-31" },
        // A bank-style record with no operating income field.
        resultatregnskapResultat: { aarsresultat: 5_000_000_000 },
        eiendeler: { sumEiendeler: 300_000_000_000 },
        egenkapitalGjeld: { egenkapital: { sumEgenkapital: 40_000_000_000 } },
      },
    ],
    { companyNumber: "984851006", tickerOrNumber: "984851006", name: "DNB BANK ASA" },
  );
  assert.equal(rows.some((row) => row.metric === "revenue"), false);
  assert.equal(rows.filter((row) => row.metric === "net_income").length, 1);
});

test("NO resolution covers starter tickers and organisation numbers", () => {
  assert.equal(resolveNoCompany("EQNR").number, "923609016");
  assert.equal(resolveNoCompany("923609016").number, "923609016");
  assert.throws(() => resolveNoCompany("NOPE"), /No NO company mapping/);
  assert.throws(() => resolveNoCompany("12345"), /No NO company mapping/);
});

function mockFetch(body: unknown, status = 200): typeof fetch {
  return (async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    })) as typeof fetch;
}

test("NO fetch returns mapped annual figures from mocked Brreg responses", async () => {
  const fetcher = mockFetch;
  let call = 0;
  const options = {
    fetch: (async (input: string | URL | Request) => {
      call += 1;
      const url = String(input);
      if (url.includes("/enheter/")) {
        return mockFetch({ organisasjonsnummer: "923609016", navn: "EQUINOR ASA" })(input);
      }
      return mockFetch(SAMPLE)(input);
    }) as typeof fetch,
  };
  const rows = await getFundamentals("NO", "EQNR", options);
  assert.equal(call, 2);
  assert.ok(rows.length > 0);
  assert.equal(rows[0].source, "Brønnøysund Register Centre annual accounts");
  assert.ok(fetcher);
});

for (const [ticker, org] of [
  ["EQNR", "923609016"],
  ["TEL", "982463718"],
] as const) {
  test(`NO live: ${ticker} annual accounts from Brreg`, async (t) => {
    if (process.env.QUALO_SKIP_LIVE === "1") {
      t.skip("QUALO_SKIP_LIVE=1");
      return;
    }
    const rows = await getFundamentals("NO", ticker);
    assert.ok(rows.length > 0, `expected rows for ${ticker}`);
    const latest = rows
      .filter((row) => row.metric === "revenue")
      .sort((a, b) => b.fiscal_year - a.fiscal_year)[0];
    assert.ok(latest && latest.value > 0);
    assert.ok(latest.fiscal_year >= 2023);
    for (const metric of ["revenue", "net_income", "assets", "equity"]) {
      assert.ok(
        rows.some((row) => row.metric === metric),
        `expected ${metric} for ${ticker}`,
      );
    }
    assert.equal(latest.company_id, org);
    assert.equal(latest.source, "Brønnøysund Register Centre annual accounts");
    const byNumber = await getFundamentals("NO", org);
    assert.ok(byNumber.length > 0);
  });
}
