import assert from "node:assert/strict";
import test from "node:test";
import {
  BR_DFP_BASE_URL,
  BR_SOURCE,
  extractBrFundamentals,
  getFundamentals,
  resolveBrCompany,
  type BrStatements,
} from "../src/index.js";
import { buildZip } from "./zipTestHelper.js";

const CNPJ = "33000167000101";

const STATEMENTS: BrStatements = {
  DRE_con: [
    {
      CNPJ_CIA: "33.000.167/0001-01",
      DT_REFER: "2026-12-31",
      VERSAO: "1",
      DENOM_CIA: "PETROLEO BRASILEIRO S.A. PETROBRAS",
      CD_CVM: "009512",
      GRUPO_DFP: "DF Consolidado - Demonstração do Resultado",
      MOEDA: "REAL",
      ESCALA_MOEDA: "MIL",
      ORDEM_EXERC: "ÚLTIMO",
      DT_INI_EXERC: "2025-01-01",
      DT_FIM_EXERC: "2025-12-31",
      CD_CONTA: "3.01",
      DS_CONTA: "Receita de Venda de Bens e/ou Serviços",
      VL_CONTA: "490000.0000000000",
    },
    {
      CNPJ_CIA: "33.000.167/0001-01",
      DT_REFER: "2026-12-31",
      VERSAO: "1",
      DENOM_CIA: "PETROLEO BRASILEIRO S.A. PETROBRAS",
      MOEDA: "REAL",
      ESCALA_MOEDA: "MIL",
      ORDEM_EXERC: "PENÚLTIMO",
      DT_INI_EXERC: "2024-01-01",
      DT_FIM_EXERC: "2024-12-31",
      CD_CONTA: "3.01",
      DS_CONTA: "Receita de Venda de Bens e/ou Serviços",
      VL_CONTA: "450000.0000000000",
    },
    {
      CNPJ_CIA: "33.000.167/0001-01",
      DT_REFER: "2026-12-31",
      VERSAO: "2",
      DENOM_CIA: "PETROLEO BRASILEIRO S.A. PETROBRAS",
      MOEDA: "REAL",
      ESCALA_MOEDA: "MIL",
      ORDEM_EXERC: "PENÚLTIMO",
      DT_INI_EXERC: "2024-01-01",
      DT_FIM_EXERC: "2024-12-31",
      CD_CONTA: "3.01",
      DS_CONTA: "Receita de Venda de Bens e/ou Serviços",
      VL_CONTA: "451000.0000000000",
    },
    {
      CNPJ_CIA: "33.000.167/0001-01",
      DT_REFER: "2026-12-31",
      VERSAO: "1",
      MOEDA: "REAL",
      ESCALA_MOEDA: "MIL",
      ORDEM_EXERC: "ÚLTIMO",
      DT_INI_EXERC: "2025-01-01",
      DT_FIM_EXERC: "2025-12-31",
      CD_CONTA: "3.11",
      DS_CONTA: "Lucro/Prejuízo Consolidado do Período",
      VL_CONTA: "32000.0000000000",
    },
  ],
  DRE_ind: [
    {
      // Individual revenue must lose to the consolidated row.
      CNPJ_CIA: "33.000.167/0001-01",
      DT_REFER: "2026-12-31",
      VERSAO: "1",
      MOEDA: "REAL",
      ESCALA_MOEDA: "MIL",
      ORDEM_EXERC: "ÚLTIMO",
      DT_INI_EXERC: "2025-01-01",
      DT_FIM_EXERC: "2025-12-31",
      CD_CONTA: "3.01",
      DS_CONTA: "Receita de Venda de Bens e/ou Serviços",
      VL_CONTA: "300000.0000000000",
    },
  ],
  BPA_con: [
    {
      CNPJ_CIA: "33.000.167/0001-01",
      DT_REFER: "2026-12-31",
      VERSAO: "1",
      MOEDA: "REAL",
      ESCALA_MOEDA: "MIL",
      ORDEM_EXERC: "ÚLTIMO",
      DT_FIM_EXERC: "2025-12-31",
      CD_CONTA: "1",
      DS_CONTA: "Ativo Total",
      VL_CONTA: "1100000.0000000000",
    },
    {
      // Another company in the same archive must be ignored.
      CNPJ_CIA: "33.592.510/0001-54",
      DT_REFER: "2026-12-31",
      VERSAO: "1",
      MOEDA: "REAL",
      ESCALA_MOEDA: "MIL",
      ORDEM_EXERC: "ÚLTIMO",
      DT_FIM_EXERC: "2025-12-31",
      CD_CONTA: "1",
      DS_CONTA: "Ativo Total",
      VL_CONTA: "1.0",
    },
  ],
  BPP_con: [
    {
      CNPJ_CIA: "33.000.167/0001-01",
      DT_REFER: "2026-12-31",
      VERSAO: "1",
      MOEDA: "REAL",
      ESCALA_MOEDA: "MIL",
      ORDEM_EXERC: "ÚLTIMO",
      DT_FIM_EXERC: "2025-12-31",
      CD_CONTA: "2.03",
      DS_CONTA: "Patrimônio Líquido Consolidado",
      VL_CONTA: "400000.0000000000",
    },
  ],
};

