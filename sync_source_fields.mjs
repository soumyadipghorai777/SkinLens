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
const raw = JSON.parse(readFileSync("research/raw-incis.json", "utf-8")).products;

for (const [slug, info] of Object.entries(raw)) {
  const res = await fetch(`${url}/rest/v1/products?slug=eq.${encodeURIComponent(slug)}`, {
    method: "PATCH",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      ingredient_source_title: info.sourceTitle,
      ingredient_source_url: info.sourceUrl,
    }),
  });
  const json = await res.json();
  console.log(slug, res.status, Array.isArray(json) ? `${json.length} row(s) updated` : JSON.stringify(json).slice(0, 120));
}
