/**
 * Starter Japanese tickers mapped to EDINET codes and 5-digit securities
 * codes. EDINET codes were checked against the FSA EDINET code list and
 * public EDINET company pages in December 2026. Any 4-digit TSE ticker
 * (5-digit EDINET `secCode`) or EDINET code (`E#####`) also works with
 * getFundamentals("JP", id) when it is in this starter map.
 *
 * `fiscalYearEnd` (MM-DD) is used to choose the date window searched in the
 * EDINET document list. Most TSE companies end their fiscal year on March 31.
 */
export const JP_COMPANIES: Record<
  string,
  {
    edinetCode: string;
    secCode: string;
    name: string;
    fiscalYearEnd: string;
  }
> = {
  "7203": { edinetCode: "E02144", secCode: "72030", name: "TOYOTA MOTOR CORPORATION", fiscalYearEnd: "03-31" },
  "6758": { edinetCode: "E01777", secCode: "67580", name: "SONY GROUP CORPORATION", fiscalYearEnd: "03-31" },
  "8306": { edinetCode: "E03606", secCode: "83060", name: "MITSUBISHI UFJ FINANCIAL GROUP, INC.", fiscalYearEnd: "03-31" },
  "7974": { edinetCode: "E02367", secCode: "79740", name: "NINTENDO CO., LTD.", fiscalYearEnd: "03-31" },
  "9984": { edinetCode: "E02778", secCode: "99840", name: "SOFTBANK GROUP CORP.", fiscalYearEnd: "03-31" },
  "7267": { edinetCode: "E02166", secCode: "72670", name: "HONDA MOTOR CO., LTD.", fiscalYearEnd: "03-31" },
  "8058": { edinetCode: "E02529", secCode: "80580", name: "MITSUBISHI CORPORATION", fiscalYearEnd: "03-31" },
  "8001": { edinetCode: "E02497", secCode: "80010", name: "ITOCHU CORPORATION", fiscalYearEnd: "03-31" },
  "9432": { edinetCode: "E04430", secCode: "94320", name: "NIPPON TELEGRAPH AND TELEPHONE CORPORATION", fiscalYearEnd: "03-31" },
  "7201": { edinetCode: "E02142", secCode: "72010", name: "NISSAN MOTOR CO., LTD.", fiscalYearEnd: "03-31" },
};
