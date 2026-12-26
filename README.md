# onstack-qualo-fundamentals

Turns public filings and official open data into one schema. It reads:

- **US**: SEC XBRL `companyfacts` (no API key; needs a User-Agent with a contact email).
- **UK**: Companies House iXBRL accounts, through the public Data API and Document API. When Companies House holds only PDF group accounts (Tesco, Unilever), it reads the UKSEF annual report from the FCA filing index at filings.xbrl.org.
- **EU**: ESEF annual reports (IFRS) for listed companies in the EU and EEA, through the xBRL-JSON index at filings.xbrl.org (no key).
- **Canada (`CA`)**: SEC Form 40-F `companyfacts` for Canadian companies listed in the US (no extra key; uses `SEC_USER_AGENT`).
- **Norway (`NO`)**: Brønnøysund Register Centre annual accounts (no API key).
- **Brazil (`BR`)**: CVM open data DFP annual statements from the yearly CSV/ZIP archive (no API key; ODbL).
- **Japan (`JP`)**: EDINET API v2 annual securities reports (XBRL-to-CSV, PDL 1.0; needs a free `EDINET_API_KEY`).
- **Netherlands (`NL`)**: KVK open financial statements dataset, adopted XBRL filings mapped to fields (no API key; CC BY 4.0; limited coverage).
- **Korea (`KR`)**: OpenDART (Financial Supervisory Service) annual financial statements for KRX KOSPI and KOSDAQ listed companies (needs a free `DART_API_KEY`). Directory entries carry the 6-digit code, the English name and the Korean name.
- **India (`IN`)**: NSE and BSE listed-company directory and company profile (NSE symbol, BSE code and ISIN linked as one company). No fundamentals rows: no free official source for Indian listed-company results allows commercial display and storage, so every metric shows "No data".
- **Taiwan prices and dividends (`TW`)**: TWSE OpenAPI (no API key).
- **FX**: ECB euro foreign exchange reference rates (no API key).
- **Company and ticker directory**: a searchable list of tickers and companies across every covered market, with exchange, country, name and canonical id.

It returns annual figures for `revenue`, `net_income`, `assets` and `equity`, plus `diluted_eps`, `shares_outstanding` and `weighted_average_shares` where the official source publishes them. `diluted_eps_ttm` is also returned for the US and Canada (SEC periodic facts) when trailing-twelve-month data can be built from filed annual, year-to-date and quarterly EPS figures. Missing figures are left out, so callers show "No data"; no value is guessed. It also returns end-of-day quotes, dividend distributions and daily FX reference rates. See [docs/free-data-sources.md](docs/free-data-sources.md) for the research on which free sources are legal to use, their terms and their limits.

MIT licence. No keys or secrets are stored in this repository.

## Install

```bash
npm install github:onstack-ventures/qualo-fundamentals#v1.5.0
```

The package builds itself on install (`prepare` script) and also ships its built `dist/src` files at the tag.

## Environment

