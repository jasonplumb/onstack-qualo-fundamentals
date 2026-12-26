/**
 * Minimal dependency-free iXBRL reader.
 *
 * It extracts numeric facts (`ix:nonFraction`), their contexts (period and
 * dimensions) and units. It is intentionally forgiving: filings come from many
 * software vendors with different prefixes, quoting and whitespace.
 */

export interface IxbrlDimension {
  /** Dimension (axis) QName as written in the filing. */
  axis: string;
  /** Member QName, or null for a typed member. */
  member: string | null;
}

/**
 * Which basis a context describes.
 *
 * `consolidated` is the group figure (the FRC `Consolidated` member on the
 * group/company dimension). `company` is the parent-only figure (no
 * dimensions, which is the FRC default, or an explicit Company member).
 * `other` is a segment, class of share, maturity or any other breakdown.
 */
export type GroupBasis = "consolidated" | "company" | "other";

export interface IxbrlContext {
  id: string;
  start: string | null;
  end: string | null;
  instant: string | null;
  dimensional: boolean;
  dimensions: IxbrlDimension[];
  groupBasis: GroupBasis;
}

export interface IxbrlFact {
  prefix: string;
  localName: string;
  contextRef: string;
  unitRef: string | null;
  value: number;
  scale: number;
  sign: string | null;
}

export interface ParsedIxbrl {
  contexts: Map<string, IxbrlContext>;
  units: Map<string, string>;
  facts: IxbrlFact[];
}

function decodeEntities(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCharCode(Number.parseInt(code, 16)),
    );
}

function parseAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? "";
  }
  return attrs;
}

const ISO_DATE = /^(\d{4}-\d{2}-\d{2})/;

function normalizeDate(value: string | undefined): string | null {
  if (!value) return null;
  const match = ISO_DATE.exec(value.trim());
  return match ? match[1] : null;
}

function localName(qname: string): string {
  const trimmed = qname.trim();
  const index = trimmed.lastIndexOf(":");
  return index >= 0 ? trimmed.slice(index + 1) : trimmed;
}

function parseDimensions(body: string): IxbrlDimension[] {
  const dimensions: IxbrlDimension[] = [];
  const explicit =
    /<(?:[A-Za-z0-9]+:)?explicitMember\b([^>]*)>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?explicitMember>/gi;
  let match: RegExpExecArray | null;
  while ((match = explicit.exec(body))) {
    const attrs = parseAttributes(match[1]);
    const axis = attrs.dimension;
    if (!axis) continue;
    const member = decodeEntities(match[2]).trim() || null;
    dimensions.push({ axis, member });
  }
  const typed =
    /<(?:[A-Za-z0-9]+:)?typedMember\b([^>]*)>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?typedMember>/gi;
  while ((match = typed.exec(body))) {
    const attrs = parseAttributes(match[1]);
    if (attrs.dimension) {
      dimensions.push({ axis: attrs.dimension, member: null });
    }
  }
  return dimensions;
}

function classifyGroupBasis(dimensions: IxbrlDimension[]): GroupBasis {
  if (dimensions.length === 0) return "company";
  const allGroupAxis = dimensions.every((dim) =>
    /group|consolidat/i.test(localName(dim.axis)),
  );
  if (!allGroupAxis) return "other";
  if (
    dimensions.some(
      (dim) => dim.member !== null && /consolidat/i.test(localName(dim.member)),
    )
  ) {
    return "consolidated";
  }
  if (
    dimensions.every(
      (dim) => dim.member !== null && /company/i.test(localName(dim.member)),
    )
  ) {
    return "company";
  }
  return "other";
}

function parseContexts(html: string): Map<string, IxbrlContext> {
  const contexts = new Map<string, IxbrlContext>();
  const re =
    /<(?:[A-Za-z0-9]+:)?context\b([^>]*)>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?context>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const attrs = parseAttributes(match[1]);
    const id = attrs.id || attrs["xml:id"];
    if (!id) continue;
    const body = match[2];
    const instant = normalizeDate(
      /<(?:[A-Za-z0-9]+:)?instant\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?instant>/i.exec(
        body,
      )?.[1],
    );
    const start = normalizeDate(
      /<(?:[A-Za-z0-9]+:)?startDate\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?startDate>/i.exec(
        body,
      )?.[1],
    );
    const end = normalizeDate(
      /<(?:[A-Za-z0-9]+:)?endDate\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?endDate>/i.exec(
        body,
      )?.[1],
    );
    const dimensions = parseDimensions(body);
    contexts.set(id, {
      id,
      start,
      end,
      instant,
      dimensional: dimensions.length > 0,
      dimensions,
      groupBasis: classifyGroupBasis(dimensions),
    });
  }
  return contexts;
}

