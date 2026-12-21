/**
 * Pure text helpers for turning a brand product page into SkinLens data.
 * Kept dependency-free so the ingestion CLI and offline tests can share them.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  times: "×",
  bull: "•",
  reg: "®",
  trade: "™",
  deg: "°",
  plusmn: "±",
  eacute: "é",
  egrave: "è",
  agrave: "à",
  ccedil: "ç",
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => safeCodePoint(Number(dec)))
    .replace(/&([a-z][a-z0-9]+);/gi, (match, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? match);
}

function safeCodePoint(code: number): string {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return "";
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}

/** Decode entities (twice, for double-escaped Shopify strings) and collapse whitespace. */
export function cleanText(input: string): string {
  let text = input;
  for (let i = 0; i < 2; i++) text = decodeHtmlEntities(text);
  return text.replace(/\s+/g, " ").trim();
}

/** Convert HTML to block-separated plain-text lines. */
export function htmlToLines(html: string): string[] {
  const withoutNoise = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const withBreaks = withoutNoise
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "\n")
    .replace(/<\/\s*(?:p|div|li|ul|ol|h[1-6]|tr|td|th|section|article|details|summary|dt|dd)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  return decodeHtmlEntities(withBreaks)
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Convert HTML to a single line of plain text. */
export function htmlToPlainText(html: string): string {
  return htmlToLines(html).join(" ");
}

/** Lowercase kebab-case slug, cut at a word boundary instead of mid-word. */
export function slugify(input: string, maxLength = 72): string {
  const full = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (full.length <= maxLength) return full;
  const cut = full.slice(0, maxLength + 1);
  const lastHyphen = cut.lastIndexOf("-");
  return (lastHyphen > 8 ? cut.slice(0, lastHyphen) : full.slice(0, maxLength)).replace(/-+$/g, "");
}

/** Cut plain text at a word boundary with an ellipsis when needed. */
export function truncateAtWord(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  const cut = clean.slice(0, maxLength + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : clean.slice(0, maxLength)).replace(/[\s,;:.-]+$/g, "")}…`;
}

/* ------------------------------------------------------------------ */
/* INCI extraction & parsing                                           */
/* ------------------------------------------------------------------ */

const INGREDIENT_TOKEN_RE =
  /\b(aqua|water|dimethicone|glycerin|niacinamide|octocrylene|avobenzone|titanium dioxide|zinc oxide|cyclopentasiloxane|isododecane|ethylhexyl|parfum|fragrance|butylene glycol|propylene glycol|phenoxyethanol|cetearyl|caprylic|squalane|tocopherol|panthenol|allantoin|betaine|carbomer|xanthan gum)\b/i;

const HEADING_RE =
  /(?:full\s+|all\s+|other\s+|key\s+)?(?:ingredients?(?:\s+list)?|inci(?:\s+list)?|composition)\s*[:\-–—]?\s*/gi;

const STOP_HEADING_RE =
  /\b(?:how\s+to\s+(?:use|apply)|directions?\s+for\s+use|usage|key\s+benefits?|benefits?|why\s+(?:you|it|we)|caution|warning|for\s+external\s+use|manufactured?\s+(?:by|for)|marketed?\s+by|mrp|shelf\s+life|country\s+of\s+origin|customer\s+reviews?|faqs?|shipping|returns?|does\s+it|additional\s+information|product\s+description|description)\b/i;

export function looksLikeInci(text: string): boolean {
  const clean = text.trim();
  if (clean.length < 25 || clean.length > 4000) return false;
  const commas = (clean.match(/,/g) ?? []).length;
  if (commas < 4) return false;
  return INGREDIENT_TOKEN_RE.test(clean);
}

function stripLeadingLabel(text: string): string {
  return text
    .replace(
      /^(?:full\s+|all\s+|other\s+|key\s+)?(?:ingredients?(?:\s+list)?|inci(?:\s+list)?|composition)\s*[:\-–—]?\s*/i,
      "",
    )
    .replace(/^[\s:•·*\-–—]+/, "")
    .trim();
}

function windowAfterHeading(tail: string, maxLength = 3200): string {
  // Give the list a little room before allowing a stop heading to end it.
  const searchFrom = Math.min(20, tail.length);
  const rest = tail.slice(searchFrom);
  const stopMatch = STOP_HEADING_RE.exec(rest);
  let window = stopMatch ? tail.slice(0, searchFrom + stopMatch.index) : tail.slice(0, maxLength);
  if (!stopMatch && tail.length > maxLength) {
    const lastBreak = Math.max(window.lastIndexOf(","), window.lastIndexOf("\n"));
    if (lastBreak > maxLength * 0.5) window = window.slice(0, lastBreak);
  }
  return window;
}

function normaliseCandidate(window: string): string {
  const lines = window
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (lines.length === 0) return "";
  const commaCount = (window.match(/,/g) ?? []).length;
  // Bullet/line-by-line lists usually have no commas; join them with commas.
  const joined = lines.length > 1 && commaCount < 3 ? lines.join(", ") : lines.join(" ");
  return stripLeadingLabel(joined.replace(/\s+/g, " ").trim());
}

function scoreInciCandidate(candidate: string): number {
  const commas = (candidate.match(/,/g) ?? []).length;
  const waterBonus = /\b(aqua|water)\b/i.test(candidate) ? 12 : 0;
  return commas * 2 + waterBonus + Math.min(candidate.length / 150, 8);
}

/**
 * Best-effort extraction of the declared INCI list from a product page (HTML or
 * Shopify body_html). Returns null when no plausible list is found, so callers can
 * hold the product back for manual review instead of publishing an empty formula.
 */
export function extractInciFromHtml(html: string): string | null {
  if (!html) return null;
  const lines = htmlToLines(html);
  if (lines.length === 0) return null;
  const flat = lines.join("\n");

  const candidates: string[] = [];
  HEADING_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = HEADING_RE.exec(flat)) !== null) {
    const tail = flat.slice(match.index + match[0].length);
    const window = windowAfterHeading(tail);
    const candidate = normaliseCandidate(window);
    if (looksLikeInci(candidate)) candidates.push(candidate);
    if (match[0].length === 0) HEADING_RE.lastIndex += 1;
  }

  // Fallback: a line (or a couple of adjacent lines) that reads like an INCI list.
  if (candidates.length === 0) {
    for (let i = 0; i < lines.length; i++) {
      const single = lines[i];
      if (looksLikeInci(single)) {
        candidates.push(stripLeadingLabel(single));
        continue;
      }
      if (single.length < 8) {
        const pair = `${single} ${lines[i + 1] ?? ""}`.trim();
        if (looksLikeInci(pair)) candidates.push(stripLeadingLabel(pair));
      }
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => scoreInciCandidate(b) - scoreInciCandidate(a));
  return candidates[0].replace(/[.;:\s]+$/g, "").trim();
}

/** Split an INCI string into individual label entries (top-level commas only). */
export function parseInciList(raw: string): string[] {
  let text = cleanText(raw).replace(/\r/g, " ");
  text = stripLeadingLabel(text);
  if (!text) return [];

  // Some pages end the list and start "May contain" / "May contain +/-" colourants.
  // Keep those entries too, but normalise the marker so it doesn't glue onto a name.
  text = text.replace(/\bmay\s+contain\b\s*[:\-–—]?\s*/gi, ", ");

  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "(" || ch === "[") depth += 1;
    else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current);

  const cleaned: string[] = [];
  for (const part of parts) {
    const name = part
      .replace(/^[\s•·*–—-]+/, "")
      .replace(/^(?:and|&)\s+/i, "")
      .replace(/[\s.;:]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (name.length < 2 || name.length > 140) continue;
    if (/^(?:may contain|ingredients?|inci|composition|notes?|and|&)$/i.test(name)) continue;
    // Drop a trailing dangling "and"/"&" left over from "A, B and C".
    cleaned.push(name.replace(/\s+(?:and|&)$/i, "").trim());
  }
  return cleaned.filter((name) => name.length >= 2);
}

/* ------------------------------------------------------------------ */
/* Ingredient name matching                                            */
/* ------------------------------------------------------------------ */

const INGREDIENT_ALIASES: Record<string, string> = {
  water: "aqua",
  "aqua water": "aqua",
  "water aqua": "aqua",
  "purified water": "aqua",
  "demineralized water": "aqua",
  "demineralised water": "aqua",
  parfum: "fragrance",
  perfume: "fragrance",
  aroma: "fragrance",
  "fragrance parfum": "fragrance",
  "parfum fragrance": "fragrance",
  "vitamin e": "tocopherol",
  "dl alpha tocopherol": "tocopherol",
  "d alpha tocopherol": "tocopherol",
  "vitamin e acetate": "tocopheryl acetate",
  "vitamin b3": "niacinamide",
  nicotinamide: "niacinamide",
  "vitamin b5": "panthenol",
  "pro vitamin b5": "panthenol",
  "provitamin b5": "panthenol",
  "d panthenol": "panthenol",
  "tinosorb s": "bis ethylhexyloxyphenol methoxyphenyl triazine",
  bemotrizinol: "bis ethylhexyloxyphenol methoxyphenyl triazine",
  "tinosorb m": "methylene bis benzotriazolyl tetramethylbutylphenol",
  bisoctrizole: "methylene bis benzotriazolyl tetramethylbutylphenol",
  "uvinul a plus": "diethylamino hydroxybenzoyl hexyl benzoate",
  dhhb: "diethylamino hydroxybenzoyl hexyl benzoate",
  "uvinul t 150": "ethylhexyl triazone",
  "mexoryl sx": "terephthalylidene dicamphor sulfonic acid",
  ecamsule: "terephthalylidene dicamphor sulfonic acid",
  "vitamin c": "ascorbic acid",
  "l ascorbic acid": "ascorbic acid",
  "color index yellow 5": "ci 19140",
};

export function normalizeInciName(name: string): string {
  return decodeHtmlEntities(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Keys to try when matching a label name against the ingredient dictionary. */
export function ingredientMatchKeys(raw: string): string[] {
  const keys = new Set<string>();
  const add = (value: string) => {
    const key = normalizeInciName(value);
    if (!key) return;
    keys.add(key);
    const alias = INGREDIENT_ALIASES[key];
    if (alias) keys.add(alias);
  };
  add(raw);
  const withoutParens = raw.replace(/\([^)]*\)/g, " ");
  if (withoutParens !== raw) add(withoutParens);
  // "Aqua / Water" or "Water/Aqua" style slash pairs.
  if (raw.includes("/")) {
    add(raw.replace(/\//g, " "));
    for (const part of raw.split("/")) add(part);
  }
  return [...keys];
}

/** Title-case an all-caps label name for display; leave mixed-case names as they are. */
export function prettyIngredientName(raw: string): string {
  const clean = cleanText(raw);
  if (clean !== clean.toUpperCase()) return clean;
  return clean
    .toLowerCase()
    .split(" ")
    .map((word) => (word.length > 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(" ");
}
