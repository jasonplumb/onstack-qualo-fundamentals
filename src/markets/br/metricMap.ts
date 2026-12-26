import type { MetricName } from "../../types.js";

/**
 * CVM DFP account codes (`CD_CONTA`) per metric, highest priority first.
 * - DRE 3.01: Receita de Venda de Bens e/ou Serviços
 * - DRE 3.11: Lucro/Prejuízo (Consolidado) do Período
 * - BPA 1: Total do Ativo
 * - BPP 2.03: Patrimônio Líquido (Consolidado)
 *
 * DFP reports basic and diluted EPS only per share class (3.99.01.x and
 * 3.99.02.x); the aggregate rows are often filed as zero. The adapter does
 * not pick one share class, so `diluted_eps` stays empty (No data).
 * `shares_outstanding` comes from the `composicao_capital` CSV in the same
 * archive and is handled in the fetcher.
 */
export const BR_METRIC_ACCOUNTS: Record<MetricName, readonly string[]> = {
  revenue: ["3.01"],
  net_income: ["3.11"],
  assets: ["1"],
  equity: ["2.03"],
  diluted_eps: [],
  diluted_eps_ttm: [],
  shares_outstanding: [],
  weighted_average_shares: [],
};

/** Flow metrics use the DRE period; the rest are balance-sheet instants. */
export const BR_FLOW_METRICS: ReadonlySet<MetricName> = new Set([
  "revenue",
  "net_income",
]);
