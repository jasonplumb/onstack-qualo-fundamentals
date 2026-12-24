/**
 * Starter Brazilian tickers mapped to CNPJ (14 digits, punctuation removed).
 * CNPJs were checked on B3 listed-company pages and public CNPJ lists in
 * December 2026. Any 14-digit CNPJ also works with getFundamentals("BR", id).
 * Preferred shares map to the same CNPJ as the common shares.
 */
export const BR_COMPANIES: Record<
  string,
  { cnpj: string; name: string; exchange: string }
> = {
  PETR4: { cnpj: "33000167000101", name: "PETROLEO BRASILEIRO S.A. PETROBRAS", exchange: "B3" },
  PETR3: { cnpj: "33000167000101", name: "PETROLEO BRASILEIRO S.A. PETROBRAS", exchange: "B3" },
  VALE3: { cnpj: "33592510000154", name: "VALE S.A.", exchange: "B3" },
  ITUB4: { cnpj: "60872504000123", name: "ITAU UNIBANCO HOLDING S.A.", exchange: "B3" },
  ITUB3: { cnpj: "60872504000123", name: "ITAU UNIBANCO HOLDING S.A.", exchange: "B3" },
  BBDC4: { cnpj: "60746948000112", name: "BANCO BRADESCO S.A.", exchange: "B3" },
  BBDC3: { cnpj: "60746948000112", name: "BANCO BRADESCO S.A.", exchange: "B3" },
  BBAS3: { cnpj: "00000000000191", name: "BANCO DO BRASIL S.A.", exchange: "B3" },
  ABEV3: { cnpj: "07526557000100", name: "AMBEV S.A.", exchange: "B3" },
  WEGE3: { cnpj: "84429695000111", name: "WEG S.A.", exchange: "B3" },
  MGLU3: { cnpj: "47960950000121", name: "MAGAZINE LUIZA S.A.", exchange: "B3" },
  B3SA3: { cnpj: "09346601000125", name: "B3 S.A. - BRASIL, BOLSA, BALCAO", exchange: "B3" },
  BBSE3: { cnpj: "17344597000194", name: "BB SEGURIDADE PARTICIPACOES S.A.", exchange: "B3" },
  BPAC11: { cnpj: "30306294000145", name: "BANCO BTG PACTUAL S.A.", exchange: "B3" },
  SANB11: { cnpj: "90400888000142", name: "BANCO SANTANDER (BRASIL) S.A.", exchange: "B3" },
};

/** Strip punctuation from a CNPJ and return the 14 digits, or null. */
export function normalizeCnpj(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  return digits.length === 14 ? digits : null;
}
