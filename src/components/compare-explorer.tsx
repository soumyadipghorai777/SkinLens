"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { CompareSnapshot } from "@/lib/types";
import { ProductImage } from "@/components/product-image";
import { toPackProduct } from "@/components/product-pack";
import { useCompare } from "@/components/compare-context";

const PRESETS: Array<{ label: string; slugs: string[] }> = [
  {
    label: "Mineral vs chemical vs hybrid",
    slugs: [
      "minimalist-multi-vitamin-sunscreen",
      "deconstruct-gel-sunscreen",
      "dot-key-strawberry-dew-tinted-sunscreen",
    ],
  },
  {
    label: "Oily & acne-prone trio",
    slugs: [
      "requil-ultra-matte-dry-touch-sunscreen",
      "derma-co-hyaluronic-sunscreen-aqua-gel",
      "wishcare-oil-balance-fluid-sunscreen",
    ],
  },
  {
    label: "Tinted vs sheer",
    slugs: [
      "dot-key-strawberry-dew-tinted-sunscreen",
      "foxtale-glow-sunscreen",
      "aqualogica-glow-plus-dewy-sunscreen",
    ],
  },
];

export function CompareExplorer({
  products,
  initialSlugs,
}: {
  products: CompareSnapshot[];
  initialSlugs: string[];
}) {
  const { setSlugs: syncContext } = useCompare();
  const validSet = useMemo(() => new Set(products.map((p) => p.slug)), [products]);

  const [slots, setSlots] = useState<[string, string, string]>(() => {
    const fallback = products.map((p) => p.slug);
    return [
      initialSlugs[0] && validSet.has(initialSlugs[0]) ? initialSlugs[0] : (fallback[0] ?? ""),
      initialSlugs[1] && validSet.has(initialSlugs[1]) ? initialSlugs[1] : (fallback[1] ?? ""),
      initialSlugs[2] && validSet.has(initialSlugs[2]) ? initialSlugs[2] : (fallback[2] ?? ""),
    ];
  });

  useEffect(() => {
    const active = slots.filter(Boolean);
    syncContext(active);
    const params = new URLSearchParams();
    if (active.length > 0) params.set("products", active.join(","));
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `/compare?${qs}` : "/compare");
  }, [slots, syncContext]);

  const selected = useMemo(
    () =>
      slots
        .map((slug) => products.find((p) => p.slug === slug))
        .filter((p): p is CompareSnapshot => Boolean(p)),
    [slots, products],
  );

  function setSlot(index: number, value: string) {
    setSlots((prev) => {
      const next: [string, string, string] = [...prev];
      next[index] = value;
      return next;
    });
  }

  function applyPreset(slugs: string[]) {
    const valid = slugs.filter((s) => validSet.has(s));
    const fallback = products.map((p) => p.slug);
    setSlots([
      valid[0] ?? fallback[0] ?? "",
      valid[1] ?? fallback[1] ?? "",
      valid[2] ?? fallback[2] ?? "",
    ]);
  }

  return (
    <div>
      {/* Header Band */}
      <section className="bg-dot-grid border-b-[1.5px] border-[#0A0A0A] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="font-mono text-xs uppercase tracking-widest text-[#0284C7]">
            Compare · Up to 3 sunscreens side by side
          </span>
          <h1 className="mt-1 text-4xl font-bold tracking-tight text-[#0A0A0A] sm:text-5xl">
            Two labels. Zero guesswork.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600 sm:text-base">
            Line up two or three sunscreens and let the declared formula do the talking.
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset.slugs)}
                className="btn-3d-light rounded-none px-3.5 py-2 font-mono text-xs"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <select
                key={index}
                value={slots[index]}
                onChange={(event) => setSlot(index, event.target.value)}
                aria-label={`Compare sunscreen slot ${index + 1}`}
                className="border-[1.5px] border-[#0A0A0A] bg-white px-3 py-2.5 text-sm font-medium text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
              >
                {index === 2 ? <option value="">— Empty slot —</option> : null}
                {products.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.brandName} — {p.shortName}
                  </option>
                ))}
              </select>
            ))}
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="overflow-x-auto">
          <table className="w-full border-[1.5px] border-[#0A0A0A] bg-white text-left shadow-[5px_5px_0px_#0A0A0A]">
            <thead>
              <tr className="border-b-[1.5px] border-[#0A0A0A] bg-[#EBF5FF]/50">
                <th className="sticky left-0 z-10 w-44 bg-[#EBF5FF] p-4 font-mono text-xs uppercase text-[#0A0A0A]">
                  Row
                </th>
                {selected.map((p) => (
                  <th key={p.slug} className="min-w-[220px] border-l border-[#0A0A0A] p-4">
                    <div className="font-mono text-[10px] uppercase text-neutral-500">
                      {p.brandName}
                    </div>
                    <div className="text-base font-bold text-[#0A0A0A]">{p.shortName}</div>
                    <div className="mt-3 flex aspect-[4/3] w-full items-center justify-center overflow-hidden border border-[#0A0A0A] bg-white p-3">
                      <ProductImage
                        src={p.imageUrl}
                        alt={`${p.brandName} ${p.shortName}`}
                        pack={toPackProduct(p)}
                        className="h-full w-full object-contain"
                      />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/15 text-xs">
              <tr>
                <td className="sticky left-0 z-10 bg-white p-4 font-mono uppercase text-neutral-500">
                  Source Check
                </td>
                {selected.map((p) => (
                  <td key={p.slug} className="border-l border-[#0A0A0A] p-4 font-medium">
                    {p.verificationStatus === "cross_checked_with_conflicts"
                      ? "⚠ Sources disagree"
                      : "Official list · notes"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="sticky left-0 z-10 bg-white p-4 font-mono uppercase text-neutral-500">
                  Filter System
                </td>
                {selected.map((p) => (
                  <td key={p.slug} className="border-l border-[#0A0A0A] p-4 font-bold">
                    {p.filterProfile.kindLabel} ({p.filterProfile.total} filters ·{" "}
                    {p.filterProfile.newGen} new-gen)
                  </td>
                ))}
              </tr>
              <tr>
                <td className="sticky left-0 z-10 bg-white p-4 font-mono uppercase text-neutral-500">
                  Fragrance
                </td>
                {selected.map((p) => (
                  <td key={p.slug} className="border-l border-[#0A0A0A] p-4">
                    {p.evidence.hasFragrance ? "⚠ Fragrance listed" : "✓ No fragrance listed"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="sticky left-0 z-10 bg-white p-4 font-mono uppercase text-neutral-500">
                  Pregnancy Note
                </td>
                {selected.map((p) => (
                  <td key={p.slug} className="border-l border-[#0A0A0A] p-4">
                    {p.evidence.hasPregnancyNote
                      ? "⚠ Ask a doctor first"
                      : "✓ No flagged filters"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="sticky left-0 z-10 bg-white p-4 font-mono uppercase text-neutral-500">
                  Claim Check
                </td>
                {selected.map((p) => (
                  <td key={p.slug} className="border-l border-[#0A0A0A] p-4 font-mono">
                    {p.claimCounts.supported} backed · {p.claimCounts.partly_supported} partly ·{" "}
                    {p.claimCounts.unverified} unverified · {p.claimCounts.caution} closer look
                  </td>
                ))}
              </tr>
              <tr>
                <td className="sticky left-0 z-10 bg-white p-4 font-mono uppercase text-neutral-500">
                  Best For
                </td>
                {selected.map((p) => (
                  <td key={p.slug} className="border-l border-[#0A0A0A] p-4">
                    {p.bestFor}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="sticky left-0 z-10 bg-white p-4 font-mono uppercase text-neutral-500">
                  Think Twice If
                </td>
                {selected.map((p) => (
                  <td key={p.slug} className="border-l border-[#0A0A0A] p-4">
                    {p.notIdealFor}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="sticky left-0 z-10 bg-white p-4 font-mono uppercase text-neutral-500">
                  Full Formula
                </td>
                {selected.map((p) => (
                  <td key={p.slug} className="border-l border-[#0A0A0A] p-4">
                    <Link
                      href={`/products/${p.slug}`}
                      className="font-bold text-[#0A0A0A] underline hover:text-[#0284C7]"
                    >
                      Open breakdown →
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
