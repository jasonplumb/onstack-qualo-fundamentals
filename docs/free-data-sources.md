# Free data sources for fundamentals, prices and dividends

How much market and company data can we pull legally, for free, by this
package? This report checks official APIs, open data and vendor free tiers
for fundamentals, prices and dividends, worldwide. It also lists what the
package pulls and what changed in each version.

Date checked: 2026-12-21; updated 2026-12-22 (UK fix, India, Openbroker
countries); updated 2026-12-24 (Brazil, Japan, Netherlands built; India,
Korea, Germany, Austria, Czechia, Poland, Turkey, Australia, Singapore,
Thailand, Indonesia, Philippines, South Africa and other Openbroker markets
screened). Sources change their terms; re-check before launch. This is a
source-screening report, not legal advice.

## Rules used

A source passes only when all of these are true:

1. It is an official, documented, self-serve API or open dataset from the
   data owner (regulator, exchange, company or government). No scraping, no
   private or undocumented endpoints, no "public but unofficial" feeds
   (for example Yahoo), no partner deals, no paid tiers.
2. A free key or no key is enough; access is read-only.
3. The source's own terms allow commercial use inside a product like Qualo,
   display of figures (or derived figures) to end users, and storing values
   for display.
4. The free limits and the licence/terms link are recorded.

If the terms are unclear or forbid the use, the source fails. "Free to call"
is not "free to show to users". A vendor's free plan often allows personal or
internal use only, and derived figures are still covered by those terms.

## Verdict summary

### Prices and dividends

| Rank | Source | Data | Built |
| --- | --- | --- | --- |
| 1 | Taiwan Stock Exchange OpenAPI (`TWSE OpenAPI`) | Latest end-of-day prices for listed stocks and ETFs, dividend distributions | `v1.1.0`: `getPrice`, `getDividends` (market `TW`) |
| 2 | European Central Bank reference rates (ECB Data Portal API) | Daily EUR reference FX rates (cross rates derived) | `v1.1.0`: `getFxRate` |
| 3 | Bank of Canada Valet | Daily CAD reference FX rates | Not built (FX only, low effort) |

**No free legal source passes for US or UK listed-company prices or
dividends.** Free vendor tiers are personal or internal use only; the
exchanges and LSEG require a display/redistribution licence. Qualo stays on
Yahoo for US and UK prices and dividends until Jay gets a display licence or a
source changes its terms. Do not add Yahoo or Twelve Data to this package.

### Fundamentals

| Rank | Source | Data | Built |
| --- | --- | --- | --- |
| 0 | US SEC EDGAR `companyfacts` | US annual revenue, net income, assets, equity; IFRS filers too | `v1.0.0` (`US`); IFRS fallback added `v1.2.0` |
| 0 | UK Companies House Data API and Document API (iXBRL) | UK annual revenue, net income, assets, equity | `v1.0.0`; group-basis fix and ESEF fallback `v1.2.0` (`UK`) |
| 0 | filings.xbrl.org ESEF/UKSEF index | IFRS annual statements in xBRL-JSON for EU/EEA/UK listed companies | `v1.2.0`: UK fallback and `EU` market |
| 0 | SEC Form 40-F `companyfacts` | Canadian companies listed in the US (IFRS or US GAAP) | `v1.2.0` (`CA`) |
| 1 | Norway Brønnøysund Register Centre (Regnskapsregisteret + Enhetsregisteret) | Norwegian annual accounts | `v1.1.0` (`NO`) |
| 2 | Brazil CVM open data (DFP/ITR) | Brazilian annual and quarterly statements (CSV/ZIP files) | `v1.3.0`: `BR` (annual DFP) |
| 3 | Japan EDINET API | Japanese annual securities reports (XBRL-to-CSV), needs a free key | `v1.3.0`: `JP` (`EDINET_API_KEY`) |
| 4 | Taiwan TWSE OpenAPI financial statements | Latest filed quarter only | Not mapped |
| 5 | Netherlands KVK open jaarrekeningen dataset | Dutch annual accounts mapped fields (limited coverage) | `v1.3.0`: `NL` |
| 6 | Netherlands KVK open dataset (basis bedrijfsgegevens) | Basic company reference data only, not accounts | Not built |

India is blocked: no free official source with commercial display rights.
Korea (OpenDART) stays uncertain/blocked. See the 2026-12-24 update below.

## How to read the tables

- **Docs**: link to the official API documentation or dataset page.
- **Free limit**: the published limit. "Not published" means the terms did
  not state a number; we still rate-limit our requests.
- **Commercial display**: does the source's own terms allow commercial use,
  end-user display and storage? The licence/terms link is in the notes.
- **Key**: free key, no key, or account required.
- **Verdict**: USE / REJECT / UNCERTAIN, with effort to build (low / medium /
  high).

## Prices and dividends

