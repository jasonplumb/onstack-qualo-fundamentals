# onstack-qualo-fundamentals

Turns public filings and official open data into one schema. It reads:

- **US**: SEC XBRL `companyfacts` (no API key; needs a User-Agent with a contact email).
- **UK**: Companies House iXBRL accounts, through the public Data API and Document API. When Companies House holds only PDF group accounts (Tesco, Unilever), it reads the UKSEF annual report from the FCA filing index at filings.xbrl.org.
- **EU**: ESEF annual reports (IFRS) for listed companies in the EU and EEA, through the xBRL-JSON index at filings.xbrl.org (no key).
- **Canada (`CA`)**: SEC Form 40-F `companyfacts` for Canadian companies listed in the US (no extra key; uses `SEC_USER_AGENT`).
- **Norway (`NO`)**: Brønnøysund Register Centre annual accounts (no API key).
- **Taiwan prices and dividends (`TW`)**: TWSE OpenAPI (no API key).
- **FX**: ECB euro foreign exchange reference rates (no API key).

It returns annual figures for four metrics: `revenue`, `net_income`, `assets` and `equity`. It also returns end-of-day quotes, dividend distributions and daily FX reference rates. See [docs/free-data-sources.md](docs/free-data-sources.md) for the research on which free sources are legal to use, their terms and their limits.

MIT licence. No keys or secrets are stored in this repository.

## Install

```bash
npm install github:jasonplumb/onstack-qualo-fundamentals#v1.2.0
```

The package builds itself on install (`prepare` script) and also ships its built `dist/src` files at the tag.

## Environment

| Variable | Needed for | Notes |
| --- | --- | --- |
| `SEC_USER_AGENT` | US and CA adapters | User-Agent header with a contact email, for example `Qualo Fundamentals you@example.com`. The SEC asks for this so it can reach you. |
| `COMPANIES_HOUSE_API_KEY` | UK adapter | Free key from <https://developer.company-information.service.gov.uk/>. Sent as HTTP Basic auth (key as username, empty password). |

When a variable is missing, `getFundamentals` throws a `MissingEnvError` with code `MISSING_ENV` and the variable name. Callers can show a clear message instead of failing the page.

`NO`, `EU`, `TW` prices and dividends, and FX need **no key**. No new environment variables are needed for them.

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
```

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
qualo-fundamentals price TW 2330
qualo-fundamentals dividends TW 2330
qualo-fundamentals fx EUR USD
```

Or from source: `npm run cli -- price TW 2330`.

### Schema (fundamentals)

Every row has these fields:

| Field | Description |
| --- | --- |
| `company_id` | `CIK##########` for the US and Canada; Companies House company number for the UK (for example `00445790`, `SC095000`); Norwegian organisation number for Norway (for example `923609016`); 20-character LEI for the EU. |
| `market` | `US`, `UK`, `NO`, `EU` or `CA`. |
| `name` | Company name from the register or mapping. |
| `ticker_or_number` | Ticker when known (`AAPL`, `TSCO`, `EQNR`, `ASML`, `RY`), else the company id. |
| `metric` | `revenue`, `net_income`, `assets`, `equity`. |
| `period_start` | ISO date, or `null` for balance sheet instants. |
| `period_end` | ISO date. |
| `fiscal_year` | Year of `period_end`. |
| `value` | Number in the reporting currency (not scaled). |
| `unit` | ISO currency code (`USD`, `GBP`, `EUR`, ...). |
| `currency` | ISO currency code (`USD`, `GBP`, `EUR`, ...). |
| `source` | `SEC XBRL companyfacts`, `SEC XBRL companyfacts (Form 40-F)`, `Companies House iXBRL accounts`, `ESEF XBRL-JSON (FCA/EU filing via filings.xbrl.org)` or `Brønnøysund Register Centre annual accounts`. |
| `filed_date` | Filing date (`YYYY-MM-DD`), or `null` when the source does not publish one (Norway, and ESEF rows from filings.xbrl.org). |
| `accession` | SEC accession number, Companies House transaction id, Brreg journal number, or ESEF filing id (`fxo_id`). |

## What maps cleanly

### US (SEC XBRL companyfacts)

