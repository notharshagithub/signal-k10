// ═══════════════════════════════════════════════════════════════════════════════
// Splits filing text into request-sized parts and merges the results, so large
// filings fit within the LLM provider's tokens-per-minute limit.
// ═══════════════════════════════════════════════════════════════════════════════

/** Characters of filing text per request (about 3,000 tokens). */
export const CHUNK_CHARS = 9_000;

/** Optional cap on parts per step. Unset or 0 means every part is analyzed. */
export const MAX_CHUNKS = parseInt(process.env.LLM_MAX_CHUNKS || "0", 10) || Infinity;

export function splitText(text: string, size = CHUNK_CHARS): string[] {
  const chunks: string[] = [];
  let rest = text.trim();

  while (rest.length > size) {
    // Prefer to cut at a paragraph or line break
    let cut = rest.lastIndexOf("\n\n", size);
    if (cut < size / 2) cut = rest.lastIndexOf("\n", size);
    if (cut < size / 2) cut = size;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }

  if (rest) chunks.push(rest);
  return chunks;
}

const FINANCIAL_TERMS =
  /revenue|net sales|net income|gross (profit|margin)|operating (income|margin|activities)|ebitda|cash flows?|capital expenditures|total debt|per share|guidance|outlook|\$\s?\d/gi;

/** Order parts by how many financial terms they hold, best first. */
export function mostFinancial(chunks: string[], limit = MAX_CHUNKS): string[] {
  return chunks
    .map((chunk) => ({ chunk, score: chunk.match(FINANCIAL_TERMS)?.length ?? 0 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((c) => c.chunk);
}

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Merge metric extractions: the first part that found a figure wins. */
export function mergeMetrics(parts: Json[]): Json {
  const merged: Json = {};
  for (const part of parts) {
    for (const [key, value] of Object.entries(part)) {
      const current = merged[key];
      if ((key === "guidance" || key === "prior_period") && isObject(value)) {
        merged[key] = mergeMetrics([isObject(current) ? current : {}, value]);
      } else if (current == null || (isObject(current) && current.value == null)) {
        merged[key] = value;
      }
    }
  }
  return merged;
}

/** Merge tone analyses: average the scores and pool the phrases. */
export function mergeTone(parts: Json[]): Json {
  if (parts.length < 2) return parts[0] ?? {};

  const average = (key: string) => {
    const values = parts.map((p) => p[key]).filter((v): v is number => typeof v === "number");
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  };
  const pool = (key: string) =>
    parts.flatMap((p) => (Array.isArray(p[key]) ? (p[key] as unknown[]) : [])).slice(0, 12);
  const tones = new Set(parts.map((p) => p.overall_tone).filter(Boolean));

  return {
    sentiment_score: average("sentiment_score"),
    confidence_score: average("confidence_score"),
    hedging_score: average("hedging_score"),
    overall_tone: tones.size === 1 ? [...tones][0] : "mixed",
    key_phrases: pool("key_phrases"),
    notable_passages: pool("notable_passages"),
    summary: parts.map((p) => p.summary).filter(Boolean).join(" "),
  };
}

/**
 * Write every figure out in full ("$1,116,000", "9.1%"). Given bare numbers,
 * the model misreads their scale (millions reported as billions).
 */
export function readableMetrics(metrics: unknown): unknown {
  if (!isObject(metrics)) return metrics;

  if ("value" in metrics) {
    const { value, unit } = metrics;
    if (typeof value !== "number") return undefined;
    const amount = Math.abs(value).toLocaleString("en-US", { maximumFractionDigits: 2 });
    if (unit === "pct") return `${+(value * 100).toFixed(2)}%`;
    if (unit === "shares") return `${amount} shares`;
    return `${value < 0 ? "-" : ""}$${amount}`;
  }

  const entries = Object.entries(metrics)
    .map(([key, value]) => [key, readableMetrics(value)])
    .filter(([, value]) => value != null);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/** Margins and year-over-year changes, calculated here so the model need not. */
export function comparisons(metrics: unknown): string[] {
  if (!isObject(metrics)) return [];
  const read = (source: unknown, key: string) => {
    const field = isObject(source) ? source[key] : null;
    return isObject(field) && typeof field.value === "number" ? field.value : null;
  };
  const prior = metrics.prior_period;
  const revenue = read(metrics, "revenue");
  const priorRevenue = read(prior, "revenue");
  const percent = (v: number) => `${(v * 100).toFixed(1)}%`;
  const lines: string[] = [];

  for (const [key, name] of [["gross_profit", "Gross margin"], ["operating_income", "Operating margin"], ["net_income", "Net margin"]]) {
    const now = read(metrics, key);
    const before = read(prior, key);
    if (now === null || !revenue) continue;
    const was = before !== null && priorRevenue ? ` (prior year ${percent(before / priorRevenue)})` : "";
    lines.push(`${name}: ${percent(now / revenue)}${was}`);
  }

  for (const [key, name] of [["revenue", "Revenue"], ["gross_profit", "Gross profit"], ["operating_income", "Operating income"], ["net_income", "Net income"]]) {
    const now = read(metrics, key);
    const before = read(prior, key);
    if (now === null || !before) continue;
    const change = (now - before) / Math.abs(before);
    lines.push(`${name} ${change < 0 ? "down" : "up"} ${percent(Math.abs(change))} from prior year`);
  }
  return lines;
}

/** Fill in margins the filing does not state but whose inputs it does. */
export function fillMargins(metrics: Record<string, unknown>): void {
  const value = (key: string) => {
    const field = metrics[key];
    return isObject(field) && typeof field.value === "number" ? field.value : null;
  };
  const revenue = value("revenue");
  if (!revenue) return;

  for (const [margin, profit] of [["gross_margin", "gross_profit"], ["operating_margin", "operating_income"], ["net_margin", "net_income"], ["ebitda_margin", "ebitda"]]) {
    const amount = value(profit);
    if (value(margin) === null && amount !== null) {
      metrics[margin] = { value: amount / revenue, unit: "pct", raw_text: "Computed from extracted data" };
    }
  }
}