### US and UK first

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SEC EDGAR | Filings and XBRL facts; no share prices or dividend feed | <https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data> | 10 requests/second, no key | Public filings; commercial use allowed | `SEC_USER_AGENT` | **USE for fundamentals only** | — |
| NYSE | Closing prices, corporate actions | <https://www.nyse.com/market-data/historical> | No free self-serve API | Redistribution licence and fees required | Account/licence | **REJECT** | — |
| Nasdaq (exchange / Nasdaq Data Link) | Quotes, EOD prices | <https://docs.data.nasdaq.com/docs/api-for-real-time-or-delayed-data>, <https://docs.nasdaq.com/data-link> | Exchange API is sales-led; Data Link EOD is Premium | Data Link terms: internal business purposes only; derived data needs approval (<https://data.nasdaq.com/terms>) | Key/account | **REJECT** | — |
| LSEG / London Stock Exchange | UK prices and history | <https://developers.lseg.com/> | No free self-serve feed found | Redistribution licence required; website display is licensed (<https://www.londonstockexchange.com/content/dam/lse/en_us/documents/pricing-and-policies/market-data-policy-guidelines-2026.pdf>) | Licence | **REJECT** | — |
| Alpha Vantage | US/global prices, dividends | <https://www.alphavantage.co/documentation> | 25 requests/day | Personal, non-commercial use unless agreed (<https://www.alphavantage.co/terms_of_service/>) | Free key | **REJECT** | Low |
| Finnhub | Quotes, limited free data | <https://api.finnhub.io/docs/api> | 60 calls/minute | All plans strictly personal use; sharing derived results needs written approval (<https://www.finnhub.io/terms-of-service>) | Free key | **REJECT** | Low |
| Financial Modeling Prep | EOD prices, dividends, fundamentals | <https://site.financialmodelingprep.com/developer/docs> | 250 calls/day | Free plan personal use; display/redistribution needs a Data Display and Licensing Agreement (<https://site.financialmodelingprep.com/terms-of-service>) | Free key | **REJECT** | Low |
| EODHD | EOD prices, dividends | <https://eodhd.com/financial-apis> | Sandbox: 20 calls/day | Personal packages only; display/redistribution forbidden (<https://eodhd.com/financial-apis/terms-conditions>) | Free key | **REJECT** | Low |
| Polygon (Massive) | US EOD prices, corporate actions | <https://massive.com/docs> | Free Basic: 5 calls/minute | Free Basic is individual use; market-data terms bar commercial/end-user use (<https://massive.com/terms/market_data_terms.pdf>) | Free key | **REJECT** | Low |
| Tiingo | EOD prices | <https://www.tiingo.com/documentation/general/overview> | Starter: 50 requests/hour, 1,000/day | Internal consumption only; redistribution needs permission and fees (<https://www.tiingo.com/tos>) | Free key | **REJECT** | Low |
| marketstack | EOD prices, splits, dividends | <https://docs.apilayer.com/marketstack/docs/api-documentation> | 100 requests/month | Free plan is non-commercial use (<https://marketstack.com/pricing>) | Free key | **REJECT** | Low |
| Alpaca Market Data | US IEX prices | <https://docs.alpaca.markets/us/docs/about-market-data-api> | Basic: 200 historical calls/minute | Internal business use only; no redistribution (<https://files.alpaca.markets/disclosures/library/Alpaca+-+Market+Data+-+Master+Services+Agreement.pdf>) | Free key | **REJECT** | Low |
| Twelve Data (ruled out by Jay) | Prices | <https://twelvedata.com/pricing> | Basic: 8 credits/minute, 800/day | Basic is for evaluation only, not licensed for commercial use (<https://twelvedata.com/terms>) | Free key | **REJECT** | Low |
| Stooq | Historical prices | No documented API | No qualifying API | Personal use only (<https://stooq.com/terms.html>) | No | **REJECT** | — |

### Europe

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ECB Data Portal API (reference rates) | Daily EUR reference FX rates | <https://data.ecb.europa.eu/help/api/overview> | No numeric quota published; no key | Free access and free reuse with citation and no modification (<https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html>) | No | **USE** (FX only) | Low (built) |
| Deutsche Börse Public Dataset (AWS) | Xetra/Eurex minute trades | <https://registry.opendata.aws/deutsche-boerse-pds/> | No key | Non-commercial licence; deprecated | No | **REJECT** | — |
| Deutsche Börse delayed data | Xetra delayed prices | <https://mds.deutsche-boerse.com/mds-en/real-time-data/agreements> | Free after 15 minutes | Free use only if not commercialised; redistribution fee-liable | Account | **REJECT** | — |
| Euronext | Quotes, EOD, historical, dividends | <https://www.euronext.com/en/data/how-access-market-data/web-services> | Historical is paid; delayed free for internal use | Redistribution needs a market-data agreement (<https://www.euronext.com/en/data/pricing-specs-agreements/data-agreements-types>) | Licence | **REJECT** | — |
| SIX Swiss Exchange | Swiss prices | <https://www.six-group.com/en/market-data/data-services.html> | No free tier found | Redistribution needs permission and licence fee | Licence | **REJECT** | — |
| Nasdaq Nordic / Baltic | Nordic prices | <https://www.nasdaq.com/docs/data/Nasdaq_European_Data_Policies_September_2026> | Delayed data free in some cases | External redistribution fee-liable; no general free API right | Licence | **UNCERTAIN / likely REJECT** | — |
| Warsaw GPW, Oslo Børs, Borsa Italiana | Prices | No free self-serve API verified | Not verified | Not verified | Licence | **UNCERTAIN** | — |

### Asia-Pacific

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Taiwan Stock Exchange OpenAPI | Latest EOD prices for all listed stocks and ETFs; dividend distributions | <https://openapi.twse.com.tw/> (spec: <https://openapi.twse.com.tw/v1/swagger.json>) | No numeric quota published; updates once a day after close | Open Government Data License v1.0 (OGDL): royalty-free, commercial use with attribution (<https://data.gov.tw/en/license>); TWSE terms (<https://www.twse.com.tw/en/terms/use.html>) carve out open-data items | No | **USE** (open-data endpoints only) | Low (built) |
| Taiwan TPEx OpenAPI (OTC market) | OTC prices and dividends | <https://www.tpex.org.tw/openapi/> | Not verified | Not verified | No | **UNCERTAIN** | Low |
| JPX / TSE | Japanese prices | <https://www.jpx.co.jp/english/markets/paid-info-equities/realtime> | Paid; J-Quants described as for individuals | Redistribution needs prior permission | Licence | **REJECT** | — |
| Hong Kong HKEX | Day-end closing files | <https://www.hkex.com.hk/eng/ods/historicalData.aspx> | Paid (for example HKD 1,500/month) | Licence required | Account | **REJECT** | — |
| Singapore SGX | Prices | No official free self-serve API verified | Not verified | Not verified | — | **UNCERTAIN / REJECT** | — |
| India NSE | Market data and corporate results | <https://www.nseindia.com/static/market-data/nse-data-policy> | Commercial market data is priced | "Any Market Data being accessed for commercial purposes shall be provided by NSE Data at a price approved by its Board"; NSE Data Sharing Policy is for research and analysis, not commercial display | Agreement | **REJECT** | — |
| India BSE | Corporate data, market data feed | <https://marketdata.bseindia.com/>, <https://www.bseindia.com/downloads1/Information_Products_Pricing_Sheet.pdf> | KYC, product agreement and fees; redistribution on a public site is priced | Tariff sheet lists a redistribution licence fee; no free commercial tier | KYC + agreement | **REJECT** | — |
| India NSE/BSE website endpoints | Results pages and XBRL links | Website only; not a documented public API | Not published | Not licensed for automated reuse; scraping breaks our rules | No | **REJECT** (scraping) | — |
| Australia ASX | Prices | <https://www.asx.com.au/connectivity-and-data/information-services/price-data/how-to-access-asx-price-data> | MarketSource agreement; usage reporting | Not free | Licence | **REJECT** | — |
| New Zealand NZX | Prices | <https://www.nzx.com/services/data-connectivity/nzx-market-data/data-licensing> | Distribution licence, fees | Redistribution to end users needs a Distribution Licence | Licence | **REJECT** | — |
| Thailand SET | EOD prices | <http://www.set.or.th/en/services/connectivity-and-data/data/end-of-day> | Contact SET for service | No free commercial display right found | Licence | **UNCERTAIN / REJECT** | — |
| KRX, IDX, Bursa Malaysia, PSE, HOSE, Saudi Tadawul, Abu Dhabi, Qatar, Egypt, Borsa Istanbul, JSE, Athens, Vienna, Tel Aviv | Prices | Not verified | Not verified | Not verified | — | **UNCERTAIN** | — |

### Americas (outside the US)

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Brazil B3 COTAHIST | Historical yearly quote files since 1986 | <https://b3.com.br/pt_br/market-data-e-indices/servicos-de-dados/market-data/historico/mercado-a-vista/cotacoes-historicas/> | Free download, no key | B3 says strictly for informational consultation; commercial use and redistribution need prior written authorisation (<https://www.b3.com.br/pt_br/termos-de-uso-e-protecao-de-dados/termos-de-uso>) | No | **REJECT** (no commercial licence) | Low |
| Canada TMX / TSX | Prices, trading data | <https://www.tsx.com/en/company-services/understanding-your-stock-s-trading/market-and-trading-data> | No free general API | TMX terms restrict commercial use (<https://www.tsx.com/en/terms-of-use>) | Licence | **REJECT** | — |
| Mexico BMV | Prices, EOD | <http://bmv.com.mx/es/productos-de-informacion/market-data> | Paid products | Licence contract and fees required | Licence | **REJECT** | — |
| Argentina BYMA Market Data APIs | Real-time, delayed and EOD prices | <https://www.byma.com.ar/productos/productos-de-datos/market-data/apis> | EOD: no cost, 1,000 applications/month; access request | Commercial display/storage rights not confirmed | Subscription | **UNCERTAIN** | Medium |
| Bank of Canada Valet | Daily CAD FX and economic series | <https://www.bankofcanada.ca/valet/docs> | No key, no fee; no numeric quota published | Meant for programmatic use; use with attribution (<https://www.bankofcanada.ca/terms>) | No | **USE** (FX only) | Low |

## Fundamentals

### Built sources and terms

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| US SEC EDGAR `companyfacts` and submissions | Annual revenue, net income, assets, equity from XBRL (`us-gaap` and `ifrs-full`) | <https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data>, <https://www.sec.gov/page/sec-api-documentation> | 10 requests/second, no key | Public filings; commercial use allowed | `SEC_USER_AGENT` with contact email | **USE** (built, `US`) | — |
| SEC Form 40-F `companyfacts` | Annual figures for Canadian companies listed in the US | Same as SEC EDGAR | Same | Same | `SEC_USER_AGENT` | **USE** (built, `CA`) | Low |
| UK Companies House Data API and Document API | UK annual accounts (iXBRL); company profile and filing history | <https://developer.company-information.service.gov.uk/> | Free key; 600 requests per 5 minutes (<https://developer-specs.company-information.service.gov.uk/guides/rateLimiting>) | Register data under Open Government Licence; follow Companies House terms | `COMPANIES_HOUSE_API_KEY` | **USE** (built, `UK`) | — |
| filings.xbrl.org ESEF/UKSEF index | Annual IFRS statements in xBRL-JSON for EU/EEA/UK listed companies; copied from regulator filings (FCA NSM, EU OAMs) | <https://filings.xbrl.org/docs/api>, <https://filings.xbrl.org/docs/about> | No key; no numeric quota published; page size up to 1,000; API can be slow | About page: "At present, there are no restrictions on the ways that the data can be used" (<https://filings.xbrl.org/docs/about>). Secondary index, not the regulator; incomplete and can lag. | No | **USE as best-effort UK fallback and starter EU source** | Built |
| Norway Brønnøysund Register Centre (Regnskapsregisteret) | Annual accounts JSON: operating income, annual result, total assets, equity; last three submitted years | <https://www.brreg.no/en/use-of-data-from-the-bronnoysund-register-centre/datasets-and-api/data-from-the-annual-accounts> | No key; 30 requests/30 seconds, 300/10 minutes, 15,000/12 hours per IP; standard-format accounts only | Norwegian Licence for Open Government Data (NLOD), attribution required (<https://data.norge.no/nlod/en>) | No | **USE** (built, `NO`) | Low |
| Norway Enhetsregisteret | Company name and organisation data | <https://data.brreg.no/enhetsregisteret/api/docs/index.html> | Same Brreg limits; no key | NLOD | No | **USE** (built, used for names) | Low |

### Regulators, registers and open data (other markets)

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Brazil CVM open data | Listed-company registry, DFP annual and ITR quarterly statements (CSV/ZIP files) | <https://dados.cvm.gov.br/group/companhias>, <https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp> | No key; no fixed quota published; CVM may limit simultaneous robot access | ODbL (attribution and share-alike on derivative databases); cite CVM as source (<https://dados.cvm.gov.br/about>) | No | **USE** (not built) | Medium–high |
| Japan EDINET API | Filing lists and documents (XBRL) for Japanese securities reports | <https://disclosure2dl.edinet-fsa.go.jp/guide/static/disclosure/WEEK0060.html> | Free registration and API key; no numeric quota published | Public Data Licence PDL 1.0: commercial use allowed with attribution and a note that data was edited (<https://disclosure2dl.edinet-fsa.go.jp/guide/static/disclosure/WZEK0030.html>) | Free key | **USE** (not built) | Medium |
| Taiwan TWSE OpenAPI financial statements | Latest filed quarter income statement and balance sheet (`t187ap06_L_*`, `t187ap07_L_*`) | <https://openapi.twse.com.tw/> | No numeric quota published | OGDL 1.0 with attribution (<https://data.gov.tw/en/license>) | No | **USE — latest quarter only**; not annual history (not mapped) | Medium |
| Netherlands KVK open dataset | Basic company reference data only | <https://developers.kvk.nl/en/documentation/open-dataset-basis-bedrijfsgegevens-api> | No key; 1 request/minute per IP and 200 requests/5 minutes across all users | CC BY 4.0 | No | **USE for reference data, not accounts** | Low |
| Singapore ACRA open datasets / data.gov.sg | Company registry datasets; listed-company fundamentals coverage varies | <https://www.acra.gov.sg/resources/open-data-initiative> | Free machine-readable datasets; data.gov.sg limits by tier | Check each dataset licence | No / varies | **USE conditionally** | Low–medium |
| EU ESAP | Planned EU-wide access point | <https://www.esma.europa.eu/esmas-activities/data/european-single-access-point-esap> | Public access planned from July 2027 | Not yet available | — | **REJECT for now** | — |
| Sweden Bolagsverket valuable datasets | Company and annual report data | <https://bolagsverket.se/apierochoppnadata/hamtaforetagsinformation/vardefulladatamangder> | Free, no agreement; exact API quota not verified | Exact licence wording for commercial display/storage not verified | Not verified | **UNCERTAIN** | Medium |
| Korea OpenDART | Disclosure XML, financial statements | <https://engopendart.fss.or.kr/intro/main.do> | Free key; request-limit errors around 20,000 requests | Service is free in principle, but terms do not clearly grant commercial redistribution/display and storage | Free key | **UNCERTAIN** | Medium |
| Canada SEDAR+ | Issuer filings and documents | <https://www.sedarplus.ca/onlinehelp/general-help/getting-started/general-public-access> | Public search and downloads; no API | Terms prohibit commercialising, building a database, storing in a database and automated scraping (<https://www.sedarplus.ca/onlinehelp/terms-of-use>) | No | **REJECT** | — |
| India MCA21 / data.gov.in | Company registry; no free listed-company results API verified | <https://www.data.gov.in/>, <https://www.mca.gov.in/> | Varies | Not verified for financial statements; MCA master data is not results | No / varies | **UNCERTAIN** (not results) | — |
| Germany, France (INPI RNE), Italy, Spain, Denmark, Finland, Estonia, Chile, India MCA, Australia ASIC, Mexico CNBV, Argentina CNV | Company filings and registers | No verified free, documented API with commercial display/storage terms | Not verified | Not verified | — | **UNCERTAIN** | Medium–high |
| Chile CMF BEST+ API | Financial and statistical series | <https://best.cmfchile.cl/api> | Free API key on request; quota not verified | Terms not verified | Free key | **UNCERTAIN** | Medium |
| Hong Kong HKEXnews, Singapore SGX, Australia ASX | Filings and financial statements | No qualifying free API with commercial display terms verified | Not verified | Not verified | — | **UNCERTAIN / REJECT** | — |

### Vendor free tiers for fundamentals

The same vendor terms apply to fundamentals as to prices: free tiers are
personal, internal or evaluation use only, or need a separate display
agreement. **REJECT** for public display: Alpha Vantage, Finnhub,
Financial Modeling Prep, EODHD, Polygon, Tiingo, marketstack,
Nasdaq Data Link, Alpaca, Twelve Data.

## Update 2026-12-22: UK fix, India and Openbroker country coverage

### Why Tesco and Unilever returned no UK figures

Checked on the public Companies House register and the Document API docs:

- Tesco PLC (`00445790`) and Unilever PLC (`00041424`) file their group
  accounts at Companies House as **PDF only**. The filing history shows only
  "View PDF", and the Document API metadata has no `application/xhtml+xml`
  resource. There is no iXBRL to parse. This is common for large listed
  groups; their tagged annual report goes to the FCA National Storage
  Mechanism (ESEF/UKSEF format), not to Companies House.
- The old code also dropped every fact with a dimension. In FRC taxonomies
  the group consolidated figure is the fact with the `Consolidated` member on
  the group/company dimension; the undimensioned fact is the parent company's
  own figure. So even an iXBRL group filing could lose its group revenue and
  profit.

Fix in `v1.2.0`:

1. The iXBRL reader records dimensions and picks the `Consolidated` group
   basis over the parent-only basis, drops segment facts, handles 52/53-week
   years (330–400 days), reads the currency from the unit (GBP, EUR) and maps
   `ifrs-full:` tags as well as FRC/UK GAAP names.
2. The Companies House reader checks up to 12 accounts filings, skips paper
   (PDF-only) filings, and reads up to 3 iXBRL documents.
3. When iXBRL still gives no revenue or net income, and the company has an
   LEI, the adapter reads the company's UKSEF/ESEF annual report from the
   filings.xbrl.org xBRL-JSON index. This is the same source as the new `EU`
   market.

Saved real filing samples for Tesco (FY2026) and Unilever (FY2025) are in
`test/fixtures/` and tested offline. Tesco FY2026: revenue 73,712,000,000 GBP,
net income 1,787,000,000 GBP. Unilever FY2025: revenue 50,503,000,000 EUR, net
income 10,011,000,000 EUR, assets 70,471,000,000 EUR, equity 17,587,000,000 EUR.

### India — blocked under the rules

- NSE: the NSE Data Sharing & Usage Policy says market data accessed for
  commercial purposes is provided by NSE Data at a price approved by its
  Board. Corporate results are part of the licensed data list. The research
  sharing policy is for research and analysis, not commercial display.
- BSE: corporate data (including financial results) is sold through the BSE
  Self Data Feed with registration, KYC, an agreement and fees. The tariff
  sheet lists a redistribution licence for corporate data on a public website.
- NSE/BSE website endpoints (for example `api.bseindia.com` and
  `nsearchives.nseindia.in` links) are not a documented developer API and are
  not licensed for automated reuse. Scraping them breaks the rules.
- MCA21 / data.gov.in do not give free listed-company financial results with
  commercial display rights.

India is blocked: no free, official, self-serve source for listed-company
results allows commercial display and storage. Do not add a scraper. A
licence from NSE Data & Analytics or BSE is the path if India coverage is
needed.

### Openbroker countries — status and next markets

Openbroker's broker list covers these market regions (from the broker list
used by Qualo): US/Canada, UK/Europe, India, Asia-Pacific (JP, KR, TW, TH,
VN, SG, MY, ID, PH, HK, AU, NZ), Latin America (BR, MX, AR, CL, CO, PE), and
Middle East/Africa (AE, SA, IL, ZA, EG), plus crypto exchanges.

