/**
 * Ingest one or more sunscreen product pages into Supabase.
 *
 *   npx tsx scripts/ingest-url.ts <product-url> [--dry-run] [--update]
 *   npx tsx scripts/ingest-url.ts --file research/todo/urls.txt [--update]
 *
 * For every URL the script:
 *   1. Reads the product page (Shopify product JSON when available, else HTML).
 *   2. Extracts the declared INCI list; if no usable list is found the product is
 *      NOT published — a draft is saved under research/ingest-drafts/ for review.
 *   3. Resolves the brand against existing brands (by website domain or name) so
 *      we never create a duplicate brand for the same shop.
 *   4. Matches each label name to the ingredient dictionary, creating clearly
 *      marked "note pending" entries for genuinely new ingredients.
 *   5. Upserts the product, its ordered product_ingredients rows, an official
 *      source record, and (when available) uploads the pack image.
 *
 * Existing products are skipped unless --update is passed. Claim Check records
 * are editorial and are never auto-generated.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SKIN_CONCERNS, SKIN_TYPES } from "../src/lib/vocab";
import {
  cleanText,
  extractInciFromHtml,
  htmlToPlainText,
  ingredientMatchKeys,
  parseInciList,
  prettyIngredientName,
  slugify,
  truncateAtWord,
} from "./lib/sunscreen-parse";

/* ------------------------------------------------------------------ */
/* Environment + HTTP                                                   */
/* ------------------------------------------------------------------ */

function loadEnvLocal() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  for (const rawLine of readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const eq = line.indexOf("=");
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 SkinLensIngest/1.0";

async function fetchWithRetry(url: string, accept: string, retries = 2): Promise<Response> {
  let lastRes: Response | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: accept,
          "Accept-Language": "en-IN,en;q=0.9",
        },
      });
    } catch (err) {
      throw new Error(`Network error fetching ${url}: ${err instanceof Error ? err.message : String(err)}`);
    }
    if (res.status !== 429 && res.status < 500) return res;
    lastRes = res;
    if (attempt < retries) {
      const retryAfter = Number(res.headers.get("retry-after"));
      const delayMs =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 10000)
          : 2000 * (attempt + 1);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  return lastRes!;
}

/* ------------------------------------------------------------------ */
/* Field extraction                                                     */
/* ------------------------------------------------------------------ */

function extractSpf(text: string): string | null {
  const match = text.match(/\bSPF\s*(\d{1,3}\s*\+?)/i);
  return match ? `SPF ${match[1].replace(/\s+/g, "")}` : null;
}

function extractPa(text: string): string | null {
  const match = text.match(/\b(PA\s*\+{1,4})/i);
  return match ? match[1].replace(/\s+/g, "").toUpperCase() : null;
}

function extractSize(text: string): { value: number | null; unit: string | null } {
  const match = text.match(/(?<![a-z0-9])(\d{1,4}(?:\.\d+)?)\s*(gms|grams?|gm|ml|g|l|oz)\b/i);
  if (!match) return { value: null, unit: null };
  const rawUnit = match[2].toLowerCase();
  const unit =
    rawUnit === "ml" ? "ml" : rawUnit === "l" ? "l" : rawUnit === "oz" ? "oz" : "g";
  return { value: Number(match[1]), unit };
}

function extractFormat(text: string): string | null {
  const t = text.toLowerCase();
  if (/\b(stick)\b/.test(t)) return "Stick";
  if (/\b(spray|mist)\b/.test(t)) return "Spray";
  if (/\b(fluid|milk|serum)\b/.test(t)) return "Fluid";
  if (/\b(aqua\s*gel|water\s*gel|silicone\s*gel|gel)\b/.test(t)) return "Gel";
  if (/\b(cream)\b/.test(t)) return "Cream";
  if (/\b(lotion)\b/.test(t)) return "Lotion";
  return null;
}

function extractFinish(text: string): string | null {
  const t = text.toLowerCase();
  if (/\b(ultra[- ]matte|dry[- ]touch|matte)\b/.test(t)) return "Matte";
  if (/\b(dewy|glow|glowy|radiant|luminous)\b/.test(t)) return "Dewy";
  if (/\b(tinted)\b/.test(t)) return "Tinted";
  if (/\b(invisible|transparent|no\s+white\s+cast)\b/.test(t)) return "Invisible";
  if (/\b(satin|natural)\b/.test(t)) return "Natural / satin";
  return null;
}