- `revenue`: tries `RevenueFromContractWithCustomerExcludingAssessedTax`, then `Revenues`, `RevenueFromContractWithCustomerIncludingAssessedTax`, `SalesRevenueNet`, `SalesRevenueGoodsNet`. Picks per period and filing: latest `filed` date wins, then the more specific tag.
- `net_income`: `NetIncomeLoss`, then `ProfitLoss`, then `NetIncomeLossAvailableToCommonStockholdersBasic`.
- `assets`: `Assets`.
- `equity`: `StockholdersEquity`, then `StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest`.
- When `us-gaap` has no figure, it falls back to `ifrs-full` tags (`Revenue`, `ProfitLoss`, `Assets`, `Equity`). This covers IFRS filers such as foreign private issuers and Canadian 40-F companies.
- Only annual periods (10-K / 20-F / 40-F, `fp` of `FY` or absent, duration 330–400 days for flow metrics) are kept. Quarterly figures and 8-K entries are dropped.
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
- Only undimensioned facts are used: ESEF primary statements are the consolidated IFRS statements. Segment and other dimensional facts are dropped.
- xBRL-JSON periods are end-exclusive (`2026-03-01T00:00:00` for a 2026-02-28 year end). The package subtracts one day, so `period_end` and `fiscal_year` are the filed dates. Both 52 and 53 week years pass the 330–400 day check.
- Currency comes from the unit (for example `EUR`, `GBP`, `SEK`, `DKK`). No FX conversion is done.
- The latest 2 filings are read; each filing carries the current and prior year. When a later filing restates a period, the later filing wins.
- Starter tickers: `OR`, `BNP`, `ASML`, `AIR`, `INGA`, `HEIA`, `ADYEN`, `IBE`, `SAN`, `ENI`, `NOKIA`, `ABI`, `NOVO-B`. Any 20-character LEI also works. The mapping is a starter set, not full exchange coverage; add tickers in `src/markets/eu/companies.ts`.
- filings.xbrl.org is a secondary, incomplete index, not the regulator. It can lag or miss a filing. Check the original filing before relying on a figure.

### Norway (Brreg annual accounts)

