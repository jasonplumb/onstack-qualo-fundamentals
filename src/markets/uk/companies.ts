/**
 * Starter UK tickers mapped to Companies House company numbers.
 * Add new entries here, or call getFundamentals("UK", "<company number>").
 */
export const UK_COMPANIES: Record<
  string,
  { number: string; name: string }
> = {
  TSCO: { number: "00445790", name: "Tesco PLC" },
  DGE: { number: "00023307", name: "Diageo PLC" },
  ULVR: { number: "00041424", name: "Unilever PLC" },
  HSBA: { number: "00617987", name: "HSBC Holdings plc" },
  LLOY: { number: "SC095000", name: "Lloyds Banking Group plc" },
  BA: { number: "01470151", name: "BAE Systems plc" },
  AZN: { number: "02723534", name: "AstraZeneca PLC" },
  GSK: { number: "03888792", name: "GSK plc" },
};
