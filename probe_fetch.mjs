const urls = [
  "https://thedeconstruct.in/products/gel-sunscreen-for-oily-skin.json",
  "https://www.dotandkey.com/products/strawberry-dew-tinted-sunscreen-spf-50-pa.json",
  "https://foxtale.in/products/50-glow-sunscreen.json",
  "https://plumgoodness.com/products/plum-2-niacinamide-rice-water-spf-50-pa-sunscreen-reduces-blemishes-brightens-skin-protects-from-uva-uvb-rays-fragrance-free-all-skin-types-100-vegan.json",
  "https://www.mywishcare.com/products/niacinamide-oil-balance-fluid-spf-50-sunscreen.json",
];
for (const u of urls) {
  try {
    const res = await fetch(u, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
        Accept: "application/json",
      },
    });
    console.log("\n==", u.slice(0, 80), res.status, res.headers.get("content-type"));
    if (res.ok) {
      const j = await res.json();
      const p = j.product;
      console.log("  title:", p.title, "| vendor:", p.vendor, "| type:", p.product_type, "| tags:", (p.tags || []).slice(0, 8).join(","));
      const v = p.variants?.[0] || {};
      console.log("  variant0:", v.title, "| price:", v.price, "| compare_at:", v.compare_at_price);
      const body = p.body_html || "";
      const text = body.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
      const idx = text.toLowerCase().indexOf("ingredient");
      console.log("  body len:", body.length, "| ingredient idx:", idx);
      if (idx >= 0) console.log("  snippet:", text.slice(Math.max(0, idx - 60), idx + 420));
      const html = (p.body_html || "");
      const m = html.match(/(?:ingredients?|inci|composition)[\s\S]{0,60}?<\/(?:p|div|li|h[1-6])>/i);
      console.log("  first ingredient html block:", m ? m[0].replace(/\s+/g, " ").slice(0, 300) : "NONE");
    }
  } catch (e) {
    console.log(u.slice(0, 80), "ERR", e.message);
  }
}
