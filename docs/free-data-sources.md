# Free data sources for fundamentals, prices and dividends

How much market and company data can we pull legally, for free, by this
package? This report checks official APIs, open data and vendor free tiers
for fundamentals, prices and dividends, worldwide. It also lists what the
package already pulls and what was added in `v1.1.0`.

Date checked: 2026-12-21. Sources change their terms; re-check before launch.
This is a source-screening report, not legal advice.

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

### Prices and dividends: what passes

| Rank | Source | Data | Built in v1.1.0 |
| --- | --- | --- | --- |
| 1 | Taiwan Stock Exchange OpenAPI (`TWSE OpenAPI`) | Latest end-of-day prices for all listed stocks and ETFs, dividend distributions, quarterly statements | Yes: `getPrice`, `getDividends` (market `TW`) |
| 2 | European Central Bank reference rates (ECB Data Portal API) | Daily EUR reference FX rates (cross rates like GBP/USD derived) | Yes: `getFxRate` |
| 3 | Bank of Canada Valet | Daily CAD reference FX rates | No (FX only, low effort) |

**No free legal source passes for US or UK listed-company prices or
dividends.** Free vendor tiers are personal or internal use only; the
exchanges and LSEG require a display/redistribution licence. Qualo stays on
Yahoo for US and UK prices and dividends until Jay gets a display licence or a
source changes its terms.

### Fundamentals: what passes

| Rank | Source | Data | Built in v1.1.0 |
| --- | --- | --- | --- |
| 0 | US SEC EDGAR `companyfacts` | US annual revenue, net income, assets, equity | Already in v1.0.0 |
| 0 | UK Companies House Data API and Document API (iXBRL) | UK annual revenue, net income, assets, equity | Already in v1.0.0 |
| 1 | Norway Brønnøysund Register Centre (Regnskapsregisteret accounts API + Enhetsregisteret) | Norwegian annual accounts (operating income, annual result, total assets, equity), consolidated group accounts | Yes: market `NO` |
| 2 | Brazil CVM open data (DFP/ITR) | Brazilian annual and quarterly statements (CSV/ZIP files) | No |
| 3 | Japan EDINET API | Japanese annual securities reports (XBRL), needs a free key | No |
| 4 | Taiwan TWSE OpenAPI financial statements | Latest filed quarter only (income statement and balance sheet), not annual history | Not mapped yet |
| 5 | Netherlands KVK open dataset | Basic company reference data only, not accounts | No |

Sources that fail or stay uncertain are listed below with the reason.

## How to read the tables

- **Docs**: link to the official API documentation or dataset page.
- **Free limit**: the published limit. "Not published" means the terms did
  not state a number; we still rate-limit our requests.
- **Commercial display**: does the source's own terms allow commercial use,
  end-user display and storage? The licence/terms link is in the notes.
- **Key**: free key, no key, or account required.
- **Verdict**: USE / REJECT / UNCERTAIN, with effort to build
  (low / medium / high).

## Prices and dividends

