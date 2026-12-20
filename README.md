# onstack-qualo-fundamentals

Turns public company filings into one metric schema. It reads:

- **US**: SEC XBRL `companyfacts` (no API key; needs a User-Agent with a contact email).
- **UK**: Companies House iXBRL accounts, through the public Data API and Document API.

It returns annual figures for four metrics: `revenue`, `net_income`, `assets` and `equity`.

MIT licence. No keys or secrets are stored in this repository.

## Install

```bash
npm install github:jasonplumb/onstack-qualo-fundamentals#v1.0.0
```

The package builds itself on install (`prepare` script) and also ships its built `dist/src` files at the tag.

## Environment

| Variable | Needed for | Notes |
| --- | --- | --- |
| `SEC_USER_AGENT` | US adapter | User-Agent header with a contact email, for example `Qualo Fundamentals you@example.com`. The SEC asks for this so it can reach you. |
| `COMPANIES_HOUSE_API_KEY` | UK adapter | Free key from <https://developer.company-information.service.gov.uk/>. Sent as HTTP Basic auth (key as username, empty password). |

When a variable is missing, `getFundamentals` throws a `MissingEnvError` with code `MISSING_ENV` and the variable name. Callers can show a clear message instead of failing the page.

## Usage

```ts
import { getFundamentals } from "@onstack/qualo-fundamentals";

const rows = await getFundamentals("US", "AAPL");
const ukRows = await getFundamentals("UK", "TSCO");
// A Companies House number also works:
const tesco = await getFundamentals("UK", "00445790");
```

In Next.js server code, pass a cache window so fetches use the Next data cache:

```ts
const rows = await getFundamentals("US", "AAPL", { revalidate: 86400 });
```

### CLI

```bash
qualo-fundamentals US AAPL
qualo-fundamentals US 0000320193 --json
qualo-fundamentals UK TSCO
qualo-fundamentals UK 00445790
```

Or from source: `npm run cli -- US AAPL`.

### Schema

Every row has these fields:

| Field | Description |
| --- | --- |
| `company_id` | `CIK##########` for the US; Companies House company number for the UK (for example `00445790`, `SC095000`). |
| `market` | `US` or `UK`. |
| `name` | Company name from the register. |
| `ticker_or_number` | Ticker when known (`AAPL`, `TSCO`), else the company number. |
| `metric` | `revenue`, `net_income`, `assets`, `equity`. |
| `period_start` | ISO date, or `null` for balance sheet instants. |
| `period_end` | ISO date. |
| `fiscal_year` | Year of `period_end`. |
| `value` | Number in the reporting currency (not scaled). |
| `unit` | ISO currency code (`USD`, `GBP`). |
| `currency` | ISO currency code (`USD`, `GBP`). |
| `source` | `SEC XBRL companyfacts` or `Companies House iXBRL accounts`. |
| `filed_date` | Filing date (`YYYY-MM-DD`). |
| `accession` | SEC accession number or Companies House transaction id. |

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

## What does not map cleanly

- **UK revenue is not always filed.** Small and micro companies may omit turnover, and many FRS 102 filers do not tag it. In that case `revenue` is absent. The package never guesses it.
- **Banks and insurers.** HSBC and Lloyds are groups with IFRS tagging. They often have no single "revenue" tag that means the same as turnover for a retailer. `interest income` or `operating income` is not mapped to `revenue`. Their `assets`, `equity` and `net_income` usually map.
- **Assets when only net assets are tagged.** Some UK filers tag `NetAssetsLiabilities` but not `TotalAssets`. Then `equity` is present and `assets` is missing.
- **Revenue tag changes across years.** A company may file `Revenues` for old years and `RevenueFromContractWithCustomerExcludingAssessedTax` for new years. Both are returned, each with its own `fiscal_year`, and the tag used is shown in `source` only at register level. If two tags disagree for the same period, the more specific tag wins on the same filing date.
- **Restatements.** When a later filing restates a period, the later `filed_date` wins.
- **UK paper filings / PDF-only accounts.** If a Companies House filing has no iXBRL resource, it is skipped.
- **Non-annual periods.** Half-year, quarterly and "made up to" period changes are not in the output. Only annual figures are returned.
- **Fiscal vs calendar year.** `fiscal_year` is the calendar year of `period_end` (Apple FY2026 ends 2026-09-26, so 2026; Tesco FY ending 2025-02-22 is 2025). Retailers with 52/53-week years can end in early January of the next calendar year; their `period_end` carries the exact date.
- **Currencies.** US rows prefer `USD`; UK rows use the ISO currency on the iXBRL unit (normally `GBP`). No FX conversion is done.
- **Scale errors in filings.** If a company tagged a figure with the wrong `scale`, the package returns what was filed. It does not correct it.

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
  JP: { fetch: fetchJpFundamentals, metricTags: JP_METRIC_TAGS },
};
```

Use `MissingEnvError` for a missing credential, `UnknownCompanyError` for an unmapped company, and `UpstreamError` for a failed register request. Add the market to `Market` in `src/types.ts` and add live tests that skip when the credential is absent.

## Tests

```bash
npm test
```

- Offline tests always run: schema and tag selection for US, iXBRL parsing and tag mapping for UK.
- Live tests run for **Apple (CIK 0000320193, FY2026), Microsoft and Coca-Cola** when `SEC_USER_AGENT` is set.
- Live tests run for **Tesco (`TSCO`), Diageo (`DGE`) and Lloyds (`LLOY`)** when `COMPANIES_HOUSE_API_KEY` is set.
- Without the environment variable, the live tests report as skipped; the offline tests still pass.

## Versioning

`v1.0.0` is the first release. Tags are semver: `vMAJOR.MINOR.PATCH`. This package is not published to npm; Qualo installs it by GitHub tag.