| Market | Source and status in v1.2.0 |
| --- | --- |
| US | SEC EDGAR `companyfacts` — built (`US`). No free legal US price/dividend feed. |
| Canada | SEC Form 40-F `companyfacts` (IFRS fallback added) — built (`CA`). SEDAR+ rejects automated use. |
| UK | Companies House iXBRL with Consolidated-basis fix + ESEF fallback — built (`UK`). |
| EU and EEA (AT, BE, BG, HR, CY, CZ, DK, EE, FI, FR, GR, HU, IE, IT, LV, LT, LU, MT, NL, PL, PT, RO, SK, SI, ES, SE) | ESEF xBRL-JSON via filings.xbrl.org — built (`EU`) with 13 verified starter tickers and LEI input. National registers were not verified for free accounts data. |
| Norway | Brreg annual accounts — built (`NO`). |
| India | Blocked (NSE/BSE licensed corporate data; no free commercial API). |
| Japan | EDINET API (free key, Public Data Licence 1.0) — qualifies, not built. Needs an EDINET subscription key and XBRL/CSV parsing. |
| Korea | OpenDART — terms do not clearly grant commercial display/storage; blocked for now. |
| Taiwan | TWSE OpenAPI prices and dividends — built (`TW`). Financial statements are latest quarter only. |
| Thailand, Vietnam, Singapore, Malaysia, Indonesia, Philippines, Hong Kong | No official free self-serve API with commercial display rights verified — blocked/uncertain. |
| Brazil, Mexico, Argentina, Chile, Colombia, Peru | Brazil CVM open data (DFP/ITR, ODbL) qualifies but needs ZIP file parsing of a full-year dataset — not built. Others no verified free API. |
| Australia, New Zealand | Openbroker brokers here are crypto exchanges; ASX/NZX equity data needs a licence — no equities source. |
| Switzerland, Turkey | Not ESEF; SIX/Borsa Istanbul market data is licensed — blocked. |
| UAE, Saudi Arabia, Israel, South Africa, Egypt | No qualifying free official API verified — blocked/uncertain. |

