# onstack-qualo-fundamentals

Turns public filings and official open data into one schema. It reads:

- **US**: SEC XBRL `companyfacts` (no API key; needs a User-Agent with a contact email).
- **UK**: Companies House iXBRL accounts, through the public Data API and Document API.
- **Norway (`NO`)**: Brønnøysund Register Centre annual accounts (no API key).
- **Taiwan prices and dividends (`TW`)**: TWSE OpenAPI (no API key).
- **FX**: ECB euro foreign exchange reference rates (no API key).

It returns annual figures for four metrics: `revenue`, `net_income`, `assets` and `equity`. It also returns end-of-day quotes, dividend distributions and daily FX reference rates. See [docs/free-data-sources.md](docs/free-data-sources.md) for the research on which free sources are legal to use, their terms and their limits.

MIT licence. No keys or secrets are stored in this repository.

## Install

```bash
npm install github:jasonplumb/onstack-qualo-fundamentals#v1.1.0
```

The package builds itself on install (`prepare` script) and also ships its built `dist/src` files at the tag.

## Environment

| Variable | Needed for | Notes |
| --- | --- | --- |
| `SEC_USER_AGENT` | US adapter | User-Agent header with a contact email, for example `Qualo Fundamentals you@example.com`. The SEC asks for this so it can reach you. |
| `COMPANIES_HOUSE_API_KEY` | UK adapter | Free key from <https://developer.company-information.service.gov.uk/>. Sent as HTTP Basic auth (key as username, empty password). |

When a variable is missing, `getFundamentals` throws a `MissingEnvError` with code `MISSING_ENV` and the variable name. Callers can show a clear message instead of failing the page.

`NO`, `TW` prices and dividends, and FX need **no key**. No new environment variables are needed for them.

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
const byOrg = await getFundamentals("NO", "923609016");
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
qualo-fundamentals price TW 2330
qualo-fundamentals dividends TW 2330
qualo-fundamentals fx EUR USD
```

Or from source: `npm run cli -- price TW 2330`.

### Schema (fundamentals)

Every row has these fields:

| Field | Description |
| --- | --- |
| `company_id` | `CIK##########` for the US; Companies House company number for the UK (for example `00445790`, `SC095000`); Norwegian organisation number for Norway (for example `923609016`). |
| `market` | `US`, `UK` or `NO`. |
| `name` | Company name from the register. |
| `ticker_or_number` | Ticker when known (`AAPL`, `TSCO`, `EQNR`), else the company number. |
| `metric` | `revenue`, `net_income`, `assets`, `equity`. |
| `period_start` | ISO date, or `null` for balance sheet instants. |
| `period_end` | ISO date. |
| `fiscal_year` | Year of `period_end`. |
| `value` | Number in the reporting currency (not scaled). |
| `unit` | ISO currency code (`USD`, `GBP`, `NOK`, ...). |
| `currency` | ISO currency code (`USD`, `GBP`, `NOK`, ...). |
| `source` | `SEC XBRL companyfacts`, `Companies House iXBRL accounts` or `Brønnøysund Register Centre annual accounts`. |
| `filed_date` | Filing date (`YYYY-MM-DD`), or `null` when the source does not publish one (Norway). |
| `accession` | SEC accession number, Companies House transaction id, or Brreg journal number. |

## What maps cleanly

### US (SEC XBRL companyfacts)

- `revenue`: tries `RevenueFromContractWithCustomerExcludingAssessedTax`, then `Revenues`, `RevenueFromContractWithCustomerIncludingAssessedTax`, `SalesRevenueNet`, `SalesRevenueGoodsNet`. Picks per period and filing: latest `filed` date wins, then the more specific tag.
- `net_income`: `NetIncomeLoss`, then `ProfitLoss`, then `NetIncomeLossAvailableToCommonStockholdersBasic`.
- `assets`: `Assets`.
- `equity`: `StockholdersEquity`, then `StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest`.
- Only annual periods (10-K / 20-F / 40-F, `fp` of `FY` or absent, duration 330–400 days for flow metrics) are kept. Quarterly figures and 8-K entries are dropped.
- SEC requests are serialised to at most about 9 per second (below the 10 per second limit).

### UK (Companies House iXBRL)

- Reads the latest accounts filings (up to 3), takes the most recent iXBRL document of each, and parses `ix:nonFraction` facts.
- `revenue`: `TurnoverRevenue`, then `Turnover`, `Revenue`, `RevenueFromContractsWithCustomers`.
- `net_income`: `ProfitLossForFinancialYear`, `ProfitLossForPeriod`, `ProfitLoss`, `ProfitLossAfterTax`, `ProfitLossOnOrdinaryActivitiesAfterTax`, `ProfitLossAttributableToOwnersOfParent`.
- `assets`: `TotalAssets`, then `Assets`.
- `equity`: `Equity`, `ShareholderFunds`, `ShareholdersFunds`, `EquityShareholdersFunds`, `NetAssetsLiabilities`, `EquityAttributableToOwnersOfParent`.
- Namespace prefixes are ignored: `uk-core:TurnoverRevenue`, `core:TurnoverRevenue` and the old UK GAAP `Turnover` all match.
- Facts with dimensions (segment, class of share, maturity, and so on) are dropped, so only the consolidated total is kept.
- Flow metrics need a context of about one year (330–400 days). Balance metrics use the instant date and set `period_start` to `null`.
- Starter tickers: `TSCO`, `DGE`, `ULVR`, `HSBA`, `LLOY`, `BA`, `AZN`, `GSK`.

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