| Variable | Needed for | Notes |
| --- | --- | --- |
| `SEC_USER_AGENT` | US and CA adapters | User-Agent header with a contact email, for example `Qualo Fundamentals you@example.com`. The SEC asks for this so it can reach you. |
| `COMPANIES_HOUSE_API_KEY` | UK adapter | Free key from <https://developer.company-information.service.gov.uk/>. Sent as HTTP Basic auth (key as username, empty password). |
| `EDINET_API_KEY` | JP adapter | Free EDINET API key from the FSA EDINET site (<https://disclosure2dl.edinet-fsa.go.jp/>). Register an EDINET account, then copy the API key shown on the site. Sent as the `Subscription-Key` query parameter. |
| `DART_API_KEY` | KR adapter | Free OpenDART API key from the Financial Supervisory Service (<https://opendart.fss.or.kr/intro/main.do>). Sent as the `crtfc_key` query parameter. |

When a variable is missing, `getFundamentals` throws a `MissingEnvError` with code `MISSING_ENV` and the variable name. Callers can show a clear message instead of failing the page.

`NO`, `EU`, `BR`, `NL`, `IN`, `TW` prices and dividends, FX, and the company directory need **no key**.

## TODO (Jay): API keys to add

- `EDINET_API_KEY` (Japan): https://api.edinet-fsa.go.jp/api/auth/index.aspx?mode=1 (free; allow popups for api.edinet-fsa.go.jp; docs https://disclosure2dl.edinet-fsa.go.jp/guide/static/disclosure/WZEK0110.html)
- `DART_API_KEY` (Korea): https://opendart.fss.or.kr/intro/main.do (free email sign-up; English portal https://engopendart.fss.or.kr/intro/main.do)

## Usage

### Fundamentals

```ts
import { getFundamentals } from "@onstack/qualo-fundamentals";

const rows = await getFundamentals("US", "AAPL");
const ukRows = await getFundamentals("UK", "TSCO");
// A Companies House number also works:
const tesco = await getFundamentals("UK", "00445790");
// Norway: ticker or organisation number:
const equinor = await getFundamentals("NO", "EQNR");
// EU: ticker or 20-character LEI:
const asml = await getFundamentals("EU", "ASML");
const byLei = await getFundamentals("EU", "724500Y6DUVHQD6OXN27");
// Canada: ticker or SEC CIK:
const rbc = await getFundamentals("CA", "RY");
// Brazil: ticker or 14-digit CNPJ:
const petrobras = await getFundamentals("BR", "PETR4");
const byCnpj = await getFundamentals("BR", "33.000.167/0001-01");
// Japan: TSE ticker, 5-digit securities code or EDINET code (needs EDINET_API_KEY):
const toyota = await getFundamentals("JP", "7203");
const byEdinet = await getFundamentals("JP", "E02144");
// Netherlands: ticker or 8-digit KVK number:
const asmlNl = await getFundamentals("NL", "ASML");
// Korea: 6-digit KRX code or 8-digit DART corp code (needs DART_API_KEY):
const samsung = await getFundamentals("KR", "005930");
const byCorpCode = await getFundamentals("KR", "00126380");
// India: NSE symbol, BSE code or ISIN. Returns [] (No data) by design:
const reliance = await getFundamentals("IN", "RELIANCE");
const relianceBse = await getFundamentals("IN", "500325");
```

Optional keys in `FundamentalsOptions` (besides `revalidate` and `fetch`):
`fiscalYear` picks a CVM DFP archive year for `BR` or a DART business year
for `KR`; `filingDateFrom` and `filingDateTo` set the EDINET filing-date scan
window for `JP` (ISO dates).

In Next.js server code, pass a cache window so fetches use the Next data cache:

```ts
const rows = await getFundamentals("US", "AAPL", { revalidate: 86400 });
```

### Prices and dividends (`TW`)

```ts
import { getPrice, getDividends } from "@onstack/qualo-fundamentals";

const quote = await getPrice("TW", "2330");       // latest end-of-day quote
const dividends = await getDividends("TW", "2330"); // all filed distributions
```

`getPrice` returns one `PriceQuote`: `market`, `ticker_or_number`, `name`, `date`, `open`, `high`, `low`, `close`, `volume` (shares), `turnover` (currency), `currency` (`TWD`), `source`.

`getDividends` returns `Dividend[]`: `market`, `ticker_or_number`, `name`, `fiscal_year` (year of the dividend, Taiwan ROC year + 1911), `period_label`, `period_start`, `period_end`, `cash_dividend_per_share`, `stock_dividend_per_share` (shares per share), `cash_dividend_total`, `currency`, `source`. A stock with no distribution returns `[]`.

TWSE OpenAPI publishes the latest trading day only. To keep a price history, store one quote per trading day. Each fetch uses the caller's cache hint (`revalidate`) and is sent at most 4 times per second.

### Company and ticker directory

Qualo insights pages can use the directory to turn a held ticker or company
name into the market and canonical id that `getFundamentals` needs.

```ts
import {
  lookupCompany,
  searchCompanies,
  listMarketTickers,
  listTickersByMarket,
  DIRECTORY,
} from "@onstack/qualo-fundamentals";

lookupCompany("AAPL");
// { ticker: "AAPL", market: "US", exchange: "NASDAQ", country: "US",
//   name: "Apple Inc.", company_id: "CIK0000320193" }

lookupCompany("taiwan semiconductor"); // TSMC 2330, market TW
lookupCompany("asml");                 // EU entry (first match); pass market for NL
lookupCompany("ASML", { market: "NL" });

searchCompanies("bank", { market: "CA", limit: 10 }); // ranked results
listMarketTickers("JP");        // all JP directory entries for ticker dropdowns
listTickersByMarket();          // { US: [...], UK: [...], NO: [...], ... }
```

Every `DirectoryEntry` has: `ticker`, `market` (`US`, `UK`, `CA`, `EU`, `NO`,
`BR`, `JP`, `NL`, `TW`, `IN`, `KR`), `exchange`, `country` (ISO code), `name`,
`local_name` (native-language name when known, for example the Korean name;
optional) and `company_id` (the adapter's canonical id: `CIK...`, Companies
House number, LEI, organisation number, CNPJ digits, EDINET code, KVK
number, TWSE code, ISIN for India, or 6-digit KRX code for Korea). For India,
the NSE symbol (for example `RELIANCE`) and the BSE code (for example
`500325`) are two directory entries with the same ISIN `company_id`, so they
link as one company on two exchanges. Search ignores case and diacritics. Exact ticker matches come first,
then ticker prefixes, then company-name matches. A ticker can occur in more
than one market (for example `ASML` in `EU` and `NL`); pass `market` to limit
the result. The directory is built from the per-market starter mappings, so
it is a starter set, not a full exchange list. `lookupCompany` returns one
entry or `null`; `searchCompanies` returns an array.

The CLI also has `qualo-fundamentals company <ticker-or-name>` and
`qualo-fundamentals tickers <market>`.

### FX reference rates

```ts
import { getFxRate } from "@onstack/qualo-fundamentals";

const eurUsd = await getFxRate("EUR", "USD"); // { base, quote, date, rate, source }
const gbpUsd = await getFxRate("GBP", "USD"); // cross rate from the two EUR series
```

`rate` means 1 unit of `base` = `rate` units of `quote`. The ECB publishes rates against the euro; a cross rate uses the latest date present in both series. These are daily reference rates (around 16:00 CET on working days), not live prices.

### CLI

```bash
qualo-fundamentals US AAPL
qualo-fundamentals US 0000320193 --json
qualo-fundamentals UK TSCO
qualo-fundamentals UK 00445790
qualo-fundamentals NO EQNR
qualo-fundamentals NO 923609016
qualo-fundamentals EU ASML
qualo-fundamentals EU 724500Y6DUVHQD6OXN27
qualo-fundamentals CA RY
qualo-fundamentals CA 0001000275
qualo-fundamentals BR PETR4
qualo-fundamentals BR 33.000.167/0001-01
qualo-fundamentals JP 7203
qualo-fundamentals JP E02144
qualo-fundamentals NL ASML
qualo-fundamentals NL 17085815
qualo-fundamentals IN RELIANCE
qualo-fundamentals IN 500325
qualo-fundamentals KR 005930
qualo-fundamentals KR 00126380
qualo-fundamentals price TW 2330
qualo-fundamentals dividends TW 2330
qualo-fundamentals fx EUR USD
qualo-fundamentals company tesla
qualo-fundamentals tickers JP
```

Or from source: `npm run cli -- price TW 2330`.

### Schema (fundamentals)

Every row has these fields:

| Field | Description |
| --- | --- |
| `company_id` | `CIK##########` for the US and Canada; Companies House company number for the UK (for example `00445790`, `SC095000`); Norwegian organisation number for Norway (for example `923609016`); 20-character LEI for the EU; 14-digit CNPJ for Brazil; EDINET code for Japan (for example `E02144`); 8-digit KVK number for the Netherlands; 8-digit DART corp code for Korea (for example `00126380`). India returns no rows. |
| `market` | `US`, `UK`, `NO`, `EU`, `CA`, `BR`, `JP`, `NL`, `IN` or `KR`. |
| `name` | Company name from the register or mapping. |
| `ticker_or_number` | Ticker when known (`AAPL`, `TSCO`, `EQNR`, `ASML`, `RY`, `PETR4`, `7203`, `005930`), else the company id. |
| `metric` | `revenue`, `net_income`, `assets`, `equity`, `diluted_eps`, `diluted_eps_ttm`, `shares_outstanding`, `weighted_average_shares`. |
| `period_start` | ISO date, or `null` for balance sheet and other instant figures. |
| `period_end` | ISO date. |
| `fiscal_year` | Year of `period_end`. |
| `value` | Number in the reporting currency (not scaled); for share counts, the number of shares. |
| `unit` | ISO currency code (`USD`, `GBP`, `EUR`, ...), `currency/shares` for per-share metrics (`USD/shares`), or `shares` for share counts. |
| `currency` | ISO currency code (`USD`, `GBP`, `EUR`, ...), also for per-share and share-count rows. |
| `source` | `SEC XBRL companyfacts`, `SEC XBRL companyfacts (Form 40-F)`, `Companies House iXBRL accounts`, `ESEF XBRL-JSON (FCA/EU filing via filings.xbrl.org)`, `Brønnøysund Register Centre annual accounts`, `CVM open data DFP (Brazil)`, `EDINET API v2 XBRL-to-CSV (Japan FSA)`, `KVK open data jaarrekeningen (CC BY 4.0)` or `DART Open API financial statements (FSS Korea)`. |
| `filed_date` | Filing date (`YYYY-MM-DD`), or `null` when the source does not publish one (Norway, Brazil, and ESEF rows from filings.xbrl.org). For Korea it is the date in the DART receipt number. |
| `accession` | SEC accession number, Companies House transaction id, Brreg journal number, ESEF filing id (`fxo_id`), CVM reference date and version (including `composicao_capital` version for Brazil share counts), EDINET `docID`, KVK number and year, or the 14-digit DART receipt number (`rcept_no`). |

## What maps cleanly

### US (SEC XBRL companyfacts)

- `revenue`: tries `RevenueFromContractWithCustomerExcludingAssessedTax`, then `Revenues`, `RevenueFromContractWithCustomerIncludingAssessedTax`, `SalesRevenueNet`, `SalesRevenueGoodsNet`. Picks per period and filing: latest `filed` date wins, then the more specific tag.
- `net_income`: `NetIncomeLoss`, then `ProfitLoss`, then `NetIncomeLossAvailableToCommonStockholdersBasic`.
- `assets`: `Assets`.
- `equity`: `StockholdersEquity`, then `StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest`.
- `diluted_eps`: `EarningsPerShareDiluted`, then `EarningsPerShareBasicAndDiluted`.
- `diluted_eps_ttm`: built from the latest filed annual EPS and year-to-date EPS facts when the latest period is a quarter (trailing twelve months = prior annual EPS minus prior-year year-to-date EPS plus current year-to-date EPS), or equals the latest annual EPS when the latest filing is annual. Rounded to four decimal places.
- `weighted_average_shares`: `WeightedAverageNumberOfDilutedSharesOutstanding`, then `WeightedAverageNumberOfSharesOutstandingBasic`.
- `shares_outstanding`: `dei:EntityCommonStockSharesOutstanding` (cover-page count), then us-gaap `CommonStockSharesOutstanding`.
- When `us-gaap` has no figure, it falls back to `ifrs-full` tags (`Revenue`, `ProfitLoss`, `Assets`, `Equity`, `EarningsPerShareDiluted`, `WeightedAverageNumberOfDilutedSharesOutstanding`, `WeightedAverageNumberOfSharesOutstandingBasic`, `NumberOfSharesOutstanding`). This covers IFRS filers such as foreign private issuers and Canadian 40-F companies.
- Only annual periods (10-K / 20-F / 40-F, `fp` of `FY` or absent, duration 330–400 days for flow metrics) are kept. Quarterly figures and 8-K entries are dropped, except that periodic EPS facts are used to build `diluted_eps_ttm`.
- SEC requests are serialised to at most about 9 per second (below the 10 per second limit).

### Canada (`CA`, SEC Form 40-F)

- Reads SEC `companyfacts` for the company's CIK and returns rows with `market: "CA"` and `source: "SEC XBRL companyfacts (Form 40-F)"`.
- The same tag maps as the US adapter apply, including the `ifrs-full` fallback (most Canadian banks and miners use IFRS).
- Starter tickers: `SHOP`, `ABX`, `NTR`, `CNQ`, `ENB`, `RY`, `TD`, `BCE`, `CP`, `TRI`, `AEM`, `TECK`, `MFC`, `SLF`, `MGA`, `SU`, `IMO`, `WCN`, `QSR`. Any SEC CIK also works.
- Coverage is 40-F filers only. Canadian companies that file only on SEDAR+ are not covered.

### UK (Companies House iXBRL)

- Reads the accounts filings listed by the Companies House Data API, up to 12 filings back. It skips paper filings (`paper_filed: true`) and filings whose Document API metadata has no `application/xhtml+xml` resource, then parses up to 3 iXBRL documents.
- `revenue`: `TurnoverRevenue`, then `Turnover`, `Revenue`, `RevenueFromContractsWithCustomers`.
- `net_income`: `ProfitLoss`, then `ProfitLossForFinancialYear`, `ProfitLossForPeriod`, `ProfitLossAttributableToOwnersOfParent`, `ProfitLossAfterTax`, `ProfitLossOnOrdinaryActivitiesAfterTax`.
- `assets`: `TotalAssets`, then `Assets`.
- `equity`: `Equity`, `ShareholderFunds`, `ShareholdersFunds`, `EquityShareholdersFunds`, `NetAssetsLiabilities`, `EquityAttributableToOwnersOfParent`.
- `diluted_eps`: `DilutedEarningsLossPerShare`, then `EarningsPerShareDiluted`, `EarningsPerShareBasicAndDiluted`, `DilutedEarningsPerShare` (unit `GBP/shares` or the filed currency per share).
- `shares_outstanding`: `NumberOrdinarySharesInIssueExcludingTreasuryOwnShares`, then `NumberOfSharesOutstanding`, `NumberSharesIssuedFullyPaid`, `NumberOfSharesIssuedAndFullyPaid`.
- `weighted_average_shares`: `WeightedAverageNumberOfDilutedSharesOutstanding`, then `WeightedAverageNumberOfSharesOutstandingBasic`.
- Many Companies House accounts omit EPS and share counts. Those rows are absent, so callers show "No data". The ESEF fallback uses the same IFRS tags.
- Namespace prefixes are ignored: `uk-core:TurnoverRevenue`, `core:TurnoverRevenue`, `ifrs-full:Revenue` and the old UK GAAP `Turnover` all match.
- **Group vs company.** In FRC taxonomies the group consolidated figures carry a `Consolidated` member on the group/company dimension; the undimensioned facts are the parent company's own figures. The package ranks consolidated facts over company facts for the same period and drops segment and other dimensional facts.
- Flow metrics need a context of about one year (330–400 days, so 52 and 53 week years both pass). Balance metrics use the instant date and set `period_start` to `null`.
- Currency comes from the iXBRL unit (normally `GBP`; Unilever files in `EUR`).
- **PDF-only group accounts.** Tesco and Unilever file their group accounts at Companies House as PDF only, so there is no iXBRL to read. For mapped companies with an LEI, if iXBRL returns no revenue or net income, the adapter reads the company's UKSEF/ESEF annual report from the filings.xbrl.org index and fills what iXBRL did not give. Those rows have `source: "ESEF XBRL-JSON (FCA/EU filing via filings.xbrl.org)"`. `TSCO` returns FY2026 revenue 73,712,000,000 GBP and net income 1,787,000,000 GBP; `ULVR` returns FY2025 revenue 50,503,000,000 EUR and net income 10,011,000,000 EUR.
- Starter tickers: `TSCO`, `DGE`, `ULVR`, `HSBA`, `LLOY`, `BA`, `AZN`, `GSK`.

### EU and EEA (`EU`, ESEF annual reports)

- Reads the xBRL-JSON annual report published by the filings.xbrl.org index for the company LEI (ESEF filings to EU regulators). It is the same reader used for the UK fallback.
- `revenue`: `Revenue`, then `RevenueFromContractsWithCustomers`, `TurnoverRevenue`, `Turnover`.
- `net_income`: `ProfitLoss`, then `ProfitLossForPeriod`, `ProfitLossAttributableToOwnersOfParent`, `ProfitLossForFinancialYear`.
- `assets`: `Assets`, then `TotalAssets`.
- `equity`: `Equity`, then `EquityAttributableToOwnersOfParent`, `NetAssetsLiabilities`.
- `diluted_eps`: `EarningsPerShareDiluted`, then `EarningsPerShareBasicAndDiluted`, `DilutedEarningsLossPerShare` (unit such as `EUR/shares`).
- `shares_outstanding`: `NumberOfSharesOutstanding`, then `NumberOrdinarySharesInIssueExcludingTreasuryOwnShares`.
- `weighted_average_shares`: `WeightedAverageNumberOfDilutedSharesOutstanding`, then `WeightedAverageNumberOfSharesOutstandingBasic`.
- These per-share and share-count rows are returned only when the filing tags them without extra dimensions. If a filing does not tag them, the rows are absent ("No data").
- Only undimensioned facts are used: ESEF primary statements are the consolidated IFRS statements. Segment and other dimensional facts are dropped.
- xBRL-JSON periods are end-exclusive (`2026-03-01T00:00:00` for a 2026-02-28 year end). The package subtracts one day, so `period_end` and `fiscal_year` are the filed dates. Both 52 and 53 week years pass the 330–400 day check.
- Currency comes from the unit (for example `EUR`, `GBP`, `SEK`, `DKK`). No FX conversion is done.
- The latest 2 filings are read; each filing carries the current and prior year. When a later filing restates a period, the later filing wins.
- Starter tickers: `OR`, `BNP`, `ASML`, `AIR`, `INGA`, `HEIA`, `ADYEN`, `IBE`, `SAN`, `ENI`, `NOKIA`, `ABI`, `NOVO-B`. Any 20-character LEI also works. The mapping is a starter set, not full exchange coverage; add tickers in `src/markets/eu/companies.ts`.
- filings.xbrl.org is a secondary, incomplete index, not the regulator. It can lag or miss a filing. Check the original filing before relying on a figure.

### Brazil (`BR`, CVM DFP)

- Reads the CVM yearly DFP archive (`dfp_cia_aberta_<year>.zip`, about 13 MB
  of semicolon CSVs). By default it reads the current year and the previous
  year and merges rows, because the current archive can be partial early in
  the year.
- `revenue`: DRE account `3.01` (Receita de Venda de Bens e/ou Serviços).
- `net_income`: DRE `3.11` (Lucro/Prejuízo do Período).
- `assets`: BPA `1` (Total do Ativo).
- `equity`: BPP `2.03` (Patrimônio Líquido).
- `shares_outstanding`: from `dfp_cia_aberta_composicao_capital_<year>.csv` in the same archive: `QT_ACAO_TOTAL_CAP_INTEGR` minus `QT_ACAO_TOTAL_TESOURO` (total issued shares minus treasury shares), highest `VERSAO`.
- `diluted_eps`: not returned. DFP files basic and diluted EPS only per share class (`3.99.01.x` / `3.99.02.x`); the aggregate rows are often filed as zero, so the package does not pick a share class or invent a company-wide figure.
- Consolidated rows (`_con`) win over individual rows (`_ind`); restatements
  use the highest `VERSAO`. `ESCALA_MOEDA` = `MIL` multiplies by 1,000.
  `MOEDA` `REAL` maps to `BRL`.
- Starter tickers: `PETR4`, `PETR3`, `VALE3`, `ITUB4`, `ITUB3`, `BBDC4`,
  `BBDC3`, `BBAS3`, `ABEV3`, `WEGE3`, `MGLU3`, `B3SA3`, `BBSE3`, `BPAC11`,
  `SANB11`. Any 14-digit CNPJ also works. `filed_date` is `null` because the
  statement CSVs do not include a filing date.
- Licence: ODbL. Cite CVM and share alike on derivative databases.

### Japan (`JP`, EDINET API v2)

- Needs `EDINET_API_KEY` (free FSA key). Reads the document list per date and
  the annual securities report (`docTypeCode` 120, corrected 130) as the
  `type=5` XBRL-to-CSV ZIP (UTF-16LE, tab-delimited).
- EDINET's list API only accepts a date, so the adapter scans the expected
  filing window for the company's fiscal year end (55–100 days after it) or
  the `filingDateFrom` / `filingDateTo` options. Document lists are cached in
  memory per date. Requests are spaced 350 ms apart.
- `revenue`: `jpcrp_cor:NetSalesSummaryOfBusinessResults`, then
  `jppfs_cor:NetSales`, `jpigp_cor:RevenueIFRS`, and other summary/IFRS tags.
- `net_income`: `jpcrp_cor:ProfitLossAttributableToOwnersOfParentSummaryOfBusinessResults`,
  then `jppfs_cor:ProfitLoss`, `jpigp_cor:ProfitLossIFRS`.
- `assets`: `jpcrp_cor:TotalAssetsSummaryOfBusinessResults`, then
  `jppfs_cor:Assets`, `jpigp_cor:AssetsIFRS`.
- `equity`: `jpcrp_cor:NetAssetsSummaryOfBusinessResults`, then `jppfs_cor:NetAssets`, `jpigp_cor:EquityIFRS`.
- `diluted_eps`: `jpcrp_cor:DilutedEarningsPerShareSummaryOfBusinessResults`, then `DilutedEarningsLossPerShareIFRSSummaryOfBusinessResults`, `DilutedEarningsLossPerShareUSGAAPSummaryOfBusinessResults`, `DilutedEarningsLossPerShareJMISSummaryOfBusinessResults`.
- `shares_outstanding`: `jpcrp_cor:TotalNumberOfIssuedSharesSummaryOfBusinessResults`, then `NumberOfIssuedSharesAsOfFiscalYearEndIssuedSharesTotalNumberOfSharesEtc`. This is total issued shares from the annual securities report summary; it includes treasury shares because the summary has no separate outstanding tag, and the package does not guess a treasury deduction.
- Only current-year facts (`当期`) are used; segment contexts are dropped and
  consolidated (`連結`) wins over individual (`個別`). Values are in JPY unless
  the unit says otherwise.
- Starter tickers: `7203`, `6758`, `8306`, `7974`, `9984`, `7267`, `8058`,
  `8001`, `9432`, `7201`. 5-digit securities codes and `E#####` EDINET codes
  also work. PDL 1.0: attribute the source and note that figures were
  selected and mapped.

### Netherlands (`NL`, KVK open jaarrekeningen)

- Reads `opendata.kvk.nl/api/v1/hvds/jaarrekeningen/kvknummer/<kvk>` for an
  8-digit KVK number or starter ticker. KVK returns nested key/value fields
  for adopted XBRL annual accounts.
- `revenue`: `NetTurnover`, `Turnover`, `NetRevenue`, `SumOfRevenue` (not in
  every filing).
- `net_income`: `ResultAfterTax`.
- `assets`: `Assets`, then `EquityAndLiabilities`.
- `equity`: `Equity`.
- `diluted_eps` and share counts: not returned. The KVK open dataset contains standard balance-sheet and income-statement lines only; it has no EPS or share-count fields, so these metrics show "No data".
- Consolidated statements (`ConsolidatedBalanceSheet`,
  `ConsolidatedIncomeStatement`) win over standalone statements. Values are
  in `EUR`. The dataset covers only adopted XBRL filings, so coverage is
  limited; a 404 returns `[]`.
- KVK limits: 1 request per minute per IP and 150 requests per 5 minutes
  shared; the adapter waits 61 seconds between requests. CC BY 4.0: credit
  KVK.
- Starter tickers: `ASML`, `INGA`, `ADYEN`, `HEIA`, `AD`. Any 8-digit KVK
  number also works.

### Korea (`KR`, OpenDART)

- Needs `DART_API_KEY` (free key from OpenDART, Financial Supervisory
  Service). Reads the annual business report (`reprt_code` 11011) from
  `fnlttSinglAcntAll.json` for each business year (by default the last three
  completed years; pass `fiscalYear` for one year).
- The 8-digit DART `corp_code` is looked up from the OpenDART `corpCode.xml`
  list (cached in memory for the fetch function) for a 6-digit KRX code, or
  passed directly as an 8-digit id.
- Consolidated statements (`fs_div` CFS) are read first; separate statements
  (`fs_div` OFS) fill any metric that is still missing. A DART status `013`
  (no data) skips that year. Status `010`, `011`, `012`, `020` and other
  errors throw `UpstreamError`.
- `revenue`: account `매출액` (with `ifrs-full_Revenue`), then `수익(매출액)`,
  `영업수익`, then the IFRS/DART revenue account IDs.
- `net_income`: `당기순이익` (with `ifrs-full_ProfitLoss`), then `당기순이익(손실)`,
  `순이익`, the `ifrs-full_ProfitLoss` ID, then net income attributable to
  owners of the parent.
- `assets`: `자산총계` (`ifrs-full_Assets`).
- `equity`: `자본총계` (`ifrs-full_Equity`), then `지배기업의 소유주지분`.
- `diluted_eps`: `희석주당이익` / `희석주당이익(손실)` / `보통주희석주당이익` with `ifrs-full_DilutedEarningsLossPerShare`.
- `shares_outstanding`: from the OpenDART `stockTotqySttus` endpoint (`distb_stock_co`, or issued minus treasury when that column is absent). The total row (`합계`) wins, otherwise the share classes are summed. Missing values stay absent.
- Income statement rows (`sj_div` IS) win over the statement of comprehensive
  income (CIS). Balance-sheet rows (`BS`) are used for `assets` and `equity`.
  Only the current column (`thstrm_amount`) is used. A missing or `-` amount
  is skipped, never turned into zero. Values are in KRW unless the row names
  another currency.
- `period_end` is assumed to be 31 December of the business year; a company
  with a different fiscal year end needs a check against the original filing.
- Starter tickers: `005930`, `000660`, `373220`, `207940`, `005380`, `000270`,
  `068270`, `035420`, `035720`, `051910`, `006400`, `005490`, `105560`,
  `055550`, `086790`, `316140`, `015760`, `033780`, `032830`, `017670`,
  `030200`, `034730`, `003670`, `012330`, `009150`, `018260`, `247540`,
  `196170`, `028300`. Directory entries carry the 6-digit code, the English
  name and the Korean name (`local_name`).

### India (`IN`, NSE and BSE directory; no fundamentals rows)

- Starter companies: `RELIANCE`, `TCS`, `HDFCBANK`, `INFY`, `ICICIBANK`,
  `SBIN`, `BHARTIARTL`, `ITC`, `HINDUNILVR`, `LT`, `MARUTI`, `ASIANPAINT`,
  `AXISBANK`, `KOTAKBANK`, `SUNPHARMA`, `BAJFINANCE`, `WIPRO`, `TITAN`,
  `ONGC`, `NTPC`, `POWERGRID`, `COALINDIA`, `HCLTECH`, `NESTLEIND`,
  `ULTRACEMCO`, `ADANIENT`. Symbols, BSE codes and ISINs were checked against
  the NSE listed-company list and the BSE scrip master in December 2026.
- Each company has two directory entries that share the ISIN as `company_id`:
  the NSE symbol on `National Stock Exchange of India` and the BSE scrip code
  on `BSE`. They link as one company on two exchanges.
- `getFundamentals("IN", id)` accepts the NSE symbol, the BSE code or the
  ISIN and returns `[]` ("No data") for every metric, including EPS and share counts. No figure is guessed or stubbed.
- **Why no figures:** no free official source for Indian listed-company
  results allows commercial display and storage. NSE corporate data
  (fundamentals and results) is licensed by NSE Data & Analytics at a yearly
  fee; BSE corporate data is sold under a licence with KYC and product fees,
  and redistribution is priced; exchange website endpoints are not a
  documented public API and are not licensed for automated reuse (this package
  does not scrape them); MCA21 filed financial statements are paid documents.
  A licence from NSE Data & Analytics or BSE is the path to figures.

### Norway (Brreg annual accounts)

- Reads the company's annual accounts from Regnskapsregisteret and its name from Enhetsregisteret.
- `revenue`: `resultatregnskapResultat.driftsresultat.driftsinntekter.sumDriftsinntekter` (total operating income), then `salgsinntekter` (sales revenue).
- `net_income`: `resultatregnskapResultat.aarsresultat` (annual result).
- `assets`: `eiendeler.sumEiendeler`.
- `equity`: `egenkapitalGjeld.egenkapital.sumEgenkapital`.
- The standard Brreg accounts JSON has no EPS or share-count fields, so `diluted_eps`, `shares_outstanding` and `weighted_average_shares` stay absent ("No data").
- Consolidated group accounts (`KONSERN`) win over parent-only accounts (`SELSKAP`) for the same period.
- Only annual periods (330–400 days) are kept. Balance metrics set `period_start` to `null`.
- Brreg requests are sent one every 1.2 seconds (limit: 30 requests per 30 seconds, 300 per 10 minutes, 15,000 per 12 hours per IP).
- Starter tickers: `EQNR`, `TEL`, `NHY`, `MOWI`, `ORK`, `AKRBP`. Any 9-digit organisation number also works.

## Market coverage for Openbroker-connected brokers

| Country / region | Brokers in Openbroker | Package market | Status |
| --- | --- | --- | --- |
| United States | Alpaca, IBKR, moomoo, Public, Questrade, TradeStation, Tradier, Webull, Schwab, E*TRADE, tastytrade | `US` | Built (SEC EDGAR). No free legal US price/dividend feed. |
| Canada | Questrade, IBKR, NDAX, Shakepay, Alpaca, Webull | `CA` | Built for SEC 40-F filers. SEDAR+ has no free API and bans automated storage. |
| United Kingdom | Trading 212, Capital.com, IG, Saxo, OANDA, eToro, Freedom, Indexa | `UK` | Built (Companies House iXBRL, ESEF fallback for PDF-only groups). |
| EU and EEA (AT, BE, BG, HR, CY, CZ, DK, EE, FI, FR, GR, HU, IE, IT, LV, LT, LU, MT, NL, PL, PT, RO, SK, SI, ES, SE) | Trading 212, Capital.com, IG, Saxo, OANDA, eToro, comdirect, Freedom, Directa, TradeVille, CS, etc. | `EU` (ESEF); `NO` (Brreg); `NL` (KVK) | Built for listed IFRS reporters in the filings.xbrl.org ESEF index. Starter ticker set only. Netherlands also has a KVK open-data adapter (limited coverage). Germany, Austria, Czechia and Poland listed groups are covered through `EU` (ESEF). |
| Norway | Saxo, eToro, IG, OANDA | `NO` | Built (Brreg). |
| India | Zerodha, Upstox, Groww, Angel One, Kotak, ICICI Direct, Fyers, Dhan, and others | `IN` | Directory and company profile built (NSE symbol and BSE code per company, linked by ISIN). **No fundamentals:** NSE/BSE corporate results are sold under licence; no free self-serve API with commercial display rights. |
| Japan | Kabu, Rakuten, Bitflyer (crypto) | `JP` | Built (EDINET API v2, PDL 1.0; needs free `EDINET_API_KEY`). JPX prices are licensed. |
| Korea | KIS, Kiwoom, KB, NH, Meritz, Yuanta KR, Toss | `KR` | Built (OpenDART annual statements; needs free `DART_API_KEY`). KRX prices are licensed. OpenDART terms do not clearly grant commercial redistribution; re-check before commercial display. |
| Taiwan | uSMART, KGI, Sinopac, Fubon, Yuanta, E.SUN, Taishin | `TW` prices/dividends | Built for prices and dividends. Financial statements endpoint is latest quarter only. |
| Thailand, Vietnam, Singapore, Malaysia, Indonesia, Philippines, Hong Kong | InnovestX/Settrade, SSI, TCBS, DNSE, POEMS, Futu, Tiger, Longbridge, Gotrade | — | No free official API with commercial display rights verified. Thailand SEC Open Data and Singapore ACRA need a closer terms/schema check; Philippines SEC AFS API is uncertain. |
| Brazil, Mexico, Argentina, Chile, Colombia, Peru | Clear (XP), IOL, PPI, Futura, Newton, Creditas | `BR` | Built (CVM DFP open data, ODbL). Mexico/Chile/Colombia/Peru/Argentina have no verified free source. |
| Australia, New Zealand | BTC Markets, CoinSpot, CoinJar, Independent Reserve (crypto) | — | ASX/NZX price data is licensed; no qualifying equities source. |
| UAE, Saudi Arabia, Israel, South Africa, Egypt | eToro, IG, OANDA, Saxo, Tiger, Futu | — | No qualifying free API verified. JSE corporate financials are licensed and paid. |
| Switzerland, Turkey | (Swissquote/eToro etc.) | — | Not ESEF; SIX/Borsa Istanbul data is licensed. |

## What does not map cleanly

- **UK PDF-only accounts.** Companies House holds no iXBRL for paper-filed or PDF group accounts (Tesco and Unilever are examples). The package falls back to the filings.xbrl.org ESEF index when the company has an LEI. If the index misses the filing, no UK rows are returned. A company number passed directly has no LEI and cannot use the fallback.
- **UK revenue is not always filed.** Small and micro companies may omit turnover, and many FRS 102 filers do not tag it. In that case `revenue` is absent. The package never guesses it.
- **Banks and insurers.** HSBC and Lloyds are groups with IFRS tagging. They often have no single "revenue" tag that means the same as turnover for a retailer. `interest income` or `operating income` is not mapped to `revenue`. Their `assets`, `equity` and `net_income` usually map. The same applies to Norwegian bank-style accounts and to EU banks such as Banco Santander.
- **Assets when only net assets are tagged.** Some UK filers tag `NetAssetsLiabilities` but not `TotalAssets`. Then `equity` is present and `assets` is missing. Tesco's FY2026 ESEF filing has no single undimensioned `Assets` fact.
- **Revenue tag changes across years.** A company may file `Revenues` for old years and `RevenueFromContractWithCustomerExcludingAssessedTax` for new years. Both are returned, each with its own `fiscal_year`, and the tag used is shown in `source` only at register level. If two tags disagree for the same period, the more specific tag wins on the same filing date.
- **Restatements.** When a later filing restates a period, the later `filed_date` wins.
- **ESEF index limits.** filings.xbrl.org is not the regulator and is not complete. It may lag months behind filing and may not have every company. `filed_date` is `null` for ESEF rows. The source terms say "no restrictions at present"; re-check them before relying on the data.
- **Canada coverage.** Only companies that file Form 40-F with the SEC. Canadian companies that use only SEDAR+ are not covered.
- **India.** No qualifying free fundamentals source under our rules. NSE corporate data is licensed and BSE corporate data is sold with KYC and a fee. Do not scrape the exchange websites. The package ships the NSE/BSE company directory entries and returns `[]` (No data) for every metric.
- **Korea fiscal year end and currency.** DART business years are taken as calendar years (`period_end` 31 December). Most KRX companies use 31 December; a company with another year end needs a check against the original filing. `equity` uses `자본총계` (total equity including non-controlling interests). The DART corp code list download (about 4 MB ZIP) happens once per fetch function and key.
- **Japan EDINET lookup.** The document list API is date-keyed only, so the first lookup scans up to about 46 dates in the expected filing window (about 16 seconds at 350 ms per request). Document lists are cached in memory per date, and callers should use `revalidate` or pass `filingDateFrom` / `filingDateTo` when the filing date is known. Coverage is limited to the starter ticker map or an explicit securities/EDINET code.
- **Brazil archive size.** Each yearly CVM DFP ZIP is about 13 MB, and the default lookup reads the current and previous years. Use the Next data cache and avoid calling it on every request. Only annual DFP rows are returned; quarterly ITR is not used.
- **Netherlands coverage.** The KVK open dataset includes only adopted XBRL annual accounts, not every listed company, and some filings lack a revenue field. KVK rate limits are tight (1 request per minute per IP, 150 per 5 minutes shared).
- **Norway coverage.** Brreg returns the last three submitted annual accounts, in standard format only. Certain special-reporting entities (including some banks and insurers) are not in the dataset. There is no filed date, so `filed_date` is `null`.
- **Non-annual periods.** Half-year, quarterly and "made up to" period changes are not returned as rows. Only annual figures are returned, plus `diluted_eps_ttm` for US and Canada where periodic EPS facts allow a trailing-twelve-month value.
- **Fiscal vs calendar year.** `fiscal_year` is the calendar year of `period_end` (Apple FY2026 ends 2026-09-26, so 2026; Tesco FY ending 2026-02-28 is 2026; Unilever FY ending 2025-12-31 is 2025). Retailers with 52/53-week years can end in early January of the next calendar year; their `period_end` carries the exact date.
- **Currencies.** US rows prefer `USD`; CA rows use the filing currency (`USD` or `CAD`); UK rows use the ISO currency on the iXBRL unit or ESEF unit (normally `GBP`, `EUR` for Unilever); Norway rows use the `valuta` field (often `NOK`, but some groups report in `USD` or `EUR`); EU rows use the unit in the filing. No FX conversion is done.
- **Scale errors in filings.** If a company tagged a figure with the wrong `scale`, the package returns what was filed. It does not correct it.
- **Per-share and share-count coverage.** The package returns `diluted_eps` and share counts only where an official filing tags them: US and Canada (SEC companyfacts), UK (iXBRL and ESEF fallback), EU (ESEF), Brazil (shares only), Japan (diluted EPS and total issued shares) and Korea (diluted EPS and share counts). Norway (Brreg), the Netherlands (KVK), India and Taiwan return no rows for these metrics. Missing values show "No data".
- **Japan share count includes treasury shares.** The EDINET annual securities report summary gives total issued shares, not a separate outstanding count. The package returns that filed count and does not subtract treasury shares without a filed value.
- **Taiwan prices are the latest day only.** TWSE OpenAPI does not give price history through the endpoint used. Store one quote per day to build history. OTC (TPEx) stocks are not covered yet.
- **Taiwan dividends.** Cash and stock per-share amounts are the sum of the earnings, legal-reserve and capital-reserve columns, as filed. The dataset lists proposed and confirmed distributions; there is no ex-date in it.
- **FX is daily reference data.** ECB rates are published around 16:00 CET on working days and are not live market prices.

## Data licences and attribution

- **SEC**: US government filings; no licence fee. Send a User-Agent with a contact email.
- **Companies House**: register data under the Open Government Licence; follow Companies House terms.
- **filings.xbrl.org (ESEF index)**: XBRL International index of ESEF/UKSEF filings; the site says there are no restrictions on use at present (<https://filings.xbrl.org/docs/about>). It is a secondary index; cite the original regulator filing where shown.
- **Brreg (Norway)**: Norwegian Licence for Open Government Data (NLOD). Credit Brønnøysund Register Centre.
- **TWSE (Taiwan)**: Open Government Data License v1.0 (OGDL), <https://data.gov.tw/en/license>. Credit the Taiwan Stock Exchange (TWSE) and name the dataset and year where shown.
- **ECB**: free access and free reuse; cite the ECB and do not modify the statistics.
- **CVM (Brazil)**: Open Data Commons Open Database License (ODbL). Cite CVM as the source; derivative databases must be shared alike.
- **EDINET (Japan FSA)**: Public Data Licence 1.0 (PDL 1.0). Credit the source and note that figures were selected and mapped to the package schema.
- **KVK (Netherlands)**: CC BY 4.0. Credit KVK.
- **OpenDART (Korea, Financial Supervisory Service)**: free Open API with a free key; credit the FSS OpenDART. OpenDART terms do not clearly state commercial redistribution and display rights; re-check the terms at <https://opendart.fss.or.kr/intro/main.do> before commercial display.
- **India (NSE/BSE directory)**: company names, NSE symbols, BSE codes and ISINs as published by the exchanges; no exchange data feed is redistributed. No financial figures are included.
- **Company directory**: built from the public mapping lists shipped in this package; no third-party directory data.

## Add a new market

A market adapter is a folder under `src/markets/<market>/` with two files:

1. `fetcher.ts` — exports `fetch<Market>Fundamentals(id, options)` that returns `Fundamental[]` with the shared schema.
2. `metricMap.ts` — maps each metric name to the filing tags (or fields) for that market, in priority order. Use empty arrays for metrics the source does not publish.

Then register it in `src/index.ts`:

```ts
import { fetchJpFundamentals } from "./markets/jp/fetcher.js";
import { JP_METRIC_TAGS } from "./markets/jp/metricMap.js";

export const MARKETS = {
  US: { fetch: fetchUsFundamentals, metricTags: US_METRIC_TAGS },
  UK: { fetch: fetchUkFundamentals, metricTags: UK_METRIC_TAGS },
  NO: { fetch: fetchNoFundamentals, metricTags: NO_METRIC_FIELDS },
  EU: { fetch: fetchEuFundamentals, metricTags: EU_METRIC_TAGS },
  CA: { fetch: fetchCaFundamentals, metricTags: US_METRIC_TAGS },
  JP: { fetch: fetchJpFundamentals, metricTags: JP_METRIC_TAGS },
};
```

Use `MissingEnvError` for a missing credential, `UnknownCompanyError` for an unmapped company, and `UpstreamError` for a failed register request. Add the market to `Market` in `src/types.ts` and add live tests.

Prices and dividends adapters live under `src/prices/`; FX lives under `src/fx/`; the shared ESEF reader lives under `src/esef/`.

## Tests

```bash
npm test
# Offline only (skip live network checks):
QUALO_SKIP_LIVE=1 npm test
```

- Offline tests always run: schema and tag selection for US, iXBRL parsing, group/consolidated selection and tag mapping for UK, saved real ESEF filing samples for Tesco (FY2026) and Unilever (FY2025), Canada IFRS 40-F mapping, Brreg field mapping and company selection for Norway, CVM DFP ZIP/CSV parsing and consolidated/version selection for Brazil, EDINET UTF-16LE CSV parsing, filing-window and annual-report selection, missing-key and mocked API flow for Japan, KVK field mapping and mocked API flow for Netherlands, TWSE date/price/dividend parsing, ECB CSV parsing and cross-rate maths, and the company/ticker directory lookup, search and per-market lists.
- Live tests run for **Apple (CIK 0000320193, FY2026), Microsoft and Coca-Cola** and for **Royal Bank of Canada (`RY`) and Barrick (`ABX`) Form 40-F** when `SEC_USER_AGENT` is set.
- Live tests run for **Tesco (`TSCO`), Unilever (`ULVR`), Diageo (`DGE`) and Lloyds (`LLOY`)** when `COMPANIES_HOUSE_API_KEY` is set and `QUALO_SKIP_LIVE` is not `1`.
- Live tests for **Norway (Equinor, Telenor), Taiwan (TSMC 2330) and ECB rates** need no key and run by default. Set `QUALO_SKIP_LIVE=1` to skip them.
- The live EU ESEF test is opt-in (`QUALO_LIVE_ESEF=1`) because filings.xbrl.org can be slow.
- Japan (`JP`) tests run against mocked EDINET responses; a live run needs `EDINET_API_KEY`. Without the environment variable the live-call test reports as skipped because the mock test sets its own key.
- Brazil (`BR`) is verified live against CVM (PETR4 FY2025) and has mocked tests for archive parsing. Netherlands (`NL`) is tested with mocked KVK JSON because the KVK open dataset has tight shared limits.
- Korea (`KR`) has offline tests for account mapping, statement selection, corp code XML parsing, missing-key handling and mocked DART responses; the live test for Samsung Electronics (`005930`) runs when `DART_API_KEY` is set and `QUALO_SKIP_LIVE` is not `1`.
- India (`IN`) has offline tests for NSE/BSE resolution, directory linking by ISIN and the empty (No data) fundamentals result.
- Per-share tests cover US and Canada diluted EPS, TTM EPS and share counts, UK iXBRL EPS/share tags, EU ESEF EPS/share tags, Brazil share count from `composicao_capital`, Japan diluted EPS and issued shares, and Korea diluted EPS and share totals.
- Without the environment variable, the US, CA and UK live tests report as skipped; the offline tests still pass.

## Versioning

`v1.0.0` was the first release (US and UK fundamentals). `v1.1.0` adds Norway fundamentals, TWSE prices and dividends, and ECB FX rates. `v1.2.0` fixes UK group-account mapping (Consolidated dimension, 52/53-week years, EUR, PDF-only fallback via ESEF) and adds EU (ESEF) and Canada (SEC 40-F) fundamentals. `v1.3.0` adds Brazil (`BR`, CVM DFP), Japan (`JP`, EDINET API v2 with `EDINET_API_KEY`) and Netherlands (`NL`, KVK open jaarrekeningen) fundamentals, the searchable company and ticker directory exports, and new `FundamentalsOptions` fields (`fiscalYear`, `filingDateFrom`, `filingDateTo`). `v1.4.0` adds Korea (`KR`, OpenDART annual financial statements with `DART_API_KEY`) and India (`IN`, NSE and BSE directory entries linked by ISIN, company profile, no fundamentals rows because no free official results source allows commercial display), plus `local_name` on Korean directory entries. `v1.5.0` adds per-share metrics (`diluted_eps`, `diluted_eps_ttm`, `shares_outstanding`, `weighted_average_shares`) where official filings publish them. Tags are semver: `vMAJOR.MINOR.PATCH`. This package is not published to npm; Qualo installs it by GitHub tag from `onstack-ventures/qualo-fundamentals`.
