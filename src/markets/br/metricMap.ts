import type { MetricName } from "../../types.js";

/**
 * CVM DFP account codes (`CD_CONTA`) per metric, highest priority first.
 * - DRE 3.01: Receita de Venda de Bens e/ou Serviços
 * - DRE 3.11: Lucro/Prejuízo (Consolidado) do Período
 * - BPA 1: Total do Ativo
 * - BPP 2.03: Patrimônio Líquido (Consolidado)
 */
export const BR_METRIC_ACCOUNTS: Record<MetricName, readonly string[]> = {
  revenue: ["3.01"],
  net_income: ["3.11"],
  assets: ["1"],
  equity: ["2.03"],
};

/** Flow metrics use the DRE period; the rest are balance-sheet instants. */
export const BR_FLOW_METRICS: ReadonlySet<MetricName> = new Set([
  "revenue",
  "net_income",
]);
