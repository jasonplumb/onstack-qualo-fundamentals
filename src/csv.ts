/**
 * Small delimiter parser that handles quoted fields, escaped quotes and
 * newlines inside quotes. Works for CVM CSVs (semicolon) and EDINET
 * XBRL-to-CSV files (tab).
 */
export function parseDelimited(text: string, delimiter: string): string[][] {
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Turn parsed rows into objects keyed by the trimmed header row. */
export function rowsToObjects(
  rows: string[][],
): Record<string, string>[] {
  if (rows.length === 0) return [];
  const header = rows[0].map((name) => name.trim());
  const out: Record<string, string>[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const values = rows[i];
    if (values.every((value) => value.trim() === "")) continue;
    const record: Record<string, string> = {};
    header.forEach((name, index) => {
      record[name] = (values[index] ?? "").trim();
    });
    out.push(record);
  }
  return out;
}
