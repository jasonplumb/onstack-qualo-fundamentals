import { RateLimiter } from "../../rateLimit.js";
import {
  METRICS,
  MissingEnvError,
  UnknownCompanyError,
  UpstreamError,
  cacheInit,
  pickFetch,
  type Fundamental,
  type FundamentalsOptions,
  type MetricName,
} from "../../types.js";
import { UK_COMPANIES } from "./companies.js";
import {
  parseIxbrl,
  isAnnualContext,
  type IxbrlContext,
  type IxbrlFact,
  type ParsedIxbrl,
} from "./ixbrl.js";
import { UK_FLOW_METRICS, UK_METRIC_TAGS } from "./metricMap.js";

const CH_API = "https://api.company-information.service.gov.uk";
const CH_DOC_API = "https://document-api.company-information.service.gov.uk";
const SOURCE = "Companies House iXBRL accounts";
const chLimiter = new RateLimiter(200);
const MAX_FILINGS = 3;
const MAX_YEARS = 10;

/** Company numbers that are ARD changes, not accounts. */
const NON_ACCOUNTS_TYPES = new Set(["AA01", "AA02", "AA03"]);

interface FilingItem {
  transaction_id?: string;
  date?: string;
  type?: string;
  category?: string;
  links?: { document_metadata?: string };
}

interface DocumentMetadata {
  id?: string;
  resources?: Record<string, unknown>;
}

function requireApiKey(): string {
  const key = process.env.COMPANIES_HOUSE_API_KEY?.trim();
  if (!key) {
    throw new MissingEnvError(
      "COMPANIES_HOUSE_API_KEY",
      "Get a free key from https://developer.company-information.service.gov.uk/ and add it to the environment.",
    );
  }
  return key;
}