## What does not map cleanly

- **UK revenue is not always filed.** Small and micro companies may omit turnover, and many FRS 102 filers do not tag it. In that case `revenue` is absent. The package never guesses it.
- **Banks and insurers.** HSBC and Lloyds are groups with IFRS tagging. They often have no single "revenue" tag that means the same as turnover for a retailer. `interest income` or `operating income` is not mapped to `revenue`. Their `assets`, `equity` and `net_income` usually map. The same applies to Norwegian bank-style accounts: if total operating income is absent, `revenue` is left out.
- **Assets when only net assets are tagged.** Some UK filers tag `NetAssetsLiabilities` but not `TotalAssets`. Then `equity` is present and `assets` is missing.
- **Revenue tag changes across years.** A company may file `Revenues` for old years and `RevenueFromContractWithCustomerExcludingAssessedTax` for new years. Both are returned, each with its own `fiscal_year`, and the tag used is shown in `source` only at register level. If two tags disagree for the same period, the more specific tag wins on the same filing date.
- **Restatements.** When a later filing restates a period, the later `filed_date` wins.
- **UK paper filings / PDF-only accounts.** If a Companies House filing has no iXBRL resource, it is skipped.
- **Norway coverage.** Brreg returns the last three submitted annual accounts, in standard format only. Certain special-reporting entities (including some banks and insurers) are not in the dataset. There is no filed date, so `filed_date` is `null`.
- **Non-annual periods.** Half-year, quarterly and "made up to" period changes are not in the output. Only annual figures are returned.
- **Fiscal vs calendar year.** `fiscal_year` is the calendar year of `period_end` (Apple FY2026 ends 2026-09-26, so 2026; Tesco FY ending 2025-02-22 is 2025). Retailers with 52/53-week years can end in early January of the next calendar year; their `period_end` carries the exact date.
- **Currencies.** US rows prefer `USD`; UK rows use the ISO currency on the iXBRL unit (normally `GBP`); Norway rows use the `valuta` field (often `NOK`, but some groups report in `USD` or `EUR`). No FX conversion is done.
- **Scale errors in filings.** If a company tagged a figure with the wrong `scale`, the package returns what was filed. It does not correct it.
- **Taiwan prices are the latest day only.** TWSE OpenAPI does not give price history through the endpoint used. Store one quote per day to build history. OTC (TPEx) stocks are not covered yet.
- **Taiwan dividends.** Cash and stock per-share amounts are the sum of the earnings, legal-reserve and capital-reserve columns, as filed. The dataset lists proposed and confirmed distributions; there is no ex-date in it.
- **FX is daily reference data.** ECB rates are published around 16:00 CET on working days and are not live market prices.

## Data licences and attribution

- **SEC**: US government filings; no licence fee. Send a User-Agent with a contact email.
- **Companies House**: register data under the Open Government Licence; follow Companies House terms.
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
  JP: { fetch: fetchJpFundamentals, metricTags: JP_METRIC_TAGS },
};
```

Use `MissingEnvError` for a missing credential, `UnknownCompanyError` for an unmapped company, and `UpstreamError` for a failed register request. Add the market to `Market` in `src/types.ts` and add live tests.

Prices and dividends adapters live under `src/prices/`; FX lives under `src/fx/`.

## Tests

```bash
npm test
# Offline only (skip live network checks):
QUALO_SKIP_LIVE=1 npm test
```

- Offline tests always run: schema and tag selection for US, iXBRL parsing and tag mapping for UK, Brreg field mapping and company selection for Norway, TWSE date/price/dividend parsing, and ECB CSV parsing and cross-rate maths.
- Live tests run for **Apple (CIK 0000320193, FY2026), Microsoft and Coca-Cola** when `SEC_USER_AGENT` is set.
- Live tests run for **Tesco (`TSCO`), Diageo (`DGE`) and Lloyds (`LLOY`)** when `COMPANIES_HOUSE_API_KEY` is set.
- Live tests for **Norway (Equinor, Telenor), Taiwan (TSMC 2330) and ECB rates** need no key and run by default. Set `QUALO_SKIP_LIVE=1` to skip them.
- Without the environment variable, the US and UK live tests report as skipped; the offline tests still pass.

## Versioning

`v1.0.0` was the first release (US and UK fundamentals). `v1.1.0` adds Norway fundamentals, TWSE prices and dividends, and ECB FX rates. Tags are semver: `vMAJOR.MINOR.PATCH`. This package is not published to npm; Qualo installs it by GitHub tag.