### Next 3 markets to add

1. **Brazil (`BR`)** — CVM open data (ODbL, free, commercial use with
   attribution and share-alike). Needs a ZIP reader and per-year DFP files;
   store parsed results because the yearly files are large.
2. **Japan (`JP`)** — EDINET API v2 with a free subscription key and Public
   Data Licence 1.0. Needs an EDINET code mapping and XBRL/CSV parsing. Jay
   must register for an EDINET API key.
3. **India (`IN`)** — only with a paid licence from NSE Data & Analytics or
   BSE; no free legal source exists under the rules.

## Ranked build order

Prices and dividends first, then fundamentals markets:

1. **TWSE OpenAPI** — prices, dividends (`TW`). Built (`v1.1.0`).
2. **ECB reference rates** — FX. Built (`v1.1.0`).
3. **Bank of Canada Valet** — FX. Not built (optional).
4. **Norway Brreg** — fundamentals (`NO`). Built (`v1.1.0`).
5. **filings.xbrl.org ESEF index** — UK fallback and `EU`. Built (`v1.2.0`).
6. **Canada SEC 40-F** — `CA`. Built (`v1.2.0`).
7. **Brazil CVM** — fundamentals (`BR`). Not built.
8. **Japan EDINET** — fundamentals (`JP`). Not built; needs a free API key.
9. **Taiwan TWSE OpenAPI statements** — latest quarter only; not annual history.
10. **Netherlands KVK** — basic company reference data only.