- Reads the company's annual accounts from Regnskapsregisteret and its name from Enhetsregisteret.
- `revenue`: `resultatregnskapResultat.driftsresultat.driftsinntekter.sumDriftsinntekter` (total operating income), then `salgsinntekter` (sales revenue).
- `net_income`: `resultatregnskapResultat.aarsresultat` (annual result).
- `assets`: `eiendeler.sumEiendeler`.
- `equity`: `egenkapitalGjeld.egenkapital.sumEgenkapital`.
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
| EU and EEA (AT, BE, BG, HR, CY, CZ, DK, EE, FI, FR, GR, HU, IE, IT, LV, LT, LU, MT, NL, PL, PT, RO, SK, SI, ES, SE) | Trading 212, Capital.com, IG, Saxo, OANDA, eToro, comdirect, Freedom, Directa, TradeVille, CS, etc. | `EU` (ESEF); `NO` (Brreg) | Built for listed IFRS reporters in the filings.xbrl.org ESEF index. Starter ticker set only. |
| Norway | Saxo, eToro, IG, OANDA | `NO` | Built (Brreg). |
| India | Zerodha, Upstox, Groww, Angel One, Kotak, ICICI Direct, Fyers, Dhan, and others | — | **Blocked.** NSE/BSE corporate results are sold under licence; no free self-serve API with commercial display rights. |
| Japan | Kabu, Rakuten, Bitflyer (crypto) | — | Qualified (EDINET, free key, PDL 1.0), not built. |
| Korea | KIS, Kiwoom, KB, NH, Meritz, Yuanta KR, Toss | — | Blocked for now: OpenDART terms do not clearly grant commercial display and storage. |
| Taiwan | uSMART, KGI, Sinopac, Fubon, Yuanta, E.SUN, Taishin | `TW` prices/dividends | Built for prices and dividends. Financial statements endpoint is latest quarter only. |
| Thailand, Vietnam, Singapore, Malaysia, Indonesia, Philippines, Hong Kong | InnovestX/Settrade, SSI, TCBS, DNSE, POEMS, Futu, Tiger, Longbridge, Gotrade | — | No free official API with commercial display rights verified. |
| Brazil, Mexico, Argentina, Chile, Colombia, Peru | Clear (XP), IOL, PPI, Futura, Newton, Creditas | — | Brazil CVM open data (ODbL) qualifies, not built. Others no verified free API. |
| Australia, New Zealand | BTC Markets, CoinSpot, CoinJar, Independent Reserve (crypto) | — | ASX/NZX price data is licensed; no qualifying equities source. |
| UAE, Saudi Arabia, Israel, South Africa, Egypt | eToro, IG, OANDA, Saxo, Tiger, Futu | — | No qualifying free API verified. |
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
- **India.** No qualifying free source under our rules. NSE corporate data is licensed and BSE corporate data is sold with KYC and a fee. Do not scrape the exchange websites.
- **Norway coverage.** Brreg returns the last three submitted annual accounts, in standard format only. Certain special-reporting entities (including some banks and insurers) are not in the dataset. There is no filed date, so `filed_date` is `null`.
- **Non-annual periods.** Half-year, quarterly and "made up to" period changes are not in the output. Only annual figures are returned.
- **Fiscal vs calendar year.** `fiscal_year` is the calendar year of `period_end` (Apple FY2026 ends 2026-09-26, so 2026; Tesco FY ending 2026-02-28 is 2026; Unilever FY ending 2025-12-31 is 2025). Retailers with 52/53-week years can end in early January of the next calendar year; their `period_end` carries the exact date.
- **Currencies.** US rows prefer `USD`; CA rows use the filing currency (`USD` or `CAD`); UK rows use the ISO currency on the iXBRL unit or ESEF unit (normally `GBP`, `EUR` for Unilever); Norway rows use the `valuta` field (often `NOK`, but some groups report in `USD` or `EUR`); EU rows use the unit in the filing. No FX conversion is done.
- **Scale errors in filings.** If a company tagged a figure with the wrong `scale`, the package returns what was filed. It does not correct it.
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

## Add a new market

A market adapter is a folder under `src/markets/<market>/` with two files:

1. `fetcher.ts` — exports `fetch<Market>Fundamentals(id, options)` that returns `Fundamental[]` with the shared schema.
2. `metricMap.ts` — maps each of the four metric names to the filing tags (or fields) for that market, in priority order.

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

- Offline tests always run: schema and tag selection for US, iXBRL parsing, group/consolidated selection and tag mapping for UK, saved real ESEF filing samples for Tesco (FY2026) and Unilever (FY2025), Canada IFRS 40-F mapping, Brreg field mapping and company selection for Norway, TWSE date/price/dividend parsing, and ECB CSV parsing and cross-rate maths.
- Live tests run for **Apple (CIK 0000320193, FY2026), Microsoft and Coca-Cola** and for **Royal Bank of Canada (`RY`) and Barrick (`ABX`) Form 40-F** when `SEC_USER_AGENT` is set.
- Live tests run for **Tesco (`TSCO`), Unilever (`ULVR`), Diageo (`DGE`) and Lloyds (`LLOY`)** when `COMPANIES_HOUSE_API_KEY` is set and `QUALO_SKIP_LIVE` is not `1`.
- Live tests for **Norway (Equinor, Telenor), Taiwan (TSMC 2330) and ECB rates** need no key and run by default. Set `QUALO_SKIP_LIVE=1` to skip them.
- The live EU ESEF test is opt-in (`QUALO_LIVE_ESEF=1`) because filings.xbrl.org can be slow.
- Without the environment variable, the US, CA and UK live tests report as skipped; the offline tests still pass.

## Versioning

`v1.0.0` was the first release (US and UK fundamentals). `v1.1.0` adds Norway fundamentals, TWSE prices and dividends, and ECB FX rates. `v1.2.0` fixes UK group-account mapping (Consolidated dimension, 52/53-week years, EUR, PDF-only fallback via ESEF) and adds EU (ESEF) and Canada (SEC 40-F) fundamentals. Tags are semver: `vMAJOR.MINOR.PATCH`. This package is not published to npm; Qualo installs it by GitHub tag.