function extractSkinTypes(text: string): string | null {
  const t = text.toLowerCase();
  if (/\ball\s+skin\s+types?\b/.test(t)) return SKIN_TYPES.join("|");
  const found: string[] = [];
  if (/\boily\b/.test(t)) found.push("oily");
  if (/\bcombination\b/.test(t)) found.push("combination");
  if (/\bnormal\b/.test(t)) found.push("normal");
  if (/\bdry\b/.test(t)) found.push("dry");
  if (/\bsensitive\b/.test(t)) found.push("sensitive");
  return found.length > 0 ? found.join("|") : null;
}

function extractConcerns(text: string): string | null {
  const t = text.toLowerCase();
  const found: string[] = [];
  if (/\boil[- ]control|sebum|matte|greasy\b/.test(t)) found.push("oil_control");
  if (/\bacne|blemish|non[- ]comedogenic|breakout\b/.test(t)) found.push("acne");
  if (/\bhydrat|hyaluronic|moistur|plump\b/.test(t)) found.push("hydration");
  if (/\bdull|bright|glow|radiant|vitamin\s*c\b/.test(t)) found.push("dullness");
  if (/\bdark\s*spot|pigment|tan|uneven\b/.test(t)) found.push("dark_spots");
  if (/\bredness|calm|sooth|centella|cica\b/.test(t)) found.push("redness");
  if (/\bbarrier|ceramide|niacinamide|panthenol\b/.test(t)) found.push("barrier_support");
  return found.length > 0 ? found.join("|") : null;
}

function filterTokens(value: string | null, allowed: readonly string[]): string | null {
  if (!value) return null;
  const allowedSet = new Set(allowed);
  const parts = Array.from(new Set(value.split("|").filter((part) => allowedSet.has(part))));
  return parts.length > 0 ? parts.join("|") : null;
}

function parsePrice(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const num = typeof value === "number" ? value : Number(String(value).replace(/[^0-9.]/g, ""));
  return Number.isFinite(num) && num > 0 ? num : null;
}

function cleanProductTitle(raw: string): string {
  let name = cleanText(raw);
  // Drop a site-name suffix such as " | Minimalist" or " • Nykaa".
  name = name.replace(/\s*[|•]\s*[^|•]{1,40}$/, "");
  // Drop a trailing " – Brand" style suffix when the leading product name is substantial.
  const dashParts = name.split(/\s+[–—]\s+/);
  if (dashParts.length > 1 && dashParts[0].length >= 15) name = dashParts[0];
  return name.replace(/\s+/g, " ").trim() || cleanText(raw);
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function normaliseBrandKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/* ------------------------------------------------------------------ */
/* JSON-LD helpers (for non-Shopify or HTML-only pages)                 */
/* ------------------------------------------------------------------ */

function collectJsonLdProducts(node: unknown, out: Record<string, unknown>[]): void {
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdProducts(item, out);
    return;
  }
  if (!node || typeof node !== "object") return;
  const obj = node as Record<string, unknown>;
  if (Array.isArray(obj["@graph"])) collectJsonLdProducts(obj["@graph"], out);
  const type = obj["@type"];
  const types = Array.isArray(type) ? type : [type];
  if (types.some((t) => typeof t === "string" && t.toLowerCase() === "product")) out.push(obj);
}

function extractJsonLdProducts(html: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const body = match[1].trim();
    if (!body) continue;
    try {
      collectJsonLdProducts(JSON.parse(body), out);
    } catch {
      // Ignore malformed JSON-LD blocks.
    }
  }
  return out;
}

function ldString(value: unknown): string | null {
  if (typeof value === "string") {
    const cleaned = cleanText(value);
    return cleaned || null;
  }
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = ldString(item);
      if (found) return found;
    }
    return null;
  }
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return ldString(obj.name ?? obj.url ?? obj["@id"]);
  }
  return null;
}

function ldImage(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = ldImage(item);
      if (found) return found;
    }
    return null;
  }
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return ldImage(obj.url ?? obj.contentUrl ?? obj.image);
  }
  return null;
}

function ldPrice(value: unknown): number | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = ldPrice(item);
      if (found !== null) return found;
    }
    return null;
  }
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return parsePrice(obj.price ?? obj.lowPrice ?? obj.highPrice);
  }
  return parsePrice(value);
}

/* ------------------------------------------------------------------ */
/* Scrapers                                                             */
/* ------------------------------------------------------------------ */

