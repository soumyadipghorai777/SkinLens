import { readFileSync } from "node:fs";

const env = {};
for (const line of readFileSync(".env.local", "utf-8").split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith("#") || !t.includes("=")) continue;
  const i = t.indexOf("=");
  env[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;

async function get(path) {
  const res = await fetch(`${url}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "count=exact" },
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, range: res.headers.get("content-range"), json };
}

const slug = process.argv[2] || "beminimalist-light-fluid-spf-50-broad-spectrum-pa-rating-water-amp-sweat-resista";
const p = await get(`products?select=*&slug=eq.${slug}`);
console.log(JSON.stringify(p.json, null, 2));
const pi = await get(`product_ingredients?product_id=eq.${p.json[0].id}&select=*`);
console.log("product_ingredients for it:", pi.range, pi.json);
const cl = await get(`claims?product_id=eq.${p.json[0].id}&select=*`);
console.log("claims for it:", cl.range);
const src = await get(`sources?product_id=eq.${p.json[0].id}&select=*`);
console.log("sources for it:", src.range);
const b = await get(`brands?select=*`);
console.log(JSON.stringify(b.json, null, 1));