function authHeader(key: string): string {
  return `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
}

export function resolveUkCompany(id: string): {
  number: string;
  ticker: string | null;
  fallbackName: string | null;
} {
  const raw = id.trim();
  if (/^[A-Z]{0,2}\d{6,8}$/i.test(raw)) {
    return { number: raw.toUpperCase(), ticker: null, fallbackName: null };
  }
  const hit = UK_COMPANIES[raw.toUpperCase()];
  if (!hit) throw new UnknownCompanyError("UK", id);
  return { number: hit.number, ticker: raw.toUpperCase(), fallbackName: hit.name };
}

async function chJson<T>(
  url: string,
  apiKey: string,
  options: FundamentalsOptions | undefined,
): Promise<T> {
  const fetcher = pickFetch(options);
  const init: RequestInit & Record<string, unknown> = {
    headers: {
      Authorization: authHeader(apiKey),
      Accept: "application/json",
    },
    ...cacheInit(options),
  };
  const response = await chLimiter.run(() => fetcher(url, init));
  if (!response.ok) {
    throw new UpstreamError(
      `Companies House request failed with ${response.status} for ${url}`,
      response.status,
    );
  }
  return (await response.json()) as T;
}

async function fetchDocumentText(
  metadataUrl: string,
  apiKey: string,
  options: FundamentalsOptions | undefined,
): Promise<string | null> {
  const fetcher = pickFetch(options);
  const metadata = await chJson<DocumentMetadata>(
    metadataUrl,
    apiKey,
    options,
  );
  const resources = metadata.resources ?? {};
  const hasXhtml = Object.keys(resources).some((key) =>
    key.includes("xhtml"),
  );
  if (!hasXhtml || !metadata.id) return null;
  const url = `${CH_DOC_API}/document/${metadata.id}/content`;
  const init: RequestInit & Record<string, unknown> = {
    headers: {
      Authorization: authHeader(apiKey),
      Accept: "application/xhtml+xml",
    },
    redirect: "follow",
    ...cacheInit(options),
  };
  const response = await chLimiter.run(() => fetcher(url, init));
  if (!response.ok) {
    throw new UpstreamError(
      `Companies House document fetch failed with ${response.status} for ${metadata.id}`,
      response.status,
    );
  }
  return response.text();
}

export interface UkFact extends IxbrlFact {
  parsedContext: IxbrlContext | null;
  unit: string | null;
}

export interface UkParsed {
  contexts: ParsedIxbrl["contexts"];
  units: ParsedIxbrl["units"];
  facts: UkFact[];
}

export interface UkDocument {
  filedDate: string | null;
  accession: string | null;
  parsed: UkParsed;
}

/**
 * Turn parsed iXBRL filings into annual rows for the four metrics.
 * Pure function so tests can cover tag maps and period selection offline.
 */
export function extractUkFundamentals(
  documents: UkDocument[],
  meta: {
    companyNumber: string;
    tickerOrNumber: string;
    name: string;
  },
): Fundamental[] {
  const rows: Fundamental[] = [];

  for (const metric of METRICS) {
    const tags = UK_METRIC_TAGS[metric];
    const byPeriod = new Map<
      string,
      {
        tagIndex: number;
        value: number;
        currency: string;
        periodStart: string | null;
        periodEnd: string;
        filedDate: string | null;
        accession: string | null;
      }
    >();

    for (const doc of documents) {
      for (const fact of doc.parsed.facts) {
        const tagIndex = tags.indexOf(fact.localName);
        if (tagIndex < 0) continue;
        const context = fact.parsedContext;
        if (!context || context.dimensional) continue;
        let periodStart: string | null;
        let periodEnd: string | null;
        if (UK_FLOW_METRICS.has(metric)) {
          if (!isAnnualContext(context)) continue;
          periodStart = context.start;
          periodEnd = context.end;
        } else {
          periodStart = null;
          periodEnd = context.instant ?? context.end;
        }
        if (!periodEnd) continue;
        const currency = fact.unit ?? "GBP";
        if (!/^[A-Z]{3}$/.test(currency)) continue;
        const key = `${periodStart ?? ""}|${periodEnd}`;
        const next = {
          tagIndex,
          value: fact.value,
          currency,
          periodStart,
          periodEnd,
          filedDate: doc.filedDate,
          accession: doc.accession,
        };
        const current = byPeriod.get(key);
        if (!current) {
          byPeriod.set(key, next);
          continue;
        }
        const nextFiled = next.filedDate ?? "";
        const currentFiled = current.filedDate ?? "";
        if (nextFiled > currentFiled) {
          byPeriod.set(key, next);
        } else if (
          nextFiled === currentFiled &&
          tagIndex < current.tagIndex
        ) {
          byPeriod.set(key, next);
        }
      }
    }

    const picked = [...byPeriod.values()].sort((a, b) =>
      a.periodEnd.localeCompare(b.periodEnd),
    );
    for (const row of picked.slice(-MAX_YEARS)) {
      rows.push({
        company_id: meta.companyNumber,
        market: "UK",
        name: meta.name,
        ticker_or_number: meta.tickerOrNumber,
        metric,
        period_start: row.periodStart,
        period_end: row.periodEnd,
        fiscal_year: Number.parseInt(row.periodEnd.slice(0, 4), 10),
        value: row.value,
        unit: row.currency,
        currency: row.currency,
        source: SOURCE,
        filed_date: row.filedDate,
        accession: row.accession,
      });
    }
  }

  return rows;
}

export async function fetchUkFundamentals(
  id: string,
  options?: FundamentalsOptions,
): Promise<Fundamental[]> {
  const apiKey = requireApiKey();
  const { number, ticker, fallbackName } = resolveUkCompany(id);

  const profile = await chJson<{ company_name?: string }>(
    `${CH_API}/company/${encodeURIComponent(number)}`,
    apiKey,
    options,
  );
  const name = profile.company_name?.trim() || fallbackName || number;

  const history = await chJson<{ items?: FilingItem[] }>(
    `${CH_API}/company/${encodeURIComponent(
      number,
    )}/filing-history?category=accounts&items_per_page=25`,
    apiKey,
    options,
  );

  const filings = (history.items ?? [])
    .filter(
      (item) =>
        item.links?.document_metadata &&
        !NON_ACCOUNTS_TYPES.has((item.type ?? "").toUpperCase()),
    )
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    .slice(0, MAX_FILINGS);

  const documents: UkDocument[] = [];
  for (const filing of filings) {
    try {
      const html = await fetchDocumentText(
        filing.links!.document_metadata as string,
        apiKey,
        options,
      );
      if (!html) continue;
      const parsed = parseIxbrl(html);
      const facts: UkFact[] = parsed.facts.map((fact) => ({
        ...fact,
        parsedContext: parsed.contexts.get(fact.contextRef) ?? null,
        unit: fact.unitRef ? (parsed.units.get(fact.unitRef) ?? null) : null,
      }));
      documents.push({
        filedDate: filing.date ?? null,
        accession: filing.transaction_id ?? null,
        parsed: {
          contexts: parsed.contexts,
          units: parsed.units,
          facts,
        },
      });
    } catch {
      // One unreadable filing must not hide the others.
      continue;
    }
  }

  return extractUkFundamentals(documents, {
    companyNumber: number,
    tickerOrNumber: ticker ?? number,
    name,
  });
}
