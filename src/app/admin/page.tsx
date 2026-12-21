"use client";

import { useEffect, useState, type FormEvent } from "react";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";

type Brand = { id: number; slug: string; name: string };
type Category = { id: number; slug: string; name: string };
type ProductRow = {
  id: number;
  slug: string;
  name: string;
  short_name: string;
  spf: string | null;
  pa: string | null;
  image_url: string | null;
  image_status: string;
  verification_status: string;
};

type Tab = "overview" | "product" | "ingredient";

export default function AdminPage() {
  const [token, setToken] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [tab, setTab] = useState<Tab>("overview");
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [ingredientCount, setIngredientCount] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Product form
  const [pSlug, setPSlug] = useState("");
  const [pName, setPName] = useState("");
  const [pShortName, setPShortName] = useState("");
  const [pBrandId, setPBrandId] = useState("");
  const [pCategoryId, setPCategoryId] = useState("");
  const [pSpf, setPSpf] = useState("SPF 50");
  const [pPa, setPPa] = useState("PA++++");
  const [pSizeValue, setPSizeValue] = useState("50");
  const [pMrp, setPMrp] = useState("");
  const [pFormat, setPFormat] = useState("Gel");
  const [pFinish, setPFinish] = useState("Matte");
  const [pDescription, setPDescription] = useState("");
  const [pSourceUrl, setPSourceUrl] = useState("");
  const [pSourceTitle, setPSourceTitle] = useState("Official product page");
  const [pImageUrl, setPImageUrl] = useState("");
  const [pSkinTypes, setPSkinTypes] = useState("oily|combination");
  const [pConcerns, setPConcerns] = useState("hydration|barrier_support");

  // Ingredient form
  const [iSlug, setISlug] = useState("");
  const [iInci, setIInci] = useState("");
  const [iCommon, setICommon] = useState("");
  const [iRole, setIRole] = useState("");
  const [iWhat, setIWhat] = useState("");
  const [iBenefits, setIBenefits] = useState("");
  const [iWatchOuts, setIWatchOuts] = useState("");
  const [iBestFor, setIBestFor] = useState("");
  const [iEvidence, setIEvidence] = useState("Good");
  const [iFlags, setIFlags] = useState("");

  async function loadDashboard() {
    const res = await fetch("/api/admin/products");
    if (!res.ok) return;
    const data = await res.json();
    setProducts(data.products ?? []);
    setBrands(data.brands ?? []);
    setCategories(data.categories ?? []);
    setIngredientCount(data.ingredientCount ?? 0);
    if (!pBrandId && data.brands?.[0]) setPBrandId(String(data.brands[0].id));
    if (!pCategoryId && data.categories?.[0]) setPCategoryId(String(data.categories[0].id));
  }

  useEffect(() => {
    const supabase = getBrowserSupabaseClient();
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setToken(data.session.access_token);
        setUserEmail(data.session.user.email ?? null);
      }
      setAuthLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setToken(session?.access_token ?? null);
      setUserEmail(session?.user.email ?? null);
    });
    // Defer the first dashboard fetch out of the synchronous effect body so the
    // auth subscription and initial render settle before state is populated.
    const timer = setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => {
      clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const supabase = getBrowserSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(error.message);
      return;
    }
    setToken(data.session.access_token);
    setUserEmail(data.session.user.email ?? null);
  }

  async function handleSignOut() {
    const supabase = getBrowserSupabaseClient();
    await supabase.auth.signOut();
    setToken(null);
    setUserEmail(null);
  }

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slug: pSlug,
          name: pName,
          short_name: pShortName,
          brand_id: Number(pBrandId),
          category_id: Number(pCategoryId),
          spf: pSpf,
          pa: pPa,
          size_value: pSizeValue ? Number(pSizeValue) : null,
          mrp_inr: pMrp ? Number(pMrp) : null,
          format: pFormat,
          finish: pFinish,
          description: pDescription,
          ingredient_source_title: pSourceTitle,
          ingredient_source_url: pSourceUrl,
          image_url: pImageUrl || null,
          skin_types: pSkinTypes,
          concerns: pConcerns,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add product");
      setStatusMsg(`Added product "${json.product.short_name}" (${json.product.slug})`);
      setPSlug("");
      setPName("");
      setPShortName("");
      setPDescription("");
      setPSourceUrl("");
      setPImageUrl("");
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error creating product");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateIngredient(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/ingredients", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slug: iSlug,
          inci_name: iInci,
          common_name: iCommon,
          role: iRole,
          what_it_is: iWhat,
          benefits: iBenefits,
          watch_outs: iWatchOuts,
          best_for: iBestFor,
          evidence_level: iEvidence,
          flags: iFlags,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add ingredient");
      setStatusMsg(`Added ingredient "${json.ingredient.common_name}" (${json.ingredient.slug})`);
      setISlug("");
      setIInci("");
      setICommon("");
      setIRole("");
      setIWhat("");
      setIBenefits("");
      setIWatchOuts("");
      setIBestFor("");
      setIFlags("");
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error creating ingredient");
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) {
    return (
      <div className="page-container py-16 text-sm text-muted">Loading admin panel…</div>
    );
  }

  if (!token) {
    return (
      <div className="page-container max-w-md py-16">
        <h1 className="font-display text-3xl font-semibold text-ink">SkinLens Admin</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Sign in with your Supabase Auth email &amp; password to add products and ingredients.
        </p>
        <form onSubmit={handleSignIn} className="mt-6 space-y-4 rounded-2xl border border-line bg-paper p-6">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-muted">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm text-ink outline-none focus:border-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-muted">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm text-ink outline-none focus:border-ink"
            />
          </div>
          {authError ? <p className="text-xs font-semibold text-warn">{authError}</p> : null}
          <button
            type="submit"
            className="w-full rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-paper transition-opacity hover:opacity-90"
          >
            Sign in
          </button>
        </form>
        <p className="mt-4 text-xs text-muted">
          Create your admin user in Supabase Dashboard → Authentication → Users → Add user.
        </p>
      </div>
    );
  }

  return (
    <div className="page-container py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">SkinLens Admin</h1>
          <p className="mt-1 text-xs text-muted">Signed in as {userEmail}</p>
        </div>
        <button
          onClick={handleSignOut}
          className="rounded-xl border border-line px-3.5 py-2 text-xs font-bold text-ink hover:bg-ink hover:text-paper"
        >
          Sign out
        </button>
      </div>

      {/* Stats */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Products" value={products.length} />
        <StatCard label="Brands" value={brands.length} />
        <StatCard label="Ingredients" value={ingredientCount} />
        <StatCard
          label="Published Images"
          value={products.filter((p) => p.image_status === "published").length}
        />
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {(
          [
            ["overview", "Overview"],
            ["product", "+ Add Product"],
            ["ingredient", "+ Add Ingredient"],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => {
              setTab(id);
              setStatusMsg(null);
              setErrorMsg(null);
            }}
            className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
              tab === id ? "bg-ink text-paper" : "bg-paper text-ink-soft ring-1 ring-line hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {statusMsg ? (
        <div className="mt-4 rounded-xl border border-moss/30 bg-moss-soft px-4 py-3 text-xs font-semibold text-[#245043]">
          {statusMsg}
        </div>
      ) : null}
      {errorMsg ? (
        <div className="mt-4 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-xs font-semibold text-warn">
          {errorMsg}
        </div>
      ) : null}

      {tab === "overview" ? (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-paper">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-[#faf8f3] text-[10px] font-extrabold uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">SPF / PA</th>
                <th className="px-4 py-3">Image</th>
                <th className="px-4 py-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-semibold text-ink">{p.short_name}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-muted">{p.slug}</td>
                  <td className="px-4 py-3 text-ink-soft">{[p.spf, p.pa].filter(Boolean).join(" ") || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`pill ${p.image_status === "published" ? "bg-moss-soft text-[#245043]" : "bg-warn-soft text-warn"}`}>
                      {p.image_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{p.verification_status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "product" ? (
        <form onSubmit={handleCreateProduct} className="mt-6 grid gap-4 rounded-2xl border border-line bg-paper p-6 sm:grid-cols-2">
          <Field label="Slug (kebab-case)*" value={pSlug} onChange={setPSlug} required placeholder="brand-product-sunscreen" />
          <Field label="Full Name*" value={pName} onChange={setPName} required placeholder="Brand Product Sunscreen SPF 50 PA++++" />
          <Field label="Short Name*" value={pShortName} onChange={setPShortName} required placeholder="Product SPF 50" />
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-muted">Brand*</label>
            <select value={pBrandId} onChange={(e) => setPBrandId(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink">
              {brands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-muted">Category*</label>
            <select value={pCategoryId} onChange={(e) => setPCategoryId(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink">
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <Field label="SPF" value={pSpf} onChange={setPSpf} />
          <Field label="PA Rating" value={pPa} onChange={setPPa} />
          <Field label="Size (g/ml)" value={pSizeValue} onChange={setPSizeValue} />
          <Field label="MRP (INR)" value={pMrp} onChange={setPMrp} placeholder="499" />
          <Field label="Format" value={pFormat} onChange={setPFormat} />
          <Field label="Finish" value={pFinish} onChange={setPFinish} />
          <Field label="Skin Types (pipe-separated)" value={pSkinTypes} onChange={setPSkinTypes} />
          <Field label="Concerns (pipe-separated)" value={pConcerns} onChange={setPConcerns} />
          <Field label="Ingredient Source Title*" value={pSourceTitle} onChange={setPSourceTitle} required />
          <Field label="Ingredient Source URL*" value={pSourceUrl} onChange={setPSourceUrl} required placeholder="https://..." />
          <Field label="Image URL (optional — leave blank to auto-fetch)" value={pImageUrl} onChange={setPImageUrl} placeholder="https://..." />
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-muted">Description*</label>
            <textarea
              required
              rows={3}
              value={pDescription}
              onChange={(e) => setPDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm text-ink outline-none focus:border-ink"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-ink px-5 py-2.5 text-sm font-bold text-paper transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Saving…" : "Save Product to Supabase"}
            </button>
          </div>
        </form>
      ) : null}

      {tab === "ingredient" ? (
        <form onSubmit={handleCreateIngredient} className="mt-6 grid gap-4 rounded-2xl border border-line bg-paper p-6 sm:grid-cols-2">
          <Field label="Slug (kebab-case)*" value={iSlug} onChange={setISlug} required placeholder="niacinamide" />
          <Field label="INCI Name*" value={iInci} onChange={setIInci} required placeholder="Niacinamide" />
          <Field label="Common Name*" value={iCommon} onChange={setICommon} required placeholder="Vitamin B3 (Niacinamide)" />
          <Field label="Role*" value={iRole} onChange={setIRole} required placeholder="Barrier support & brightening" />
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-muted">Evidence Level*</label>
            <select value={iEvidence} onChange={(e) => setIEvidence(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink">
              <option value="Strong">Strong</option>
              <option value="Good">Good</option>
              <option value="Limited">Limited</option>
              <option value="Minimal">Minimal</option>
            </select>
          </div>
          <Field label="Flags (pipe-separated)" value={iFlags} onChange={setIFlags} placeholder="brightening|barrier_support" />
          <Field label="What it is*" value={iWhat} onChange={setIWhat} required />
          <Field label="Benefits*" value={iBenefits} onChange={setIBenefits} required />
          <Field label="Watch-outs*" value={iWatchOuts} onChange={setIWatchOuts} required />
          <Field label="Best for*" value={iBestFor} onChange={setIBestFor} required />
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-ink px-5 py-2.5 text-sm font-bold text-paper transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? "Saving…" : "Save Ingredient to Supabase"}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-line bg-paper p-4">
      <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold text-ink">{value}</p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-wider text-muted">{label}</label>
      <input
        type="text"
        required={required}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm text-ink outline-none focus:border-ink"
      />
    </div>
  );
}