test("BR extraction prefers consolidated rows, latest version and MIL scale", () => {
  const rows = extractBrFundamentals(STATEMENTS, {
    cnpj: CNPJ,
    tickerOrNumber: "PETR4",
    fallbackName: "PETROLEO BRASILEIRO S.A. PETROBRAS",
  });
  const find = (metric: string, year: number) =>
    rows.find((row) => row.metric === metric && row.fiscal_year === year);

  // Consolidated 490,000 thousand BRL, not individual 300,000.
  assert.equal(find("revenue", 2025)?.value, 490_000_000);
  assert.equal(find("revenue", 2025)?.currency, "BRL");
  assert.equal(find("revenue", 2025)?.period_start, "2025-01-01");
  assert.equal(find("revenue", 2025)?.period_end, "2025-12-31");
  // Restated prior year uses version 2.
  assert.equal(find("revenue", 2024)?.value, 451_000_000);
  assert.equal(find("net_income", 2025)?.value, 32_000_000);
  assert.equal(find("assets", 2025)?.value, 1_100_000_000);
  assert.equal(find("assets", 2025)?.period_start, null);
  assert.equal(find("equity", 2025)?.value, 400_000_000);
  const revenue = find("revenue", 2025);
  assert.deepEqual(
    {
      company_id: revenue?.company_id,
      market: revenue?.market,
      name: revenue?.name,
      ticker_or_number: revenue?.ticker_or_number,
      source: revenue?.source,
      filed_date: revenue?.filed_date,
      accession: revenue?.accession,
    },
    {
      company_id: CNPJ,
      market: "BR",
      name: "PETROLEO BRASILEIRO S.A. PETROBRAS",
      ticker_or_number: "PETR4",
      source: BR_SOURCE,
      filed_date: null,
      accession: "2026-12-31-v1",
    },
  );
});

test("BR resolution covers tickers and CNPJs", () => {
  assert.equal(resolveBrCompany("PETR4").cnpj, CNPJ);
  assert.equal(resolveBrCompany("petr4").cnpj, CNPJ);
  assert.equal(resolveBrCompany("33.000.167/0001-01").cnpj, CNPJ);
  assert.equal(resolveBrCompany("33000167000101").cnpj, CNPJ);
  assert.throws(() => resolveBrCompany("NOPE"), /No BR company mapping/);
  assert.throws(() => resolveBrCompany("12345"), /No BR company mapping/);
});

function brCsv(rows: Record<string, string>[]): string {
  const header = [
    "CNPJ_CIA",
    "DT_REFER",
    "VERSAO",
    "DENOM_CIA",
    "CD_CVM",
    "GRUPO_DFP",
    "MOEDA",
    "ESCALA_MOEDA",
    "ORDEM_EXERC",
    "DT_INI_EXERC",
    "DT_FIM_EXERC",
    "CD_CONTA",
    "DS_CONTA",
    "VL_CONTA",
  ];
  const lines = [header.join(";")];
  for (const row of rows) {
    lines.push(header.map((key) => row[key] ?? "").join(";"));
  }
  return lines.join("\r\n");
}

test("BR fetch reads a mocked CVM DFP ZIP archive", async () => {
  const zip = buildZip([
    {
      name: "dfp_cia_aberta_2026/dfp_cia_aberta_DRE_con_2026.csv",
      content: brCsv(STATEMENTS.DRE_con ?? []),
    },
    {
      name: "dfp_cia_aberta_2026/dfp_cia_aberta_BPA_con_2026.csv",
      content: brCsv(STATEMENTS.BPA_con ?? []),
    },
    {
      name: "dfp_cia_aberta_2026/dfp_cia_aberta_BPP_con_2026.csv",
      content: brCsv(STATEMENTS.BPP_con ?? []),
    },
  ]);
  let requested = "";
  const options = {
    fiscalYear: 2026,
    fetch: (async (input: string | URL | Request) => {
      requested = String(input);
      return new Response(zip, {
        status: 200,
        headers: { "content-type": "application/zip" },
      });
    }) as typeof fetch,
  };
  const rows = await getFundamentals("BR", "PETR4", options);
  assert.equal(
    requested,
    `${BR_DFP_BASE_URL}/dfp_cia_aberta_2026.zip`,
  );
  assert.equal(
    rows.find((row) => row.metric === "revenue" && row.fiscal_year === 2025)?.value,
    490_000_000,
  );
  assert.equal(
    rows.find((row) => row.metric === "assets" && row.fiscal_year === 2025)?.value,
    1_100_000_000,
  );
  assert.ok(rows.every((row) => row.market === "BR"));
  assert.ok(rows.every((row) => row.source === BR_SOURCE));
});

test("BR fetch falls back to the previous archive on 404", async () => {
  const zip = buildZip([
    {
      name: "dfp_cia_aberta_2025/DRE_con_2025.csv",
      content: brCsv(STATEMENTS.DRE_con ?? []),
    },
  ]);
  const urls: string[] = [];
  const options = {
    fiscalYear: 2025,
    fetch: (async (input: string | URL | Request) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("dfp_cia_aberta_2025.zip")) {
        return new Response(zip, {
          status: 200,
          headers: { "content-type": "application/zip" },
        });
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch,
  };
  const rows = await getFundamentals("BR", CNPJ, options);
  assert.equal(urls.length, 1);
  assert.ok(rows.some((row) => row.metric === "revenue"));
});