US and UK prices and dividends have no free legal source under the rules.
Keep Yahoo for those (Jay's decision), and revisit only if a display licence
is bought or a source changes its terms.

## Notes for the built sources

### TWSE OpenAPI (`TW`)

- Datasets: `exchangeReport/STOCK_DAY_ALL` and `opendata/t187ap45_L`, both
  listed on <https://openapi.twse.com.tw/> with links to the TWSE terms and
  the OGDL.
- Free limit: no numeric limit is published. Datasets update once a day after
  the close. The package sends at most 4 requests per second and leaves
  caching to the caller (`revalidate`).
- Attribution required by OGDL: credit the Taiwan Stock Exchange (TWSE) and
  name the dataset and year where shown.
- `STOCK_DAY_ALL` returns the latest trading day only. Store one quote per
  trading day to build history. Financial statements endpoints return the
  latest filed quarter only.
- Dates are Taiwan ROC dates (year 115 = 2026); the package converts them to
  ISO dates. Dividend per-share cash is the sum of the earnings, legal-reserve
  and capital-reserve cash columns.

### ECB reference rates

- API: <https://data.ecb.europa.eu/help/api/overview>. Series used:
  `EXR/D.<CUR>.EUR.SP00.A` (daily reference rates against the euro).
- Free limit: no numeric limit is published; no key. The package sends at
  most 5 requests per second.
- Reuse policy: free access and free reuse; cite the ECB as the source and do
  not modify the statistics.
- Returns the latest 5 observations per currency; a cross rate uses the
  latest date present in both series. Reference rates are not live prices.

### Norway Brreg (`NO`)

- Accounts API: `https://data.brreg.no/regnskapsregisteret/regnskap/<orgnr>`
  and entity name from `https://data.brreg.no/enhetsregisteret/api/enheter/<orgnr>`.
- Free limit: 30 requests/30 seconds, 300/10 minutes, 15,000/12 hours per
  client IP. The package sends one request every 1.2 seconds.
- Licence: Norwegian Licence for Open Government Data (NLOD); credit
  Brønnøysund Register Centre.
- Coverage: last three submitted annual accounts, standard-format accounts
  only; some special-reporting entities (banks, insurers) are not in the
  dataset. Consolidated group accounts (`KONSERN`) win over parent-only
  accounts (`SELSKAP`). No filed date is published, so `filed_date` is `null`
  and `accession` is the journal number.

### UK Companies House and ESEF fallback (`UK`)

- Companies House Data API and Document API: free key, 600 requests per 5
  minutes. The package sends at most 5 requests per second.
- Register data is under the Open Government Licence; follow Companies House
  terms.
- iXBRL facts: select the `Consolidated` group basis, drop segment and other
  dimensional facts, keep annual periods of 330–400 days (52/53-week years),
  read the currency from the unit, map FRC, UK GAAP and IFRS local tag names.
- PDF-only group accounts (Tesco, Unilever) have no iXBRL at Companies House.
  For mapped companies with an LEI, the adapter fills missing revenue or net
  income from the filings.xbrl.org ESEF index. A company number passed
  directly has no LEI and cannot use the fallback.

### EU ESEF (`EU`)

- Source: filings.xbrl.org JSON:API and xBRL-JSON (`/api/entities/<LEI>/filings`
  and `json_url`). No key; the package sends at most one request every 300 ms.
- Only undimensioned facts are used: ESEF primary statements are consolidated
  IFRS statements. xBRL-JSON end-exclusive periods are converted by subtracting
  one day (for example `2026-03-01T00:00:00` becomes `2026-02-28`).
- The latest 2 filings are read; later filings win for restated periods.
  `filed_date` is `null` for ESEF rows; `accession` is the filing id (`fxo_id`).
- Terms: filings.xbrl.org says there are no restrictions on use at present.
  It is a secondary index, not the regulator, and can lag or miss filings.
- Starter tickers are a small verified set; any 20-character LEI also works.

### Canada (`CA`)

- Source: SEC EDGAR `companyfacts` for the company's CIK, using Form 40-F
  annual facts. Same fair-access rules as US (10 requests/second, contact
  email in `SEC_USER_AGENT`).
- Reads `us-gaap` tags first, then `ifrs-full` tags (`Revenue`, `ProfitLoss`,
  `Assets`, `Equity`), which covers most Canadian banks and miners.
- Covers 40-F filers only. SEDAR+ rejects automated storage and has no API.

## Update 2026-12-24: Brazil, Japan and Netherlands built; other broker markets screened

This update covers the markets where Openbroker-connected brokers give Qualo
users holdings. It adds three fundamentals adapters and screens the rest
against the same four rules: official, documented, self-serve API of the data
owner or regulator; free and read-only; terms that allow commercial use and
display of figures to end users plus storage; and recorded limits and terms
link. No source is used by scraping, and no paid tier is used.

### Built in v1.3.0

| Source | Data | Docs | Free limit | Commercial display? | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Brazil CVM open data — DFP (`dfp_cia_aberta_YYYY.zip`) | Annual standardised statements (DRE, BPA, BPP) as semicolon CSV inside a yearly ZIP (about 13 MB), plus restatements | <https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp>, <https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/DFP/DADOS/> | No key; no fixed quota published; CVM says robot access may be limited to protect availability. Package sends one request per second. Files update weekly for restatements. | ODbL (Open Database License): commercial use allowed with attribution to CVM and share-alike on derivative databases (<https://dados.cvm.gov.br/about>, <https://opendatacommons.org/licenses/odbl/>) | No | **USE — built (`BR`)** | Medium |
| Japan EDINET API v2 (`documents.json`, `documents/{docID}`) | Annual securities reports (`docTypeCode` 120/130) XBRL facts via `type=5` XBRL-to-CSV ZIP (UTF-16LE, tab-delimited); document list JSON per filing date | <https://disclosure2dl.edinet-fsa.go.jp/guide/static/disclosure/download/ESE140206.pdf>, <https://disclosure2dl.edinet-fsa.go.jp/guide/static/disclosure/WZEK0110.html> | Free registration and API key. No numeric quota published; FSA may limit access by load and returns 429. API is date-keyed only; package scans the expected filing window and waits 350 ms between requests. | Public Data Licence 1.0 (PDL 1.0): commercial use allowed with source attribution and a note when data is edited; taxonomies excluded. FSA FAQ says there is no restriction aimed only at commercial use (<https://disclosure2dl.edinet-fsa.go.jp/guide/static/disclosure/WZEK0030.html>, <https://www.fsa.go.jp/en/policy/opendata/index.html>) | `EDINET_API_KEY` | **USE — built (`JP`)** | Medium–high |
| Netherlands KVK open financial statements dataset (`opendata.kvk.nl/api/v1/hvds/jaarrekeningen/kvknummer/{kvknummer}`) | Adopted annual accounts filed in XBRL as nested key/value JSON (`FinancialYear`, `DocumentAdoptionDate`, balance sheet, income statement) | <https://developers.kvk.nl/documentation/open-dataset-jaarrekeningen-api> | No key; 1 request per minute per IP and 150 requests per 5 minutes shared across all users. Package waits 61 s between requests. | CC BY 4.0 (commercial use with attribution) (<https://creativecommons.org/licenses/by/4.0/legalcode.en>) | No | **USE — built (`NL`)**; coverage is limited and live check hit 429 during testing | Medium |

Notes on the three builds:

- **Brazil (`BR`)**: starter tickers `PETR4`, `PETR3`, `VALE3`, `ITUB4`,
  `ITUB3`, `BBDC4`, `BBDC3`, `BBAS3`, `ABEV3`, `WEGE3`, `MGLU3`, `B3SA3`,
  `BBSE3`, `BPAC11`, `SANB11`; any 14-digit CNPJ also works. The adapter reads
  the current and previous yearly archives by default (the current archive can
  be partial early in the year) and keeps one row per metric/period. It uses
  consolidated rows (`_con`) over individual rows and the highest `VERSAO` for
  restatements. Verified live on 2026-12-24: PETR4 FY2025 revenue
  497,549,000,000 BRL, net income 110,605,000,000 BRL, assets
  1,223,389,000,000 BRL, equity 417,587,000,000 BRL. `filed_date` is not in
  the statement CSVs, so it is `null`. Attribution: cite CVM as the source and
  share alike on derivative databases (ODbL).
- **Japan (`JP`)**: starter tickers `7203`, `6758`, `8306`, `7974`, `9984`,
  `7267`, `8058`, `8001`, `9432`, `7201`; 5-digit securities codes and
  `E#####` EDINET codes also work. The adapter needs `EDINET_API_KEY` (a free
  key from the FSA EDINET site; sign-up needed — see below). The document list
  API only accepts a date, so the adapter scans the expected filing window
  derived from the company's fiscal year end (about 55–100 days after it) or
  the caller's `filingDateFrom` / `filingDateTo`. Document lists are cached
  in memory per date. Facts are read from the `type=5` CSV ZIP: current year
  (`当期`), no segment contexts, consolidated (`連結`) preferred over
  individual (`個別`), JP GAAP and IFRS tags and management-summary tags
  mapped. PDL 1.0 requires attribution and a note that values were selected
  and converted to the package schema. Mocked tests cover the API flow; a
  live run needs Jay's key.
- **Netherlands (`NL`)**: starter tickers `ASML`, `INGA`, `ADYEN`, `HEIA`,
  `AD`; any 8-digit KVK number also works. KVK maps filed XBRL into nested
  fields; the adapter prefers `ConsolidatedBalanceSheet` /
  `ConsolidatedIncomeStatement` over standalone statements and maps
  `ResultAfterTax` (net income), `Assets` / `EquityAndLiabilities` (assets)
  and `Equity` (equity). Revenue fields (`NetTurnover`, `Turnover`,
  `NetRevenue`, `SumOfRevenue`) are not present in every filing, so revenue
  can be absent. A 404 returns `[]` because the open dataset covers only
  adopted XBRL filings; not every listed company is in it. A live request for
  ASML during testing returned 404, then 429 (shared limit); mocked tests
  cover the mapping. CC BY 4.0 requires attribution to KVK.

### Screened in this pass (not built)

| Country / source | Data | Docs | Free limit | Commercial display? | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| South Korea — OpenDART (FSS DART) | Original disclosures, financial statements XML, quarterly bulk financial statements | <https://engopendart.fss.or.kr/intro/main.do>, <https://engopendart.fss.or.kr/intro/terms.do> | Free key; usage allowance is set by OpenDART and can change (request-limit errors around 20,000 requests/day in practice) | Introduction says individuals, companies and institutions can use the API, but the terms limit usage and do **not** clearly grant commercial end-user display, storage or redistribution of extracted figures | Free key | **UNCERTAIN — not built.** Check terms in writing before use; treat as blocked for now. | Medium |
| India — NSE, BSE, MCA21 | Corporate results and filings | <https://www.nseindia.com/static/market-data/corporate-data-subscription>, <https://www.nseindia.com/static/market-data/nse-data-policy>, <https://marketdata.bseindia.com/> | NSE/BSE corporate data is licensed; BSE needs KYC, agreement and fees; redistribution priced | Commercial market data must come from NSE Data at an approved price; BSE tariff lists a redistribution licence fee; no free commercial tier | Agreement | **REJECT.** No free official source with commercial display rights; website endpoints are not a licensed API and scraping is forbidden. | — |
| Japan — JPX / J-Quants (prices) | TSE prices and history | <https://www.jpx.co.jp/english/markets/paid-info-equities/realtime>, <https://jpx.gitbook.io/j-quants-en> | Paid; J-Quants is positioned for individuals | Redistribution needs prior permission; not a free commercial display licence | Licence | **REJECT** for prices. EDINET (above) is the qualifying Japan source for fundamentals. | — |
| Germany — Unternehmensregister Open Data API / Bundesanzeiger | Published accounting documents and deposited balance sheets | <https://www.unternehmensregister.de/nutzungsbedingungen-opendata.pdf>, <https://www.bundesanzeiger.de/pub/D088.pdf> | Free registered Open Data API; numeric quota not published | Terms restrict API access/processing to eligible EU/EEA users and prohibit use/processing in third countries; commercial end-user display, storage duration and redistribution are not clearly granted. Deposited balance sheets are fee-bearing. | Account | **UNCERTAIN — not built.** Needs legal review of third-country and display rights. | Medium–high |
| Netherlands — KVK open dataset (basis bedrijfsgegevens) | Company reference data only | <https://developers.kvk.nl/en/documentation/open-dataset-basis-bedrijfsgegevens-api> | 1 request/minute per IP; 200 requests/5 minutes shared | CC BY 4.0 | No | **USE for reference data, not accounts** (the jaarrekeningen dataset above is built for `NL`). | Low |
| Austria — Firmenbuch / JUSTIZ | Company register; annual accounts as paid documents | <https://justizonline.gv.at/jop/web/faq/kategorie/1/firmenbuchabfrage> | Free partial current extract only; full extracts and annual accounts are paid | No free statements reuse terms found; annual accounts are fee-bearing | Account | **REJECT.** No free self-serve API for financial statements. Austrian listed groups are covered by the `EU` ESEF adapter. | — |
| Czechia — ARES (MFCR) | Register and entity data; no structured statements API verified | <https://data.mf.gov.cz/api/ares.html> | MFCR warns against more than 500 requests/minute and reserves the right to restrict abusive/automated use | Reuse licence for financial figures, commercial display and storage not established | No | **REJECT for fundamentals; UNCERTAIN for reference data.** Czech listed groups are covered by `EU` (ESEF). | Medium |
| Poland — KRS Open API / MojePaństwo / GPW | Current and full register extracts; no structured statements API verified | <https://prs.ms.gov.pl/krs/openApi> | Numeric quota and reuse licence for financial figures not verified | Not verified | No | **REJECT for fundamentals.** Polish listed groups are covered by `EU` (ESEF). | Medium |
| Turkey — Borsa Istanbul / MKK / KAP | Listed-company disclosures and statements | No qualifying free documented API verified | Not verified | Not verified | — | **UNCERTAIN / REJECT.** Borsa Istanbul market data is licensed; no free statements API with commercial display terms verified. | — |
| Australia — ASIC company-register APIs / ASX | Company register data; ASX prices | <https://www.asic.gov.au/online-services/information-for-intermediaries/application-programming-interfaces-apis>, <https://www.asx.com.au/connectivity-and-data/information-services/price-data/how-to-access-asx-price-data> | ASIC API is free but needs Digital Service Provider approval; ASIC says new DSP applications are closed until 2027. ASX needs a MarketSource agreement and usage reporting. | \"No fee to access\" is not a commercial reuse licence for statements; ASX data is licensed and not free | Approval / licence | **REJECT.** No free equities statements source; Openbroker brokers in AU/NZ are crypto exchanges. | — |
| Singapore — ACRA Financial Information Query API / SGX | Basic financial details for companies that filed XBRL; SGX prices | <https://www.acra.gov.sg/resources/eservice-tools-portals/api-marketplace>, <https://www.acra.gov.sg/resources/open-data-initiative> | API availability, price and quota not verified in this pass | Commercial display/storage rights not verified | Account | **UNCERTAIN — not built.** SGX has no official free self-serve market-data API. | Medium |
| Thailand — SEC Open Data (One Report API) | One Report annual-report data catalogue includes financial statements and ratios; API uses `/onereport/*` with a Subscription-key | <https://secopendata.sec.or.th/>, <https://secopendata.sec.or.th/sec-open-apis?id=sec-api-overview&type=getting-started&user=developer>, <https://api-portal.sec.or.th/Agreement> | Requires product subscription key; old portal documented 3,000 calls/300 seconds (confirm on new portal) | SEC Open Data says data is free for commercial and personal use; API terms still govern accuracy and use, but the exact financial-statements endpoint and fields are not published clearly enough to build without guessing | Free key/subscription | **UNCERTAIN — not built.** Do not guess an endpoint; build after the exact API schema is confirmed. | Medium |
| Thailand — SET / SETSMART | Company fundamental data and ratios | <https://media.set.or.th/set/Documents/2022/Oct/05_1_Company_Fundamental_Specification.pdf> | 30 requests/minute, 2 s between requests | History depends on the SETSMART package; free access and commercial display/redistribution rights not established | API key / package | **REJECT.** Not a free commercial display source. | — |
| Indonesia — IDX | Financial statements and annual reports; IDX Data Reference | <https://www.idx.co.id/en/listed-companies/financial-statements-and-annual-report>, <https://www.idx.co.id/en/products/idx-data-services> | No free API limit published; IDX Data Reference is a subscription product with licensing categories | No free commercial display licence for statements established | Subscription | **REJECT.** | — |
| Philippines — SEC AFS API (SECNumber) / PSE | Audited financial statements extracted from filed AFS via SECNumber API | <https://portal.sec.gov.ph/home/guides/API_DOCUMENTATION.pdf> | No published numeric limit established; output can reflect OCR as filed | Price, licence, commercial display and storage rights not established; PSE has no free API verified | Not verified | **UNCERTAIN — not built.** Verify access approval, fees and licence first. | Medium |
| South Africa — JSE Company Financials / CIPC | JSE company financial products (CSV/XML); CIPC read-only register API | <https://marketdataconnect.jse.co.za/pages/Company-Financials-Daily>, <https://developer.cipc.co.za/> | JSE access needs approval, licensing and payment; CIPC API needs OAuth and product subscription | JSE governed by a paid Data Agreement; CIPC financial-statement endpoints and reuse rights not established | Account / subscription | **REJECT** for JSE; **UNCERTAIN** for CIPC (register data, not statements). | — |
| Hong Kong — HKEXnews / HKEX | Filings; day-end closing files | <https://www.hkex.com.hk/eng/ods/historicalData.aspx> | Paid (for example HKD 1,500/month); no free statements API verified | Licence required | Account | **REJECT.** | — |
| Vietnam / Malaysia — HOSE, HNX, Bursa Malaysia, SSI/TCBS/DNSE ecosystem | Listed-company statements and prices | No official free self-serve API with commercial display rights verified | Not verified | Not verified | — | **UNCERTAIN / REJECT.** | — |
| Mexico / Chile / Colombia / Peru / Argentina | Listed-company statements and prices | BMV and BYMA are paid or uncertain; Chile CMF BEST+ needs a key and unverified terms; Colombia/Peru not verified | Not verified | Not verified | Varies | **REJECT** (Mexico, Brazil B3 prices) / **UNCERTAIN** (others). | — |
| UAE / Saudi Arabia / Israel / Egypt | Listings and prices | No official free self-serve statements API with commercial display rights verified | Not verified | Not verified | — | **UNCERTAIN / REJECT.** | — |
| Switzerland — SIX Swiss Exchange | Prices and data | <https://www.six-group.com/en/market-data/data-services.html> | No free tier found | Redistribution needs permission and licence fee | Licence | **REJECT.** Swiss companies are not ESEF; no qualifying source. | — |
| Taiwan — TWSE OpenAPI statements / TPEx | Latest quarter statements on TWSE OpenAPI; OTC prices | <https://openapi.twse.com.tw/>, <https://www.tpex.org.tw/openapi/> | No numeric quota; latest quarter only; TPEx limits not verified | OGDL 1.0 for TWSE datasets with attribution (<https://data.gov.tw/en/license>); TPEx not verified | No | **USE — latest quarter only** (not mapped); prices/dividends are built (`TW`). | Medium |

### Coverage after v1.3.0

| Openbroker market | Qualo market | Source | Status |
| --- | --- | --- | --- |
| United States | `US` | SEC EDGAR `companyfacts` | Built (v1.0.0). No free legal US price/dividend feed. |
| Canada | `CA` | SEC Form 40-F `companyfacts` | Built (v1.2.0) for 40-F filers only. SEDAR+ rejects automated use. |
| United Kingdom | `UK` | Companies House iXBRL + ESEF fallback | Built (v1.0.0 / v1.2.0). |
| EU/EEA (incl. Germany, Netherlands, Austria, Czechia, Poland, and others) | `EU` | filings.xbrl.org ESEF xBRL-JSON | Built (v1.2.0) for listed IFRS reporters in the index; starter tickers only. |
| Norway | `NO` | Brreg annual accounts | Built (v1.1.0). |
| Brazil | `BR` | CVM DFP open data (ODbL) | Built (v1.3.0). |
| Japan | `JP` | EDINET API v2 (PDL 1.0) | Built (v1.3.0); needs `EDINET_API_KEY`. |
| Netherlands | `NL` | KVK open jaarrekeningen (CC BY 4.0) | Built (v1.3.0); limited coverage. |
| Taiwan | `TW` | TWSE OpenAPI | Prices and dividends built (v1.1.0); statements latest quarter only. |
| India | — | NSE/BSE licensed corporate data | Blocked; no free commercial source. |
| South Korea | — | OpenDART | Uncertain; terms do not clearly grant commercial display/storage. |
| Australia, New Zealand | — | ASX/NZX licensed; Openbroker brokers are crypto | Blocked; no free equities source. |
| Singapore, Thailand, Indonesia, Philippines, Vietnam, Malaysia, Hong Kong | — | No qualifying free official API verified | Blocked/uncertain (see table above). |
| Turkey, Switzerland | — | Borsa Istanbul / SIX licensed; not ESEF | Blocked for now. |
| Mexico, Chile, Colombia, Peru, Argentina | — | No qualifying free API verified (Brazil and Argentina uncertain) | Blocked/uncertain. |
| UAE, Saudi Arabia, Israel, South Africa, Egypt | — | No qualifying free official API verified | Blocked/uncertain. |

### Ticker and company directory

`v1.3.0` adds a static, searchable directory built from the per-market starter
mappings (`US`, `UK`, `CA`, `EU`, `NO`, `BR`, `JP`, `NL`, `TW`). Every entry
has `ticker`, `market`, `exchange`, `country`, `name` and `company_id`. This
lets Qualo insights pages resolve a held ticker or company name to the market
and canonical id that `getFundamentals` needs. The directory is static; it is
not a complete exchange list. Add companies to the per-market `companies.ts`
file to widen it.
