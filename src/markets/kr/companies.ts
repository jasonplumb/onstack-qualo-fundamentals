/**
 * Starter Korean tickers mapped to KRX 6-digit stock codes, with the Korean
 * name and the English name. Codes and names were checked against DART
 * company records and KRX listings in December 2026. Any 6-digit KRX stock
 * code that DART lists, or any 8-digit DART `corp_code`, also works with
 * getFundamentals("KR", id).
 *
 * The DART 8-digit corp code is looked up at runtime from the OpenDART
 * `corpCode.xml` list, so stale hard-coded corp codes cannot break a lookup.
 */
export const KR_COMPANIES: Record<
  string,
  { name: string; nameKr: string; exchange: string }
> = {
  "005930": { name: "Samsung Electronics Co., Ltd.", nameKr: "삼성전자(주)", exchange: "KRX KOSPI Market" },
  "000660": { name: "SK hynix Inc.", nameKr: "에스케이하이닉스(주)", exchange: "KRX KOSPI Market" },
  "373220": { name: "LG Energy Solution, Ltd.", nameKr: "(주)엘지에너지솔루션", exchange: "KRX KOSPI Market" },
  "207940": { name: "Samsung Biologics Co., Ltd.", nameKr: "삼성바이오로직스(주)", exchange: "KRX KOSPI Market" },
  "005380": { name: "Hyundai Motor Co.", nameKr: "현대자동차(주)", exchange: "KRX KOSPI Market" },
  "000270": { name: "Kia Corporation", nameKr: "기아(주)", exchange: "KRX KOSPI Market" },
  "068270": { name: "Celltrion, Inc.", nameKr: "(주)셀트리온", exchange: "KRX KOSPI Market" },
  "035420": { name: "NAVER Corporation", nameKr: "네이버(주)", exchange: "KRX KOSPI Market" },
  "035720": { name: "Kakao Corp.", nameKr: "(주)카카오", exchange: "KRX KOSPI Market" },
  "051910": { name: "LG Chem, Ltd.", nameKr: "(주)LG화학", exchange: "KRX KOSPI Market" },
  "006400": { name: "Samsung SDI Co., Ltd.", nameKr: "삼성SDI(주)", exchange: "KRX KOSPI Market" },
  "005490": { name: "POSCO Holdings Inc.", nameKr: "포스코홀딩스(주)", exchange: "KRX KOSPI Market" },
  "105560": { name: "KB Financial Group Inc.", nameKr: "(주)KB금융지주", exchange: "KRX KOSPI Market" },
  "055550": { name: "Shinhan Financial Group Co., Ltd.", nameKr: "(주)신한금융지주회사", exchange: "KRX KOSPI Market" },
  "086790": { name: "Hana Financial Group Inc.", nameKr: "(주)하나금융지주", exchange: "KRX KOSPI Market" },
  "316140": { name: "Woori Financial Group Inc.", nameKr: "(주)우리금융지주", exchange: "KRX KOSPI Market" },
  "015760": { name: "Korea Electric Power Corporation", nameKr: "한국전력공사(주)", exchange: "KRX KOSPI Market" },
  "033780": { name: "KT&G Corporation", nameKr: "(주)케이티앤지", exchange: "KRX KOSPI Market" },
  "032830": { name: "Samsung Life Insurance Co., Ltd.", nameKr: "삼성생명보험(주)", exchange: "KRX KOSPI Market" },
  "017670": { name: "SK Telecom Co., Ltd.", nameKr: "SK텔레콤(주)", exchange: "KRX KOSPI Market" },
  "030200": { name: "KT Corporation", nameKr: "(주)케이티", exchange: "KRX KOSPI Market" },
  "034730": { name: "SK Inc.", nameKr: "SK(주)", exchange: "KRX KOSPI Market" },
  "003670": { name: "POSCO Future M Co., Ltd.", nameKr: "(주)포스코퓨처엠", exchange: "KRX KOSPI Market" },
  "012330": { name: "Hyundai Mobis Co., Ltd.", nameKr: "현대모비스(주)", exchange: "KRX KOSPI Market" },
  "009150": { name: "Samsung Electro-Mechanics Co., Ltd.", nameKr: "삼성전기(주)", exchange: "KRX KOSPI Market" },
  "018260": { name: "Samsung SDS Co., Ltd.", nameKr: "삼성에스디에스(주)", exchange: "KRX KOSPI Market" },
  "247540": { name: "Ecopro BM Co., Ltd.", nameKr: "(주)에코프로비엠", exchange: "KRX KOSDAQ Market" },
  "196170": { name: "Alteogen Inc.", nameKr: "(주)알테오젠", exchange: "KRX KOSDAQ Market" },
  "028300": { name: "HLB Co., Ltd.", nameKr: "에이치엘비(주)", exchange: "KRX KOSDAQ Market" },
};
