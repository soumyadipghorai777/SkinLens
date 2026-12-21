import { readFileSync } from "node:fs";
import {
  cleanText,
  decodeHtmlEntities,
  extractInciFromHtml,
  ingredientMatchKeys,
  normalizeInciName,
  parseInciList,
  slugify,
  truncateAtWord,
} from "./scripts/lib/sunscreen-parse";

function assert(cond: unknown, msg: string) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exitCode = 1;
  } else {
    console.log("ok  :", msg);
  }
}

// 1. Entities + titles
assert(decodeHtmlEntities("Water &amp; Sweat &#8211; SPF 50&deg;") === "Water & Sweat – SPF 50°", "decode numeric + named entities");
assert(cleanText("Light Fluid SPF 50 &amp;amp; Sweat") === "Light Fluid SPF 50 & Sweat", "double-encoded entity cleanup");
assert(slugify("Minimalist Light Fluid SPF 50 | Minimalist", 35) === "minimalist-light-fluid-spf-50", "slug truncates at boundary");
assert(slugify("Minimalist Light Fluid SPF 50", 40) === "minimalist-light-fluid-spf-50", "slug shorter than max");
assert(truncateAtWord("A lightweight daily lotion built around four UV filters", 30).endsWith("…"), "truncateAtWord adds ellipsis");

// 2. Shopify body_html with a heading paragraph
const html1 = `<div>
  <p><strong>Benefits:</strong> Broad spectrum protection.</p>
  <p><strong>Ingredients:</strong> Aqua, Octocrylene, Diisopropyl Adipate, Niacinamide, Titanium Dioxide (CI 77891), Parfum.</p>
  <p><strong>How to use:</strong> Apply 15 minutes before sun exposure.</p>
  <p>MRP Rs 499.</p>
</div>`;
const inci1 = extractInciFromHtml(html1);
console.log("  extracted 1:", inci1);
assert(inci1 && inci1.startsWith("Aqua, Octocrylene"), "extracts INCI after heading");
assert(inci1 && !/How to use|MRP/i.test(inci1), "stops before how-to-use / MRP");
const parsed1 = parseInciList(inci1!);
console.log("  parsed 1:", parsed1);
assert(parsed1.length === 6 && parsed1[4] === "Titanium Dioxide (CI 77891)", "splits INCI into 6 entries, keeps parentheses");

// 3. Bullet-list INCI
const html2 = `<h3>Full Ingredients</h3><ul><li>Aqua</li><li>Glycerin</li><li>Niacinamide</li><li>Dimethicone</li><li>Phenoxyethanol</li><li>Tocopherol</li></ul><h3>Caution</h3><p>For external use only.</p>`;
const inci2 = extractInciFromHtml(html2);
console.log("  extracted 2:", inci2);
assert(inci2 && parseInciList(inci2).length === 6, "joins line-by-line INCI lists");

// 4. No INCI on page
const html3 = `<div><h1>Glow Sunscreen SPF 50</h1><p>A lightweight sunscreen for daily use.</p><p>How to use: apply generously.</p></div>`;
assert(extractInciFromHtml(html3) === null, "returns null when no INCI is present");

// 5. parseInciList on all archived raw INCI strings + dictionary match rate
type IngredientRow = { slug: string; inci_name: string; common_name: string };
const csvLines = readFileSync("data/csv/ingredients.csv", "utf-8")
  .replace(/^\uFEFF/, "")
  .split(/\r?\n/)
  .filter(Boolean);
const header = csvLines[0].split(",");
const idxSlug = header.indexOf("slug");
const idxInci = header.indexOf("inci_name");
const idxCommon = header.indexOf("common_name");
function parseCsvRow(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else inQ = !inQ;
    } else if (ch === "," && !inQ) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}
const index = new Map<string, IngredientRow>();
for (const line of csvLines.slice(1)) {
  const cols = parseCsvRow(line);
  const row = { slug: cols[idxSlug], inci_name: cols[idxInci], common_name: cols[idxCommon] };
  for (const key of [...ingredientMatchKeys(row.inci_name), ...ingredientMatchKeys(row.common_name)]) {
    if (!index.has(key)) index.set(key, row);
  }
}

const raw = JSON.parse(readFileSync("research/raw-incis.json", "utf-8")).products as Record<
  string,
  { sourceTitle: string; sourceUrl: string; rawInci: string }
>;
let total = 0;
let matched = 0;
const unmatched = new Set<string>();
for (const [slug, info] of Object.entries(raw)) {
  const entries = parseInciList(info.rawInci);
  let localMatched = 0;
  for (const name of entries) {
    total++;
    const keys = ingredientMatchKeys(name);
    const hit = keys.map((k) => index.get(k)).find(Boolean);
    if (hit) {
      matched++;
      localMatched++;
    } else {
      unmatched.add(name);
    }
  }
  console.log(`  ${slug}: ${entries.length} parsed, ${localMatched} matched to dictionary`);
}
console.log(`  total parsed=${total} matched=${matched} (${((matched / total) * 100).toFixed(1)}%)`);
console.log("  unmatched sample:", [...unmatched].slice(0, 25));
assert(matched / total > 0.9, "dictionary match rate above 90% on the 15 archived lists");

// 6. normalize keys behave
assert(normalizeInciName("Aqua/Water") === "aqua water", "normalize slash");
assert(ingredientMatchKeys("Water").includes("aqua"), "water aliases to aqua");
assert(ingredientMatchKeys("Titanium Dioxide (CI 77891)").includes("titanium dioxide"), "strips parenthetical for match");
