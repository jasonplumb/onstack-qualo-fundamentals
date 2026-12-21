/**
 * Starter Norwegian tickers mapped to organisation numbers.
 * Add new entries here, or call getFundamentals("NO", "<organisation number>").
 * Data: Brønnøysund Register Centre (Enhetsregisteret and Regnskapsregisteret).
 */
export const NO_COMPANIES: Record<
  string,
  { number: string; name: string }
> = {
  EQNR: { number: "923609016", name: "EQUINOR ASA" },
  TEL: { number: "982463718", name: "TELENOR ASA" },
  NHY: { number: "914778271", name: "NORSK HYDRO ASA" },
  MOWI: { number: "964118191", name: "MOWI ASA" },
  ORK: { number: "910747711", name: "ORKLA ASA" },
  AKRBP: { number: "989795848", name: "AKER BP ASA" },
};
