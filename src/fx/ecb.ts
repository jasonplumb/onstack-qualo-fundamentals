import { RateLimiter } from "../rateLimit.js";
import {
  UpstreamError,
  cacheInit,
  pickFetch,
  type FundamentalsOptions,
  type FxRate,
} from "../types.js";

const ECB_EXR =
  "https://data-api.ecb.europa.eu/service/data/EXR";
export const ECB_FX_SOURCE =
  "ECB euro foreign exchange reference rates";

/** ECB publishes no numeric API quota. Stay at 5 requests per second. */
const ecbLimiter = new RateLimiter(200);
/** Fetch a few observations so two currencies can share the latest date. */
const OBSERVATIONS = 5;

export interface EcbObservation {
  date: string;
  value: number;
}

/** Parse the CSV output of the ECB Data Portal into dated observations. */
export function parseEcbCsv(csv: string): EcbObservation[] {
  const lines = csv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const header = lines[0].split(",");
  const dateIndex = header.indexOf("TIME_PERIOD");
  const valueIndex = header.indexOf("OBS_VALUE");
  if (dateIndex < 0 || valueIndex < 0) return [];
  const out: EcbObservation[] = [];
  for (const line of lines.slice(1)) {
    const cols = line.split(",");
    const date = cols[dateIndex]?.trim();
    const value = Number(cols[valueIndex]);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(value)) {
      continue;
    }
    out.push({ date, value });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

function isCurrency(value: string): boolean {
  return /^[A-Z]{3}$/.test(value);
}

async function fetchEcbSeries(
  currency: string,
  options: FundamentalsOptions | undefined,
): Promise<EcbObservation[]> {
  const fetcher = pickFetch(options);
  const url =
    `${ECB_EXR}/D.${currency}.EUR.SP00.A` +
    `?lastNObservations=${OBSERVATIONS}&format=csvdata`;
  const init: RequestInit & Record<string, unknown> = {
    headers: { Accept: "text/csv" },
    ...cacheInit(options),
  };
  const response = await ecbLimiter.run(() => fetcher(url, init));
  if (!response.ok) {
    throw new UpstreamError(
      `ECB request failed with ${response.status} for ${currency}`,
      response.status,
    );
  }
  const observations = parseEcbCsv(await response.text());
  if (observations.length === 0) {
    throw new UpstreamError(
      `ECB returned no observations for ${currency}`,
    );
  }
  return observations;
}

/**
 * Daily ECB reference rate: 1 unit of `base` = `rate` units of `quote`.
 *
 * The ECB publishes rates against the euro. A cross rate such as GBP/USD is
 * derived from the two euro series on their latest common date.
 */
export async function getFxRate(
  base: string,
  quote: string,
  options?: FundamentalsOptions,
): Promise<FxRate> {
  const from = base.trim().toUpperCase();
  const to = quote.trim().toUpperCase();
  if (!isCurrency(from) || !isCurrency(to)) {
    throw new Error("Base and quote must be ISO 4217 currency codes, for example EUR and USD.");
  }
  if (from === to) {
    throw new Error("Base and quote currency must differ.");
  }

  const [fromSeries, toSeries] = await Promise.all([
    from === "EUR"
      ? Promise.resolve<EcbObservation[]>([])
      : fetchEcbSeries(from, options),
    to === "EUR"
      ? Promise.resolve<EcbObservation[]>([])
      : fetchEcbSeries(to, options),
  ]);

  const fromByDate = new Map(fromSeries.map((row) => [row.date, row.value]));
  const toByDate = new Map(toSeries.map((row) => [row.date, row.value]));

  let date: string | null = null;
  if (from === "EUR") {
    date = toSeries.at(-1)?.date ?? null;
  } else if (to === "EUR") {
    date = fromSeries.at(-1)?.date ?? null;
  } else {
    for (let i = toSeries.length - 1; i >= 0; i -= 1) {
      if (fromByDate.has(toSeries[i].date)) {
        date = toSeries[i].date;
        break;
      }
    }
  }
  if (!date) {
    throw new UpstreamError(
      `ECB has no common reference-rate date for ${from}/${to}`,
    );
  }

  const fromValue = from === "EUR" ? 1 : fromByDate.get(date);
  const toValue = to === "EUR" ? 1 : toByDate.get(date);
  if (!fromValue || !toValue) {
    throw new UpstreamError(
      `ECB reference rate is missing for ${from}/${to} on ${date}`,
    );
  }

  return {
    base: from,
    quote: to,
    date,
    rate: toValue / fromValue,
    source: ECB_FX_SOURCE,
  };
}