function parseUnits(html: string): Map<string, string> {
  const units = new Map<string, string>();
  const re =
    /<(?:[A-Za-z0-9]+:)?unit\b([^>]*)>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?unit>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const attrs = parseAttributes(match[1]);
    const id = attrs.id || attrs["xml:id"];
    if (!id) continue;
    const measures = [
      ...match[2].matchAll(
        /<(?:[A-Za-z0-9]+:)?measure\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?measure>/gi,
      ),
    ].map((item) => decodeEntities(item[1]).trim().toUpperCase());
    if (measures.length === 0) continue;
    const currencyMeasure =
      measures.find((item) => /^ISO4217:[A-Z]{3}$/.test(item)) ??
      measures.find((item) => /^[A-Z]{3}$/.test(item));
    const hasShares = measures.some((item) => /(?:^|:)SHARES?$/.test(item));
    if (hasShares && currencyMeasure) {
      const code = currencyMeasure.replace(/^ISO4217:/i, "");
      units.set(id, `${code}/shares`);
    } else if (hasShares) {
      units.set(id, "shares");
    } else {
      units.set(id, (currencyMeasure ?? measures[0]).replace(/^ISO4217:/i, ""));
    }
  }
  return units;
}

function parseNumber(
  raw: string,
  scale: number,
  sign: string | null,
): number | null {
  const cleaned = decodeEntities(raw)
    .replace(/\(/g, "-")
    .replace(/\)/g, "")
    .replace(/[^0-9.,\-]/g, "")
    .trim();
  if (!cleaned) return null;
  const compact = cleaned.replace(/,/g, "");
  const base = Number.parseFloat(compact);
  if (!Number.isFinite(base)) return null;
  const factor = Number.isFinite(scale) ? 10 ** scale : 1;
  const magnitude = Math.abs(base) * factor;
  const negative = base < 0 || sign === "-";
  return negative ? -magnitude : magnitude;
}

export function parseIxbrl(html: string): ParsedIxbrl {
  const withoutExcluded = html.replace(
    /<ix:exclude\b[^>]*>[\s\S]*?<\/ix:exclude>/gi,
    "",
  );
  const contexts = parseContexts(withoutExcluded);
  const units = parseUnits(withoutExcluded);
  const facts: IxbrlFact[] = [];

  const re =
    /<(?:[A-Za-z0-9]+:)?nonFraction\b([^>]*)>([\s\S]*?)<\/(?:[A-Za-z0-9]+:)?nonFraction>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(withoutExcluded))) {
    const attrs = parseAttributes(match[1]);
    const rawName = attrs.name;
    const contextRef = attrs.contextref;
    if (!rawName || !contextRef) continue;
    const [maybePrefix, maybeLocal] = rawName.includes(":")
      ? rawName.split(":", 2)
      : ["", rawName];
    const prefix = rawName.includes(":") ? maybePrefix : "";
    const localName = rawName.includes(":") ? maybeLocal : maybePrefix;
    const scale = attrs.scale ? Number.parseInt(attrs.scale, 10) : 0;
    const value = parseNumber(match[2], Number.isFinite(scale) ? scale : 0, attrs.sign ?? null);
    if (value === null) continue;
    facts.push({
      prefix,
      localName,
      contextRef,
      unitRef: attrs.unitref ?? null,
      value,
      scale: Number.isFinite(scale) ? scale : 0,
      sign: attrs.sign ?? null,
    });
  }

  return { contexts, units, facts };
}

/** True when a context describes one full financial year (about 52 weeks). */
export function isAnnualContext(context: IxbrlContext): boolean {
  if (!context.start || !context.end) return false;
  const start = Date.parse(`${context.start}T00:00:00Z`);
  const end = Date.parse(`${context.end}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
  const days = Math.round((end - start) / 86_400_000);
  return days >= 330 && days <= 400;
}