### US and UK first

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SEC EDGAR | Filings and XBRL facts; no share prices or dividend feed | <https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data> | 10 requests/second, no key | Public filings; commercial use of filings allowed | No | **USE for fundamentals only** | — |
| NYSE | Closing prices, corporate actions | <https://www.nyse.com/market-data/historical> | No free self-serve API | Redistribution licence and fees required | Account/licence | **REJECT** | — |
| Nasdaq (official exchange / Nasdaq Data Link) | Quotes, EOD prices | <https://docs.data.nasdaq.com/docs/api-for-real-time-or-delayed-data>, <https://docs.nasdaq.com/data-link> | Exchange API is sales-led; Data Link EOD US stock prices are Premium | Data Link general terms: internal business purposes only; derived data needs approval (<https://data.nasdaq.com/terms>) | Key/account | **REJECT** (free public display) | — |
| LSEG / London Stock Exchange | UK prices and history | <https://developers.lseg.com/> | No free self-serve feed found | Redistribution licence required; website display is a licensed use (<https://www.londonstockexchange.com/content/dam/lse/en_us/documents/pricing-and-policies/market-data-policy-guidelines-2026.pdf>) | Licence | **REJECT** (free display) | — |
| Alpha Vantage | US/global prices, dividends | <https://www.alphavantage.co/documentation> | 25 requests/day | Terms: personal, non-commercial use unless agreed in writing (<https://www.alphavantage.co/terms_of_service/>) | Free key | **REJECT** | Low |
| Finnhub | Quotes, limited free data | <https://api.finnhub.io/docs/api> | 60 calls/minute | All plans strictly personal use; sharing derived results needs written approval (<https://www.finnhub.io/terms-of-service>) | Free key | **REJECT** | Low |
| Financial Modeling Prep | EOD prices, dividends, fundamentals | <https://site.financialmodelingprep.com/developer/docs> | 250 calls/day, 500 MB per 30 days | Free plan personal use; display/redistribution needs a Data Display and Licensing Agreement (<https://site.financialmodelingprep.com/terms-of-service>) | Free key | **REJECT** | Low |
| EODHD | EOD prices, dividends | <https://eodhd.com/financial-apis> | Sandbox: 20 API calls/day | Personal packages only; display/redistribution forbidden without written approval (<https://eodhd.com/financial-apis/terms-conditions>) | Free key | **REJECT** | Low |
| Polygon (Massive) | US EOD prices, corporate actions | <https://massive.com/docs> | Free Basic: 5 calls/minute | Free Basic is individual use; market-data terms bar commercial/end-user use (<https://massive.com/terms/market_data_terms.pdf>) | Free key | **REJECT** | Low |
| Tiingo | EOD prices | <https://www.tiingo.com/documentation/general/overview> | Starter: 50 requests/hour, 1,000/day, 1 GB/month, 500 symbols/month | API data is for internal consumption only; redistribution needs permission and fees (<https://www.tiingo.com/tos>) | Free key | **REJECT** | Low |
| marketstack | EOD prices, splits, dividends | <https://docs.apilayer.com/marketstack/docs/api-documentation> | 100 requests/month | Free plan is non-commercial use (<https://marketstack.com/pricing>) | Free key | **REJECT** | Low |
| Alpaca Market Data | US IEX prices | <https://docs.alpaca.markets/us/docs/about-market-data-api> | Basic: 200 historical calls/minute | Internal business use only; no redistribution (<https://files.alpaca.markets/disclosures/library/Alpaca+-+Market+Data+-+Master+Services+Agreement.pdf>) | Free key | **REJECT** | Low |
| Twelve Data (for reference; ruled out by Jay) | Prices | <https://twelvedata.com/pricing> | Basic: 8 credits/minute, 800/day | Basic is for evaluation only, not licensed for commercial use (<https://twelvedata.com/terms>) | Free key | **REJECT** | Low |
| Stooq | Historical prices | No documented API | No qualifying API | Personal use only; redistribution and commercial use prohibited (<https://stooq.com/terms.html>) | No | **REJECT** | — |
| Bank of England database | UK economic and financial series (not share prices) | <https://www.bankofengland.co.uk/boeapps/database/> | Not published | Database under UK Open Government Licence unless stated; API terms not verified | No | **UNCERTAIN** (FX/economic only) | Low |

### Europe

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ECB Data Portal API (reference rates) | Daily EUR reference FX rates (EUR/USD, EUR/GBP, ...) | <https://data.ecb.europa.eu/help/api/overview> | No numeric quota published; no key | Free access and free reuse with source citation and no modification of statistics (<https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html>) | No | **USE** (FX only) | Low (built) |
| Deutsche Börse Public Dataset (AWS) | Xetra/Eurex minute trades | <https://registry.opendata.aws/deutsche-boerse-pds/>, <https://github.com/Deutsche-Boerse/dbg-pds> | No key | Licence is Non-commercial; dataset marked deprecated | No | **REJECT** | — |
| Deutsche Börse delayed data | Xetra delayed prices | <https://mds.deutsche-boerse.com/mds-en/real-time-data/agreements> | Free after 15 minutes | Free use only if the user does not commercialise the data; redistribution fee-liable | Account | **REJECT** | — |
| Euronext | Quotes, EOD, historical, dividends | <https://www.euronext.com/en/data/how-access-market-data/web-services>, <https://www.euronext.com/en/data/historical-data> | Historical data is paid; delayed data free for internal use | Redistribution needs a market-data agreement (<https://www.euronext.com/en/data/pricing-specs-agreements/data-agreements-types>) | Licence | **REJECT** | — |
| SIX Swiss Exchange | Swiss prices | <https://www.six-group.com/en/market-data/data-services.html> | No free tier found | Redistribution needs prior permission and licence fee (<https://www.six-group.com/dam/download/market-data/exfeed/agreements-mdla/six-exfeed-mdla-gtc-v.pdf>) | Licence | **REJECT** | — |
| Nasdaq Nordic / Baltic | Nordic prices | <https://www.nasdaq.com/docs/data/Nasdaq_European_Data_Policies_September_2026> | Delayed data free in some cases | External redistribution for a fee is fee-liable; no general free API right | Licence | **UNCERTAIN / likely REJECT** | — |
| Warsaw GPW, Oslo Børs, Borsa Italiana | Prices | No free self-serve API verified | Not verified | Not verified | Licence | **UNCERTAIN** | — |

### Asia-Pacific

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Taiwan Stock Exchange OpenAPI | Latest EOD open/high/low/close, volume, turnover for all listed stocks and ETFs; dividend distributions; quarterly statements | <https://openapi.twse.com.tw/> (spec: <https://openapi.twse.com.tw/v1/swagger.json>) | No numeric quota published; data updates once a day after close | Open Government Data License v1.0 (OGDL): royalty-free, worldwide licence for any purpose, including products and services, with attribution (<https://data.gov.tw/en/license>); TWSE terms (<https://www.twse.com.tw/en/terms/use.html>) carve out open-data items | No | **USE** (open-data endpoints only) | Low (built) |
| Taiwan TPEx OpenAPI (OTC market) | OTC prices and dividends | <https://www.tpex.org.tw/openapi/> | Not verified | Not verified | No | **UNCERTAIN** | Low |
| JPX / TSE | Japanese prices | <https://www.jpx.co.jp/english/markets/paid-info-equities/realtime> | Paid service; J-Quants described as for individuals (<https://www.jpx.co.jp/english/markets/other-data-services/j-quants-api>) | Redistribution needs prior permission | Licence | **REJECT** | — |
| Hong Kong HKEX | Day-end closing files | <https://www.hkex.com.hk/eng/ods/historicalData.aspx> | Paid (for example HKD 1,500/month for a daily file) | Licence required | Account | **REJECT** | — |
| Singapore SGX | Prices | No official free self-serve API verified | Not verified | Not verified | — | **UNCERTAIN / REJECT** | — |
| India NSE | Market data | <https://www.nseindia.in/static/market-data/nse-data-policy> | Commercial market data is priced | "Any Market Data being accessed for commercial purposes shall be provided by NSE Data at a price approved by its Board" | Licence | **REJECT** | — |
| India BSE | Market data feed | <https://marketdata.bseindia.com/> | Paid plans, KYC required | No free commercial tier verified | Licence | **REJECT** | — |
| Australia ASX | Prices | <https://www.asx.com.au/connectivity-and-data/information-services/price-data/how-to-access-asx-price-data> | MarketSource agreement; usage reporting | Not free | Licence | **REJECT** | — |
| New Zealand NZX | Prices | <https://www.nzx.com/services/data-connectivity/nzx-market-data/data-licensing> | Distribution licence, fees | Redistribution to end users needs a Distribution Licence | Licence | **REJECT** | — |
| Thailand SET | EOD prices | <http://www.set.or.th/en/services/connectivity-and-data/data/end-of-day> | Contact SET for service | No free commercial display right found | Licence | **UNCERTAIN / REJECT** | — |
| KRX, IDX, Bursa Malaysia, PSE, HOSE, Saudi Tadawul, Abu Dhabi, Qatar, Egypt, Borsa Istanbul, JSE, Athens, Vienna, Tel Aviv | Prices | Not verified | Not verified | Not verified | — | **UNCERTAIN** | — |

### Americas (outside the US)

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Brazil B3 COTAHIST | Historical yearly quote files since 1986 (unadjusted) | <https://b3.com.br/pt_br/market-data-e-indices/servicos-de-dados/market-data/historico/mercado-a-vista/cotacoes-historicas/> | Free download, no key | B3 says the series is strictly for informational consultation; commercial use and redistribution need prior written authorisation (<https://www.b3.com.br/pt_br/termos-de-uso-e-protecao-de-dados/termos-de-uso>) | No | **REJECT** (no commercial licence) | Low |
| Canada TMX / TSX | Prices, trading data | <https://www.tsx.com/en/company-services/understanding-your-stock-s-trading/market-and-trading-data> | No free general API | TMX terms restrict commercial use; issuer products are not a general licence (<https://www.tsx.com/en/terms-of-use>) | Licence | **REJECT** | — |
| Mexico BMV | Prices, EOD | <http://bmv.com.mx/es/productos-de-informacion/market-data> | Paid products | Licence contract and fees required (<http://www.bmv.com.mx/work/models/Grupo_BMV/Resource/1999/32/images/Politicas_de_Distribucion_de_Informacion_2025.pdf>) | Licence | **REJECT** | — |
| Argentina BYMA Market Data APIs | Real-time, 20-minute delayed and EOD prices | <https://www.byma.com.ar/productos/productos-de-datos/market-data/apis> | EOD: no cost, 1,000 applications/month; access request required | BYMA owns the information rights; commercial display/storage rights for the free EOD plan not confirmed | Subscription | **UNCERTAIN** | Medium |
| Bank of Canada Valet | Daily CAD FX and economic series | <https://www.bankofcanada.ca/valet/docs> | No key, no fee; no numeric quota published (asks for gradual requests and caching) | Valet is meant for programmatic use; use with attribution and check terms (<https://www.bankofcanada.ca/terms>) | No | **USE** (FX only) | Low |

### Government open-data portals and central banks

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| data.gov (US) | Catalogue of US government datasets | <https://data.gov> | Dataset-specific | Dataset-specific; no blanket licence | No | **USE for discovery only** |
| data.gov.uk | Catalogue of UK datasets | <https://www.data.gov.uk> | Dataset-specific | Mostly Open Government Licence; dataset-specific | No | **USE for discovery only** |
| data.europa.eu | EU dataset catalogue and search API | <https://data.europa.eu/en/faq> | Search API read-only, no key | Portal does not grant a blanket licence; each dataset has its own (<https://data.europa.eu/en/legal-notice>) | No | **USE for discovery only** |
| data.gov.tw | Taiwan open data (source of TWSE OGDL licence) | <https://data.gov.tw/en/license> | No key | OGDL 1.0: commercial use with attribution | No | **USE** (licence text) |
| data.gov.sg | Singapore datasets and API | <https://guide.data.gov.sg/developer-guide/api-overview/api-rate-limits> | 6–30 requests per 10 seconds by access tier | Per-dataset licence; no blanket reuse | Optional dev/prod key | **USE only for datasets whose licence allows it** |
| dados.gov.br | Brazil catalogue (includes CVM datasets) | <https://dados.gov.br> | No key | Per-dataset licence (CVM datasets: ODbL) | No | **USE for discovery only** |
| open.canada.ca | Canada open data API | <https://open.canada.ca/en/access-our-application-programming-interface-api> | No key, no numeric limit found | Open Government Licence: commercial use allowed with attribution (<https://open.canada.ca/en/open-government-licence-canada>) | No | **USE only for OGL datasets; no listed-company prices/fundamentals found** |
| ECB reference rates | FX | <https://data.ecb.europa.eu/help/api/overview> | No quota published | Free reuse with citation (<https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html>) | No | **USE** (built) |
| Bank of Canada Valet | FX | <https://www.bankofcanada.ca/valet/docs> | No quota published | Attribution; terms reviewed as permitting use | No | **USE** (FX only) |
| Bank of England database | UK economic series | <https://www.bankofengland.co.uk/legal> | Not published | UK OGL unless stated; API terms not fully verified | No | **UNCERTAIN** |
| US Federal Reserve H.10 | FX | <https://www.federalreserve.gov/releases/h10/> | Not verified | Not verified | No | **UNCERTAIN** |

### Company IR pages and filing archives

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| Company investor relations sites (PDF/HTML reports, spreadsheets) | Company-published accounts and presentations | No documented public API or bulk licence found; sites have their own terms | Not applicable | No commercial reuse licence; scraping is not allowed by our rules | — | **REJECT** (no API) |

## Fundamentals

### What the package already pulls (v1.0.0)

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| US SEC EDGAR `companyfacts` and submissions | Annual revenue, net income, assets, equity from XBRL | <https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data>, <https://www.sec.gov/page/sec-api-documentation> | 10 requests/second, no key | Public filings; commercial use allowed | `SEC_USER_AGENT` with contact email | **USE** (built) | — |
| UK Companies House Data API and Document API | UK annual accounts (iXBRL): revenue, net income, assets, equity; company profile and filing history | <https://developer.company-information.service.gov.uk/> | Free key; 600 requests per 5 minutes (<https://developer-specs.company-information.service.gov.uk/guides/rateLimiting>) | Register data published under Open Government Licence; follow Companies House terms | Free key (`COMPANIES_HOUSE_API_KEY`) | **USE** (built) | — |

### Regulators, registers and open data (other markets)

| Source | Data | Docs | Free limit | Commercial display | Key | Verdict | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Norway Brønnøysund Register Centre (Regnskapsregisteret) | Annual accounts JSON: operating income, annual result, total assets, equity; last three submitted years; consolidated group accounts when filed | <https://www.brreg.no/en/use-of-data-from-the-bronnoysund-register-centre/datasets-and-api/data-from-the-annual-accounts> | No key; 30 requests/30 seconds, 300/10 minutes, 15,000/12 hours per IP; standard-format accounts only; updated five days a week | Norwegian Licence for Open Government Data (NLOD), attribution required (<https://data.norge.no/nlod/en>) | No | **USE** (built, market `NO`) | Low |
| Norway Enhetsregisteret | Company name and organisation data | <https://data.brreg.no/enhetsregisteret/api/docs/index.html> | Same Brreg limits; no key | NLOD | No | **USE** (built, used for names) | Low |
| Brazil CVM open data | Listed-company registry, DFP annual and ITR quarterly statements (CSV/ZIP files) | <https://dados.cvm.gov.br/group/companhias>, <https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp> | No key; no fixed quota published; CVM may limit simultaneous robot access | ODbL (attribution and share-alike on derivative databases); cite CVM as source (<https://dados.cvm.gov.br/about>) | No | **USE** (not built) | Medium–high |
| Japan EDINET API | Filing lists and documents (XBRL) for Japanese securities reports | <https://disclosure2dl.edinet-fsa.go.jp/guide/static/disclosure/WEEK0060.html> | Free registration and API key; no numeric quota published; terms allow access limits | Public Data Licence PDL 1.0: commercial use allowed with attribution and a note that data was edited; no commercial-only restriction (<https://disclosure2dl.edinet-fsa.go.jp/guide/static/disclosure/WZEK0030.html>) | Free key (registration) | **USE** (not built) | Medium |
| Taiwan TWSE OpenAPI financial statements | Latest filed quarter income statement and balance sheet for listed companies (`t187ap06_L_*`, `t187ap07_L_*`) | <https://openapi.twse.com.tw/> | No numeric quota published | OGDL 1.0 with attribution (<https://data.gov.tw/en/license>) | No | **USE — latest quarter only**; not annual history (not mapped) | Medium |
| Netherlands KVK open dataset | Basic company reference data only | <https://developers.kvk.nl/en/documentation/open-dataset-basis-bedrijfsgegevens-api> | No key; 1 request/minute per IP and 200 requests/5 minutes across all users | CC BY 4.0 (<https://creativecommons.org/licenses/by/4.0/legalcode.en>) | No | **USE for reference data, not accounts** | Low |
| Singapore ACRA open datasets / data.gov.sg | Company registry datasets; listed-company fundamentals coverage varies | <https://www.acra.gov.sg/resources/open-data-initiative> | Free machine-readable datasets; data.gov.sg API limits by tier | Check each dataset licence; ACRA API Marketplace is separate and its free commercial terms were not verified | No / varies | **USE conditionally** | Low–medium |
| EU ESEF via filings.xbrl.org | Index, filing packages and xBRL-JSON for ESEF filings | <https://filings.xbrl.org/docs/api> | Free API, no key, no quota published | "No restrictions on the ways that the data can be used" (<https://filings.xbrl.org/docs/about>); not a regulator and not complete — validate against the original filing | No | **UNCERTAIN** (not a data owner; best-effort index) | Medium |
| EU ESAP (European Single Access Point) | Planned EU-wide access point | <https://www.esma.europa.eu/esmas-activities/data/european-single-access-point-esap> | Public access planned from July 2027 | Not yet available | — | **REJECT for now** | — |
| Sweden Bolagsverket valuable datasets | Company and annual report data | <https://bolagsverket.se/apierochoppnadata/hamtaforetagsinformation/vardefulladatamangder> | Free, no agreement; exact API quota not verified | Exact licence wording for commercial display/storage not verified | Not verified | **UNCERTAIN** | Medium |
| Korea OpenDART | Disclosure XML, financial statements | <https://engopendart.fss.or.kr/intro/main.do>, <https://opendart.fss.or.kr/guide/detail.do?apiGrpCd=DS001&apiId=2019001> | Free key; request-limit errors around 20,000 requests (configured limit may vary) | Service is free in principle, but terms do not clearly grant commercial redistribution/display and storage | Free key | **UNCERTAIN** | Medium |
| Canada SEDAR+ | Issuer filings and documents | <https://www.sedarplus.ca/onlinehelp/general-help/getting-started/general-public-access> | Public search and downloads; no API | Terms prohibit commercialising, building a database, storing in a database and automated scraping (<https://www.sedarplus.ca/onlinehelp/terms-of-use>) | No | **REJECT** | — |
| Germany, France (INPI RNE), Italy, Spain, Denmark, Finland, Estonia, Chile, India MCA, Australia ASIC, Mexico CNBV, Argentina CNV | Company filings and registers | No verified free, documented API with commercial display/storage terms | Not verified | Not verified | — | **UNCERTAIN** | Medium–high |
| Chile CMF BEST+ API | Financial and statistical series | <https://best.cmfchile.cl/api> | Free API key on request; no numeric quota verified | Terms not verified; coverage of listed-company fundamentals not verified | Free key | **UNCERTAIN** | Medium |
| Chile CMF Bancos API | Banking statistics | <http://api.cmfchile.cl/que-es-api.html> | Key; 10,000 requests/month | Publication allowed with source mention; commercial scope unclear | Free key | **UNCERTAIN** (banking, not equities) | — |
| Hong Kong HKEXnews, Singapore SGX, India NSE/BSE, Australia ASX | Filings and financial statements | No qualifying free API with commercial display terms verified | Not verified | Not verified | — | **UNCERTAIN / REJECT** | — |

### Vendor free tiers for fundamentals

The same vendor terms apply to fundamentals as to prices (see above):
free tiers are personal, internal or evaluation use only, or need a separate
display agreement. **REJECT** for public display:
Alpha Vantage (25/day), Finnhub (60/min), Financial Modeling Prep (250/day),
EODHD (20/day), Polygon (5/min), Tiingo (50/hour, 1,000/day),
marketstack (100/month), Nasdaq Data Link (dataset-specific; general terms
internal use only), Alpaca (200 historical calls/min, internal use only),
Twelve Data (8 credits/min, 800/day, evaluation only).

### Official exchange APIs for fundamentals

JPX (J-Quants, individual service), HKEX, ASX, NZX, NSE/BSE, TMX, BMV and
KRX do not offer a free self-serve API whose terms allow commercial display
of derived fundamentals to end users. **REJECT** or **UNCERTAIN** as listed in
the prices section.

## Ranked build order

Prices and dividends first, then fundamentals markets:

1. **TWSE OpenAPI** — prices, dividends (`TW`). Built.
2. **ECB reference rates** — FX. Built.
3. **Bank of Canada Valet** — FX. Not built (optional).
4. **Norway Brreg** — fundamentals (`NO`). Built.
5. **Brazil CVM** — fundamentals (`BR`). Not built.
6. **Japan EDINET** — fundamentals (`JP`). Not built; needs a free API key.
7. **Taiwan TWSE OpenAPI statements** — latest quarter only; not annual history.
8. **Netherlands KVK** — basic company reference data only.

US and UK prices and dividends have no free legal source under the rules.
Keep Yahoo for those (Jay's decision), and revisit only if a display licence
is bought or a source changes its terms.

## Notes for the built sources

### TWSE OpenAPI (`TW`)

- Datasets used: `exchangeReport/STOCK_DAY_ALL` (latest end-of-day quotes
  for all listed stocks and ETFs) and `opendata/t187ap45_L` (listed-company
  dividend distributions). Both are listed on
  <https://openapi.twse.com.tw/> with links to the TWSE terms and the OGDL.
- Free limit: no numeric limit is published. The datasets update once a day,
  after the close. The package sends at most 4 requests per second and leaves
  caching to the caller (`revalidate`).
- Attribution required by OGDL: credit the Taiwan Stock Exchange (TWSE)
  as the source and note the dataset name and year, for example:
  "資料來源：臺灣證券交易所（TWSE）OpenAPI《個股日成交資訊 STOCK_DAY_ALL》/《上市公司股利分派情形》，依政府資料開放授權條款第 1 版釋出". Qualo should show this credit where TW data appears.
- Limit: `STOCK_DAY_ALL` returns the latest trading day only. History must be
  stored day by day. Financial statements endpoints return the latest filed
  quarter only.
- Dates are Taiwan ROC dates (year 115 = 2026); the package converts them to
  ISO dates. Dividend per-share cash is the sum of the earnings, legal-reserve
  and capital-reserve cash columns.
- Taiwan OTC (TPEx) has a separate OpenAPI; it was not verified in this round.

### ECB reference rates

- API: <https://data.ecb.europa.eu/help/api/overview>. Series used:
  `EXR/D.<CUR>.EUR.SP00.A` (daily reference rates against the euro).
- Free limit: no numeric limit is published; no key. The package sends at
  most 5 requests per second.
- Reuse policy: free access and free reuse; cite the ECB as the source and do
  not modify the statistics
  (<https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html>).
- The API returns the latest 5 observations per currency; a cross rate uses
  the latest date present in both series.
- Rates are reference rates published around 16:00 CET on working days. They
  are not live market prices.

### Norway Brreg (`NO`)

- Accounts API: `https://data.brreg.no/regnskapsregisteret/regnskap/<orgnr>`
  with docs at <https://www.brreg.no/en/use-of-data-from-the-bronnoysund-register-centre/datasets-and-api/data-from-the-annual-accounts>.
  Entity name from `https://data.brreg.no/enhetsregisteret/api/enheter/<orgnr>`.
- Free limit: 30 requests/30 seconds, 300/10 minutes, 15,000/12 hours per
  client IP. The package sends one request every 1.2 seconds.
- Licence: Norwegian Licence for Open Government Data (NLOD); credit
  Brønnøysund Register Centre.
- Coverage: last three submitted annual accounts, standard-format accounts
  only; certain special-reporting entities (including some banks and
  insurers) are not in the dataset. Consolidated group accounts (`KONSERN`)
  win over parent-only accounts (`SELSKAP`). No filed date is published in
  the accounts API, so `filed_date` is `null` and `accession` is the journal
  number.