type ScrapedProduct = {
  sourceUrl: string;
  name: string;
  shortName: string;
  slugHandle: string;
  brandName: string;
  website: string | null;
  description: string;
  mrpInr: number | null;
  spf: string | null;
  pa: string | null;
  sizeValue: number | null;
  sizeUnit: string | null;
  format: string | null;
  finish: string | null;
  skinTypes: string | null;
  concerns: string | null;
  rawInci: string | null;
  imageUrl: string | null;
  method: "shopify_json" | "html";
};

async function tryShopifyJson(url: string): Promise<ScrapedProduct | null> {
  const parsed = new URL(url);
  const handleMatch = parsed.pathname.match(/\/products\/([^/?#]+)/i);
  if (!handleMatch) return null;
  const handle = handleMatch[1].replace(/\.json$/i, "");
  const jsonUrl = `${parsed.origin}/products/${handle}.json`;

  const res = await fetchWithRetry(jsonUrl, "application/json");
  if (!res.ok) return null;

  let data: {
    product?: {
      title?: string;
      vendor?: string;
      body_html?: string;
      handle?: string;
      product_type?: string;
      tags?: string | string[];
      variants?: Array<{ price?: string; compare_at_price?: string; title?: string }>;
      images?: Array<{ src?: string }>;
      image?: { src?: string };
    };
  };
  try {
    data = (await res.json()) as typeof data;
  } catch {
    return null;
  }
  const p = data.product;
  if (!p?.title) return null;

  const name = cleanProductTitle(p.title);
  const descPlain = htmlToPlainText(p.body_html || "");
  const description = descPlain ? truncateAtWord(descPlain, 700) : `${name} by ${cleanText(p.vendor || "the brand")}.`;
  const variantText = (p.variants || []).map((v) => cleanText(v.title || "")).join(" ");
  const tagText = Array.isArray(p.tags) ? p.tags.join(" ") : (p.tags ?? "");
  const combinedText = `${name} ${p.product_type ?? ""} ${tagText} ${variantText} ${descPlain}`;

  const sizeFromVariant = extractSize(variantText);
  const sizeFromTitle = extractSize(name);
  const sizeFromDesc = extractSize(descPlain);
  const size =
    sizeFromVariant.value !== null
      ? sizeFromVariant
      : sizeFromTitle.value !== null
        ? sizeFromTitle
        : sizeFromDesc;

  const firstVariant = p.variants?.[0];
  const mrpInr = parsePrice(firstVariant?.compare_at_price) ?? parsePrice(firstVariant?.price);
  const rawImg = p.image?.src || p.images?.[0]?.src || null;
  const domainLabel = parsed.hostname.replace(/^www\./, "").split(".")[0];
  const brandName = cleanText(p.vendor || domainLabel);
  const website = originOf(parsed.origin);
  const rawInci = extractInciFromHtml(p.body_html || "");

  return {
    sourceUrl: url,
    name,
    shortName: truncateAtWord(name, 56),
    slugHandle: p.handle || handle,
    brandName,
    website,
    description,
    mrpInr,
    spf: extractSpf(combinedText),
    pa: extractPa(combinedText),
    sizeValue: size.value,
    sizeUnit: size.unit,
    format: extractFormat(combinedText),
    finish: extractFinish(combinedText),
    skinTypes: extractSkinTypes(combinedText),
    concerns: extractConcerns(combinedText),
    rawInci,
    imageUrl: rawImg ? (rawImg.startsWith("//") ? `https:${rawImg}` : rawImg) : null,
    method: "shopify_json",
  };
}

async function tryHtmlScrape(url: string): Promise<ScrapedProduct> {
  const res = await fetchWithRetry(url, "text/html,application/xhtml+xml");
  if (!res.ok) {
    const hint =
      res.status === 429 || res.status === 403
        ? " (the site is blocking automated requests — try again later or add the product manually in /admin)"
        : "";
    throw new Error(`HTTP ${res.status} fetching ${url}${hint}`);
  }
  const html = await res.text();
  const parsed = new URL(url);

  const meta = (key: string): string | null => {
    const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?:property|name|itemprop)=["']${escaped}["']`, "i");
    for (const tag of tags) {
      if (!re.test(tag)) continue;
      const content = tag.match(/content=["']([\s\S]*?)["']/i)?.[1];
      if (content) return cleanText(content);
    }
    return null;
  };

  const jsonLd = extractJsonLdProducts(html)[0] ?? null;
  const ldName = jsonLd ? ldString(jsonLd.name) : null;
  const ldBrand = jsonLd ? ldString(jsonLd.brand) : null;
  const ldDescription = jsonLd ? ldString(jsonLd.description) : null;
  const ldImageUrl = jsonLd ? ldImage(jsonLd.image) : null;
  const ldOfferPrice = jsonLd ? ldPrice(jsonLd.offers) : null;

  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
  const rawTitle =
    ldName ||
    meta("og:title") ||
    meta("twitter:title") ||
    titleTag ||
    parsed.pathname.split("/").filter(Boolean).pop() ||
    "Untitled product";
  const name = cleanProductTitle(rawTitle);
  const descriptionRaw = ldDescription || meta("og:description") || meta("description") || "";
  const description = descriptionRaw
    ? truncateAtWord(cleanText(descriptionRaw), 700)
    : `${name} by ${cleanText(ldBrand || meta("og:site_name") || "the brand")}.`;

  const rawImg = ldImageUrl || meta("og:image") || meta("twitter:image") || null;
  const domainLabel = parsed.hostname.replace(/^www\./, "").split(".")[0];
  const brandName = cleanText(ldBrand || meta("og:site_name") || domainLabel);
  const combinedText = `${name} ${description}`;
  const size = extractSize(`${meta("product:size") ?? ""} ${combinedText}`);
  const mrpInr = ldOfferPrice ?? parsePrice(meta("product:price:amount") ?? meta("og:price:amount"));
  const lastSegment = parsed.pathname.split("/").filter(Boolean).pop()?.replace(/\.(html?|php|aspx)$/i, "") ?? "";
  const rawInci = extractInciFromHtml(html);

  return {
    sourceUrl: url,
    name,
    shortName: truncateAtWord(name, 56),
    slugHandle: lastSegment || slugify(name, 60),
    brandName,
    website: originOf(url),
    description,
    mrpInr,
    spf: extractSpf(combinedText),
    pa: extractPa(combinedText),
    sizeValue: size.value,
    sizeUnit: size.unit,
    format: extractFormat(combinedText),
    finish: extractFinish(combinedText),
    skinTypes: extractSkinTypes(combinedText),
    concerns: extractConcerns(combinedText),
    rawInci,
    imageUrl: rawImg ? (rawImg.startsWith("//") ? `https:${rawImg}` : rawImg) : null,
    method: "html",
  };
}

/* ------------------------------------------------------------------ */
/* Supabase helpers                                                     */
/* ------------------------------------------------------------------ */

type BrandRow = { id: number; slug: string; name: string; website: string | null };
type IngredientRow = {
  id: number;
  slug: string;
  inci_name: string;
  common_name: string;
  flags: string | null;
};

type IngestContext = {
  supabase: SupabaseClient;
  categoryId: number;
  today: string;
  brands: BrandRow[];
  ingredientIndex: Map<string, IngredientRow>;
  takenIngredientSlugs: Set<string>;
  nextSortOrder: number;
};

const ACCENTS = ["sage", "clay", "aqua", "peach", "gold", "berry", "rose", "slate", "honey", "lime", "plum", "sand", "sky", "coral"];

function pickAccent(slug: string): string {
  let hash = 0;
  for (const ch of slug) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return ACCENTS[hash % ACCENTS.length];
}

function indexIngredient(index: Map<string, IngredientRow>, row: IngredientRow): void {
  const keys = [...ingredientMatchKeys(row.inci_name), ...ingredientMatchKeys(row.common_name)];
  for (const key of keys) {
    if (key && !index.has(key)) index.set(key, row);
  }
}

function lookupIngredient(index: Map<string, IngredientRow>, rawName: string): IngredientRow | undefined {
  for (const key of ingredientMatchKeys(rawName)) {
    const hit = index.get(key);
    if (hit) return hit;
  }
  return undefined;
}

async function loadContext(supabase: SupabaseClient): Promise<IngestContext> {
  const [brandsRes, ingredientsRes, categoryRes, maxSortRes] = await Promise.all([
    supabase.from("brands").select("id, slug, name, website").order("id", { ascending: true }),
    supabase.from("ingredients").select("id, slug, inci_name, common_name, flags").order("id", { ascending: true }),
    supabase.from("categories").select("id").eq("slug", "sunscreens").single(),
    supabase.from("products").select("sort_order").order("sort_order", { ascending: false }).limit(1),
  ]);
  if (brandsRes.error) throw new Error(`Could not load brands: ${brandsRes.error.message}`);
  if (ingredientsRes.error) throw new Error(`Could not load ingredients: ${ingredientsRes.error.message}`);
  if (categoryRes.error || !categoryRes.data) {
    throw new Error("Category 'sunscreens' not found in Supabase. Run supabase/schema.sql first.");
  }

  const brands = (brandsRes.data ?? []) as BrandRow[];
  const ingredients = (ingredientsRes.data ?? []) as IngredientRow[];
  const index = new Map<string, IngredientRow>();
  for (const row of ingredients) indexIngredient(index, row);

  const maxSort = Number(maxSortRes.data?.[0]?.sort_order ?? 0);

  return {
    supabase,
    categoryId: categoryRes.data.id as number,
    today: new Date().toISOString().slice(0, 10),
    brands,
    ingredientIndex: index,
    takenIngredientSlugs: new Set(ingredients.map((row) => row.slug)),
    nextSortOrder: Math.max(maxSort, 0) + 1,
  };
}

async function resolveBrand(ctx: IngestContext, scraped: ScrapedProduct): Promise<BrandRow> {
  const host = hostOf(scraped.website || scraped.sourceUrl);
  const existing =
    ctx.brands.find((b) => b.website && hostOf(b.website) === host) ??
    ctx.brands.find((b) => normaliseBrandKey(b.name) === normaliseBrandKey(scraped.brandName));
  if (existing) return existing;

  const domainLabel = host.split(".")[0] || "brand";
  const name = cleanText(scraped.brandName) || domainLabel.charAt(0).toUpperCase() + domainLabel.slice(1);
  const baseSlug = slugify(name, 40) || slugify(domainLabel, 40) || "brand";
  let slug = baseSlug;
  let counter = 2;
  while (ctx.brands.some((b) => b.slug === slug)) slug = `${baseSlug}-${counter++}`;

  const { data, error } = await ctx.supabase
    .from("brands")
    .insert({ slug, name, website: scraped.website || originOf(scraped.sourceUrl) })
    .select("id, slug, name, website")
    .single();
  if (error || !data) throw new Error(`Brand insert failed: ${error?.message ?? "unknown error"}`);
  const brand = data as BrandRow;
  ctx.brands.push(brand);
  console.log(`  + created brand "${brand.name}" (${brand.slug})`);
  return brand;
}

function buildProductSlug(brandSlug: string, handleSeed: string, fallbackTitle: string): string {
  const seed = slugify(handleSeed, 60);
  const base = seed && seed.length >= 3 ? seed : slugify(fallbackTitle, 60);
  const prefixed =
    base === brandSlug || base.startsWith(`${brandSlug}-`) ? base : `${brandSlug}-${base}`;
  return slugify(prefixed, 72) || slugify(fallbackTitle, 72) || "sunscreen";
}

function placeholderIngredientPayload(slug: string, rawName: string) {
  const name = prettyIngredientName(rawName);
  return {
    slug,
    inci_name: name,
    common_name: name,
    role: "Listed ingredient (note pending)",
    what_it_is:
      "Captured from a product label. SkinLens has not yet written a plain-English explanation for this ingredient.",
    benefits: "Not yet assessed by SkinLens.",
    watch_outs:
      "Not yet reviewed. Check the pack or ask a clinician if you have a known sensitivity.",
    best_for: "Not yet assessed.",
    evidence_level: "Minimal",
    flags: null,
  };
}

async function getOrCreateIngredient(
  ctx: IngestContext,
  rawName: string,
  createdNames: string[],
): Promise<IngredientRow> {
  const existing = lookupIngredient(ctx.ingredientIndex, rawName);
  if (existing) return existing;

  const base = slugify(prettyIngredientName(rawName), 60) || `ingredient-${ctx.takenIngredientSlugs.size + 1}`;
  let slug = base;
  let counter = 2;
  while (ctx.takenIngredientSlugs.has(slug)) slug = `${base}-${counter++}`;

  const { data, error } = await ctx.supabase
    .from("ingredients")
    .insert(placeholderIngredientPayload(slug, rawName))
    .select("id, slug, inci_name, common_name, flags")
    .single();
  if (error || !data) throw new Error(`Ingredient insert failed for "${rawName}": ${error?.message ?? "unknown error"}`);
  const row = data as IngredientRow;
  ctx.takenIngredientSlugs.add(row.slug);
  indexIngredient(ctx.ingredientIndex, row);
  createdNames.push(row.inci_name);
  return row;
}

async function uploadImageToSupabase(
  supabase: SupabaseClient,
  slug: string,
  imageUrl: string,
): Promise<string | null> {
  if (imageUrl.startsWith("data:")) return null;
  try {
    const res = await fetch(imageUrl, { headers: { "User-Agent": USER_AGENT } });
    if (!res.ok) {
      console.warn(`  ⚠ image download failed (HTTP ${res.status})`);
      return null;
    }
    const ct = (res.headers.get("content-type") || "image/jpeg").split(";")[0].trim().toLowerCase();
    if (!ct.startsWith("image/")) {
      console.warn(`  ⚠ image URL did not return an image (${ct})`);
      return null;
    }
    const ext = ct.includes("avif")
      ? "avif"
      : ct.includes("webp")
        ? "webp"
        : ct.includes("png")
          ? "png"
          : "jpg";
    const objPath = `products/${slug}.${ext}`;
    const bytes = new Uint8Array(await res.arrayBuffer());
    const { error } = await supabase.storage
      .from("product-images")
      .upload(objPath, bytes, { contentType: ct, upsert: true });
    if (error) {
      console.warn(`  ⚠ image upload failed: ${error.message}`);
      return null;
    }
    const { data } = supabase.storage.from("product-images").getPublicUrl(objPath);
    return data.publicUrl;
  } catch (err) {
    console.warn(`  ⚠ image download error: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Draft archive + per-product publish                                  */
/* ------------------------------------------------------------------ */

function writeDraft(scraped: ScrapedProduct, parsedInci: string[], slug: string, outcome: string): void {
  const dir = resolve(process.cwd(), "research", "ingest-drafts");
  mkdirSync(dir, { recursive: true });
  const fileName = `${slug || slugify(scraped.name, 60) || "draft"}.json`;
  const payload = {
    savedAt: new Date().toISOString(),
    outcome,
    sourceUrl: scraped.sourceUrl,
    method: scraped.method,
    scraped: {
      name: scraped.name,
      shortName: scraped.shortName,
      brandName: scraped.brandName,
      website: scraped.website,
      description: scraped.description,
      mrpInr: scraped.mrpInr,
      spf: scraped.spf,
      pa: scraped.pa,
      sizeValue: scraped.sizeValue,
      sizeUnit: scraped.sizeUnit,
      format: scraped.format,
      finish: scraped.finish,
      skinTypes: scraped.skinTypes,
      concerns: scraped.concerns,
      imageUrl: scraped.imageUrl,
      rawInci: scraped.rawInci,
    },
    parsedInci,
  };
  writeFileSync(resolve(dir, fileName), `${JSON.stringify(payload, null, 2)}\n`, "utf-8");
}

type PublishOutcome = "published" | "updated" | "skipped" | "dry-run";

async function publishOne(
  ctx: IngestContext | null,
  scraped: ScrapedProduct,
  inciEntries: string[],
  options: { dryRun: boolean; update: boolean },
): Promise<{ outcome: PublishOutcome; message: string }> {
  const fallbackSlug = slugify(`${scraped.brandName}-${scraped.slugHandle || scraped.name}`, 72);

  if (options.dryRun) {
    writeDraft(scraped, inciEntries, fallbackSlug, "dry-run");
    const inciNote = inciEntries.length
      ? `INCI looks usable (${inciEntries.length} entries): ${inciEntries.slice(0, 6).join(" · ")}${inciEntries.length > 6 ? " · …" : ""}`
      : "No usable INCI list found — would be skipped.";
    return { outcome: "dry-run", message: inciNote };
  }

  if (!ctx) throw new Error("Supabase context missing");
  if (inciEntries.length < 3) {
    writeDraft(scraped, inciEntries, fallbackSlug, "no-inci");
    return {
      outcome: "skipped",
      message: "No usable INCI list found on the page; nothing was published. Draft saved to research/ingest-drafts/.",
    };
  }

  const brand = await resolveBrand(ctx, scraped);
  const slug = buildProductSlug(brand.slug, scraped.slugHandle, scraped.name);

  const existingRes = await ctx.supabase
    .from("products")
    .select("id, slug, sort_order, is_featured, accent, best_for, not_ideal_for, image_url, image_credit")
    .eq("slug", slug)
    .maybeSingle();
  if (existingRes.error) throw new Error(`Product lookup failed: ${existingRes.error.message}`);
  const existing = existingRes.data as {
    id: number;
    slug: string;
    sort_order: number;
    is_featured: number;
    accent: string;
    best_for: string | null;
    not_ideal_for: string | null;
    image_url: string | null;
    image_credit: string | null;
  } | null;

  if (existing && !options.update) {
    writeDraft(scraped, inciEntries, slug, "exists");
    return {
      outcome: "skipped",
      message: `Product "${slug}" already exists. Nothing was changed (pass --update to refresh it).`,
    };
  }

  // Match / create ingredients first so the product only goes live with a full list.
  const newIngredientNames: string[] = [];
  const resolved: Array<{ raw: string; ingredient: IngredientRow }> = [];
  for (const rawName of inciEntries) {
    resolved.push({ raw: rawName, ingredient: await getOrCreateIngredient(ctx, rawName, newIngredientNames) });
  }

  // Image upload (keeps any existing image if the new download fails).
  let imageUrl = existing?.image_url ?? null;
  let imageCredit = existing?.image_credit ?? null;
  let imageUploaded = false;
  if (scraped.imageUrl) {
    const uploaded = await uploadImageToSupabase(ctx.supabase, slug, scraped.imageUrl);
    if (uploaded) {
      imageUrl = uploaded;
      imageCredit = `${brand.name} product page`;
      imageUploaded = true;
    }
  }

  const uvFilterNames = Array.from(
    new Set(
      resolved
        .map((entry) => entry.ingredient)
        .filter((ingredient) => (ingredient.flags ?? "").split("|").includes("uv_filter"))
        .map((ingredient) => ingredient.common_name),
    ),
  );
  const heroIngredients = uvFilterNames.slice(0, 4).join(" · ") || null;

  const notes =
    `Auto-ingested from ${scraped.sourceUrl} on ${ctx.today}. Captured ${resolved.length} declared ingredients from the product page.` +
    (newIngredientNames.length
      ? ` ${newIngredientNames.length} new ingredient(s) added with "note pending" placeholders: ${newIngredientNames.slice(0, 8).join(", ")}${newIngredientNames.length > 8 ? ", …" : ""}.`
      : "") +
    " Claim Check records are not auto-generated — review the product in /admin.";

  const sortOrder = existing ? existing.sort_order : ctx.nextSortOrder++;
  const payload = {
    slug,
    name: scraped.name,
    short_name: scraped.shortName,
    brand_id: brand.id,
    category_id: ctx.categoryId,
    size_value: scraped.sizeValue,
    size_unit: scraped.sizeValue !== null ? scraped.sizeUnit : null,
    mrp_inr: scraped.mrpInr,
    price_checked_on: ctx.today,
    spf: scraped.spf,
    pa: scraped.pa,
    format: scraped.format,
    finish: scraped.finish,
    description: scraped.description,
    hero_ingredients: heroIngredients,
    best_for: existing?.best_for ?? null,
    not_ideal_for: existing?.not_ideal_for ?? null,
    skin_types: filterTokens(scraped.skinTypes, SKIN_TYPES),
    concerns: filterTokens(scraped.concerns, SKIN_CONCERNS),
    ingredient_source_title: `${brand.name} product page`,
    ingredient_source_url: scraped.sourceUrl,
    ingredients_checked_on: ctx.today,
    verification_status: "official_with_notes",
    source_notes: notes,
    accent: existing?.accent || pickAccent(slug),
    is_featured: existing?.is_featured ?? 0,
    sort_order: sortOrder,
    image_url: imageUrl,
    image_credit: imageCredit,
    image_status: imageUrl ? "published" : "missing",
    ...(imageUploaded ? { image_updated_at: new Date().toISOString() } : {}),
  };

  const upsertRes = await ctx.supabase
    .from("products")
    .upsert(payload, { onConflict: "slug" })
    .select("id, slug")
    .single();
  if (upsertRes.error || !upsertRes.data) {
    throw new Error(`Product upsert failed: ${upsertRes.error?.message ?? "unknown error"}`);
  }
  const productId = upsertRes.data.id as number;

  // Replace the declared formula rows for this product.
  const deleteRes = await ctx.supabase.from("product_ingredients").delete().eq("product_id", productId);
  if (deleteRes.error) throw new Error(`Could not replace existing ingredients: ${deleteRes.error.message}`);

  const piRows = resolved.map((entry, index) => ({
    product_id: productId,
    ingredient_id: entry.ingredient.id,
    position: index + 1,
    sub_position: 1,
    raw_name: entry.raw,
    note: null,
  }));
  for (let i = 0; i < piRows.length; i += 200) {
    const chunkRes = await ctx.supabase.from("product_ingredients").insert(piRows.slice(i, i + 200));
    if (chunkRes.error) throw new Error(`Saving ingredient rows failed: ${chunkRes.error.message}`);
  }

  // Record the official product page once per product.
  const sourceRes = await ctx.supabase
    .from("sources")
    .select("id")
    .eq("product_id", productId)
    .eq("url", scraped.sourceUrl)
    .maybeSingle();
  if (!sourceRes.error && !sourceRes.data) {
    const insertSourceRes = await ctx.supabase.from("sources").insert({
      product_id: productId,
      title: scraped.name,
      publisher: brand.name,
      url: scraped.sourceUrl,
      source_type: "official_product_page",
      accessed_on: ctx.today,
      notes: `Auto-ingested product page. ${resolved.length} declared ingredients captured.`,
    });
    if (insertSourceRes.error) console.warn(`  ⚠ source record not saved: ${insertSourceRes.error.message}`);
  }

  const outcome: PublishOutcome = existing ? "updated" : "published";
  writeDraft(scraped, inciEntries, slug, outcome);
  const imageNote = imageUrl ? (imageUploaded ? "image uploaded" : "existing image kept") : "no image";
  return {
    outcome,
    message: `${outcome} "${slug}" — ${resolved.length} ingredients (${newIngredientNames.length} new), ${imageNote}; claims: ${existing ? "kept as-is" : "none yet"}.`,
  };
}

/* ------------------------------------------------------------------ */
/* CLI                                                                  */
/* ------------------------------------------------------------------ */

function printUsage() {
  console.log("Usage:");
  console.log("  npx tsx scripts/ingest-url.ts <product-url> [<product-url> ...] [--dry-run] [--update]");
  console.log("  npx tsx scripts/ingest-url.ts --file research/todo/urls.txt [--dry-run] [--update]");
  console.log("");
  console.log("  --dry-run   Fetch + parse only; print what would happen and write a draft. No database writes.");
  console.log("  --update    Re-ingest products whose slug already exists (replaces their ingredient rows).");
}

async function main() {
  loadEnvLocal();
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const update = args.includes("--update");
  const filtered = args.filter((a) => a !== "--dry-run" && a !== "--update");

  let urls: string[] = [];
  const fileIdx = filtered.indexOf("--file");
  if (fileIdx !== -1 && filtered[fileIdx + 1]) {
    const filePath = resolve(process.cwd(), filtered[fileIdx + 1]);
    if (!existsSync(filePath)) throw new Error(`URL list not found: ${filePath}`);
    urls = readFileSync(filePath, "utf-8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && /^https?:\/\//i.test(line));
  } else {
    urls = filtered.filter((a) => /^https?:\/\//i.test(a));
  }

  if (urls.length === 0) {
    printUsage();
    process.exit(1);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  let ctx: IngestContext | null = null;
  if (!dryRun) {
    if (!supabaseUrl || !serviceKey) {
      throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
    }
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    ctx = await loadContext(supabase);
  }

  console.log(
    `${dryRun ? "[dry-run] " : ""}Ingesting ${urls.length} URL(s)${update ? " (update mode)" : ""}…`,
  );

  const summary = { published: 0, updated: 0, skipped: 0, failed: 0, dryRun: 0 };

  for (const url of urls) {
    console.log(`\n→ ${url}`);
    try {
      const scraped = (await tryShopifyJson(url)) ?? (await tryHtmlScrape(url));
      const inciEntries = scraped.rawInci ? parseInciList(scraped.rawInci) : [];
      console.log(
        `  parsed via ${scraped.method}: "${scraped.name}" | brand: ${scraped.brandName} | ${scraped.spf ?? "SPF ?"} ${scraped.pa ?? ""} | size: ${
          scraped.sizeValue !== null ? `${scraped.sizeValue}${scraped.sizeUnit ?? ""}` : "—"
        } | format: ${scraped.format ?? "—"} | finish: ${scraped.finish ?? "—"} | MRP: ${scraped.mrpInr ?? "—"} | INCI: ${
          inciEntries.length ? `${inciEntries.length} ingredients` : "not found"
        }`,
      );

      const { outcome, message } = await publishOne(ctx, scraped, inciEntries, { dryRun, update });
      if (outcome === "dry-run") summary.dryRun++;
      else if (outcome === "published") summary.published++;
      else if (outcome === "updated") summary.updated++;
      else summary.skipped++;
      console.log(`  ${outcome === "skipped" ? "⚠" : "✓"} ${message}`);
    } catch (err) {
      summary.failed++;
      console.error(`  ✗ Failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.log(
    `\nDone. published=${summary.published} updated=${summary.updated} skipped=${summary.skipped} failed=${summary.failed}${dryRun ? ` dry-run=${summary.dryRun}` : ""}`,
  );
  if (summary.failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
