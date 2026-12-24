import assert from "node:assert/strict";
import test from "node:test";
import {
  getFundamentals,
  IN_COMPANIES,
  IN_NO_FREE_SOURCE_NOTE,
  lookupCompany,
  listMarketTickers,
  resolveInCompany,
  searchCompanies,
} from "../src/index.js";

test("IN resolution covers NSE symbols, BSE codes and ISINs", () => {
  const reliance = resolveInCompany("RELIANCE");
  assert.deepEqual(reliance, {
    symbol: "RELIANCE",
    bse: "500325",
    isin: "INE002A01018",
    name: "Reliance Industries Ltd.",
  });
  // Lowercase NSE symbol, BSE code and ISIN resolve to the same company.
  assert.equal(resolveInCompany("reliance").symbol, "RELIANCE");
  assert.equal(resolveInCompany("500325").symbol, "RELIANCE");
  assert.equal(resolveInCompany("INE002A01018").symbol, "RELIANCE");
  assert.equal(resolveInCompany("500209").symbol, "INFY");
  assert.throws(() => resolveInCompany("NOPE"), /No IN company mapping/);
  assert.throws(() => resolveInCompany(""), /No IN company mapping/);
});

test("IN directory links the NSE symbol and BSE code as one company on two exchanges", () => {
  const nse = lookupCompany("RELIANCE", { market: "IN" });
  assert.deepEqual(nse, {
    ticker: "RELIANCE",
    market: "IN",
    exchange: "National Stock Exchange of India",
    country: "IN",
    name: "Reliance Industries Ltd.",
    company_id: "INE002A01018",
  });

  const bse = lookupCompany("500325", { market: "IN" });
  assert.equal(bse?.ticker, "500325");
  assert.equal(bse?.exchange, "BSE");
  assert.equal(bse?.country, "IN");
  assert.equal(bse?.name, "Reliance Industries Ltd.");
  // The same ISIN company_id links both listings to one company.
  assert.equal(bse?.company_id, nse?.company_id);

  // Name search returns both exchange listings of the same company.
  const hits = searchCompanies("reliance", { market: "IN" });
  assert.deepEqual(
    hits.map((entry) => entry.ticker).sort(),
    ["500325", "RELIANCE"],
  );
  assert.ok(hits.every((entry) => entry.company_id === "INE002A01018"));

  // Every Indian company has one NSE entry and one BSE entry.
  const inEntries = listMarketTickers("IN");
  assert.equal(inEntries.length, Object.keys(IN_COMPANIES).length * 2);
  const byId = new Map<string, string[]>();
  for (const entry of inEntries) {
    const list = byId.get(entry.company_id) ?? [];
    list.push(entry.exchange);
    byId.set(entry.company_id, list);
  }
  for (const [isin, exchanges] of byId) {
    assert.deepEqual(exchanges.sort(), ["BSE", "National Stock Exchange of India"], isin);
  }
});

test("IN returns no fundamentals rows and makes no network call", async () => {
  let called = false;
  const options = {
    fetch: (async () => {
      called = true;
      return new Response("{}");
    }) as typeof fetch,
  };
  assert.deepEqual(await getFundamentals("IN", "RELIANCE", options), []);
  assert.deepEqual(await getFundamentals("IN", "500325", options), []);
  assert.deepEqual(await getFundamentals("IN", "INE002A01018", options), []);
  assert.equal(called, false);
  await assert.rejects(getFundamentals("IN", "NOPE"), /No IN company mapping/);
  assert.match(IN_NO_FREE_SOURCE_NOTE, /licensed/);
});
