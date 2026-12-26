import type { MetricName } from "../../types.js";

/**
 * Dotted fields in the Brønnøysund Register Centre annual accounts JSON
 * (Regnskapsregisteret), highest priority first. The register returns
 * structured accounts, not XBRL tags, so each entry is a JSON path.
 *
 * `sumDriftsinntekter` is total operating income. `salgsinntekter` is sales
 * revenue and is used only when total operating income is absent.
 *
 * The standard Brreg accounts JSON has no earnings-per-share or share-count
 * fields, so those metrics stay empty (No data).
 */
export const NO_METRIC_FIELDS: Record<MetricName, readonly string[]> = {
  revenue: [
    "resultatregnskapResultat.driftsresultat.driftsinntekter.sumDriftsinntekter",
    "resultatregnskapResultat.driftsresultat.driftsinntekter.salgsinntekter",
  ],
  net_income: ["resultatregnskapResultat.aarsresultat"],
  assets: ["eiendeler.sumEiendeler"],
  equity: ["egenkapitalGjeld.egenkapital.sumEgenkapital"],
  diluted_eps: [],
  diluted_eps_ttm: [],
  shares_outstanding: [],
  weighted_average_shares: [],
};

/** Flow metrics use the accounting period; the rest are instant figures. */
export const NO_FLOW_METRICS: ReadonlySet<MetricName> = new Set([
  "revenue",
  "net_income",
]);
