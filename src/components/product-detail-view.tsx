"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { IngredientEntry, ProductDetail, ProductSummary } from "@/lib/types";
import { CLAIM_STATUS_META, EVIDENCE_META, SOURCE_TYPE_LABELS } from "@/lib/vocab";
import { formatDate, formatSize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ProductImage } from "@/components/product-image";
import { toPackProduct } from "@/components/product-pack";
import { ProductCard } from "@/components/product-card";
import { useCompare } from "@/components/compare-context";

type IngredientTabKey = "uv" | "supporting";

function IngredientRow({
  entry,
  position,
  onSelect,
}: {
  entry: IngredientEntry;
  position: number;
  onSelect: (entry: IngredientEntry) => void;
}) {
  const ing = entry.ingredient;
  const evShort = EVIDENCE_META[ing.evidenceLevel].label.split(" ")[0];
  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      className="flex w-full items-center justify-between gap-2 border border-[#0A0A0A] bg-white px-3.5 py-2.5 text-left transition-colors hover:bg-[#EBF5FF]"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="w-5 shrink-0 font-mono text-[11px] text-neutral-400">
          {String(position).padStart(2, "0")}
        </span>
        <span className="truncate text-sm font-bold text-[#0A0A0A]">{ing.commonName}</span>
        <span className="hidden shrink-0 border border-[#0A0A0A]/30 bg-[#EBF5FF]/50 px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#0A0A0A] sm:inline-block">
          {ing.role}
        </span>
      </div>
      <span className="shrink-0 whitespace-nowrap border border-[#0A0A0A] bg-white px-2 py-0.5 font-mono text-[10px] uppercase text-[#0A0A0A]">
        {evShort} →
      </span>
    </button>
  );
}

export function ProductDetailView({
  product,
  related,
}: {
  product: ProductDetail;
  related: ProductSummary[];
}) {
  const [ingredientTab, setIngredientTab] = useState<IngredientTabKey>("uv");
  const [activeIngredient, setActiveIngredient] = useState<IngredientEntry | null>(null);
  const { has, toggle } = useCompare();
  const inCmp = has(product.slug);

  useEffect(() => {
    if (!activeIngredient) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveIngredient(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIngredient]);

  const filterMixLabel =
    product.filterProfile.mineral > 0 && product.filterProfile.chemical > 0
      ? "Hybrid"
      : product.filterProfile.mineral > 0
        ? "Mineral"
        : product.filterProfile.chemical > 0
          ? "Chemical"
          : "UV Mix";

  const statusPill =
    product.verificationStatus === "cross_checked_with_conflicts"
      ? "Sources disagree"
      : product.verificationStatus === "official_with_notes"
        ? "Official list · notes"
        : "Official list";

  const { uvFilterEntries, supportingEntries } = useMemo(() => {
    const uv: Array<{ entry: IngredientEntry; position: number }> = [];
    const supporting: Array<{ entry: IngredientEntry; position: number }> = [];
    for (const group of product.groups) {
      for (const entry of group.entries) {
        if (entry.ingredient.flags.includes("uv_filter")) {
          uv.push({ entry, position: group.position });
        } else {
          supporting.push({ entry, position: group.position });
        }
      }
    }
    return { uvFilterEntries: uv, supportingEntries: supporting };
  }, [product.groups]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/products"
          className="flex items-center gap-1.5 text-sm font-medium text-[#0A0A0A] hover:text-[#0284C7]"
        >
          ← Back to all sunscreens
        </Link>
        <button
          type="button"
          onClick={() => toggle(product.slug)}
          className={cn(
            "rounded-sm px-4 py-1.5 font-mono text-xs uppercase",
            inCmp ? "btn-3d bg-[#0284C7] text-white" : "btn-3d-light",
          )}
        >
          {inCmp ? "✓ In Compare" : "+ Add to compare"}
        </button>
      </div>

      {/* Compact Split-Screen */}
      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
        {/* Left Sticky Product Showcase */}
        <div className="space-y-4 lg:sticky lg:top-24 lg:col-span-5">
          <div className="card-3d bg-white p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="border border-[#0A0A0A] bg-[#EBF5FF] px-2 py-0.5 font-mono text-[10px] uppercase text-[#0A0A0A]">
                {statusPill}
              </span>
              <span className="bg-[#0A0A0A] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                {product.spf} {product.pa}
              </span>
            </div>

            <div className="flex aspect-[4/5] max-h-[380px] w-full items-center justify-center overflow-hidden border-[1.5px] border-[#0A0A0A] bg-[#F8FAFC] p-6">
              <ProductImage
                src={product.imageUrl}
                alt={`${product.brandName} ${product.shortName}`}
                pack={toPackProduct(product)}
                packSize="lg"
                loading="eager"
                fetchPriority="high"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="border border-[#0A0A0A] bg-white p-2">
                <div className="font-mono text-[9px] uppercase text-neutral-500">Pack</div>
                <div className="mt-0.5 text-xs font-bold text-[#0A0A0A]">
                  {formatSize(product.sizeValue, product.sizeUnit)}
                </div>
              </div>
              <div className="border border-[#0A0A0A] bg-white p-2">
                <div className="font-mono text-[9px] uppercase text-neutral-500">Filter Mix</div>
                <div className="mt-0.5 text-xs font-bold text-[#0A0A0A]">{filterMixLabel}</div>
              </div>
              <div className="border border-[#0A0A0A] bg-white p-2">
                <div className="font-mono text-[9px] uppercase text-neutral-500">Fragrance</div>
                <div className="mt-0.5 text-xs font-bold text-[#0A0A0A]">
                  {product.evidence.hasFragrance ? "Listed" : "None"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Tabbed Hub Immediately Above the Fold */}
        <div className="space-y-4 lg:col-span-7">
          <div>
            <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#0284C7]">
              {product.brandName}
            </div>
            <h1 className="mt-0.5 text-3xl font-bold tracking-tight text-[#0A0A0A] sm:text-4xl">
              {product.shortName}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">{product.description}</p>
          </div>

          {/* UV Filters & Supporting Ingredients */}
          <div className="border-[1.5px] border-[#0A0A0A] bg-white shadow-[5px_5px_0px_#0A0A0A]">
            <div className="flex flex-wrap gap-2 border-b-[1.5px] border-[#0A0A0A] bg-[#EBF5FF]/40 p-3">
              {(
                [
                  { id: "uv", label: `UV Filters (${uvFilterEntries.length})` },
                  { id: "supporting", label: `Supporting Ingredients (${supportingEntries.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setIngredientTab(tab.id)}
                  className={cn(
                    "border-[1.5px] border-[#0A0A0A] px-3.5 py-2 font-mono text-xs uppercase transition-colors",
                    ingredientTab === tab.id
                      ? "bg-[#0A0A0A] text-white"
                      : "bg-white text-[#0A0A0A] hover:bg-[#EBF5FF]",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="compact-scroll max-h-[520px] overflow-y-auto p-4 sm:p-5">
              {ingredientTab === "uv" ? (
                <div className="space-y-2">
                  <p className="mb-3 text-xs text-neutral-500">
                    Active UV filters in label order (number shows position on the pack). Click any
                    row to open the <strong>Ingredient Spotlight Slider</strong>.
                  </p>
                  {uvFilterEntries.length > 0 ? (
                    <div className="space-y-1.5">
                      {uvFilterEntries.map(({ entry, position }) => (
                        <IngredientRow
                          key={`uv-${position}-${entry.subPosition}-${entry.ingredient.slug}`}
                          entry={entry}
                          position={position}
                          onSelect={setActiveIngredient}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="border border-[#0A0A0A]/30 p-4 text-xs text-neutral-600">
                      No UV filters were flagged in this declared ingredient list.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="mb-3 text-xs text-neutral-500">
                    Supporting ingredients (base, humectants, actives, stabilisers) in label order.
                    Click any row to open the <strong>Ingredient Spotlight Slider</strong>.
                  </p>
                  {supportingEntries.length > 0 ? (
                    <div className="space-y-1.5">
                      {supportingEntries.map(({ entry, position }) => (
                        <IngredientRow
                          key={`sup-${position}-${entry.subPosition}-${entry.ingredient.slug}`}
                          entry={entry}
                          position={position}
                          onSelect={setActiveIngredient}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="border border-[#0A0A0A]/30 p-4 text-xs text-neutral-600">
                      No supporting ingredients listed for this product.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Row Below Image: Claim Check + Formula Snapshot & Paper Trail */}
      <div className="mt-8 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        {/* Claim Check */}
        <section className="flex h-full flex-col border-[1.5px] border-[#0A0A0A] bg-white shadow-[5px_5px_0px_#0A0A0A]">
          <div className="flex items-center justify-between border-b-[1.5px] border-[#0A0A0A] bg-[#EBF5FF]/40 px-4 py-3 sm:px-5">
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#0A0A0A]">
              Claim Check
            </h2>
            <span className="font-mono text-[10px] uppercase text-neutral-600">
              {product.claims.length} {product.claims.length === 1 ? "claim" : "claims"}
            </span>
          </div>
          <div className="flex-1 space-y-3 p-4 sm:p-5">
            {product.claims.length > 0 ? (
              product.claims.map((claim) => (
                <div key={claim.id} className="border-[1.5px] border-[#0A0A0A] bg-white p-4">
                  <div className="mb-1.5 flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-bold text-[#0A0A0A]">
                      &ldquo;{claim.claimText}&rdquo;
                    </p>
                    <span className="border border-[#0A0A0A] bg-[#EBF5FF] px-2 py-0.5 font-mono text-[10px] uppercase text-[#0A0A0A]">
                      {CLAIM_STATUS_META[claim.status].label}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-neutral-600">{claim.detail}</p>
                </div>
              ))
            ) : (
              <p className="border border-[#0A0A0A]/30 p-4 text-xs text-neutral-600">
                No claims have been captured for this product yet.
              </p>
            )}
          </div>
        </section>

        {/* Formula Snapshot & Paper Trail */}
        <section className="flex h-full flex-col border-[1.5px] border-[#0A0A0A] bg-white shadow-[5px_5px_0px_#0A0A0A]">
          <div className="border-b-[1.5px] border-[#0A0A0A] bg-[#EBF5FF]/40 px-4 py-3 sm:px-5">
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#0A0A0A]">
              Formula Snapshot &amp; Paper Trail
            </h2>
          </div>
          <div className="flex-1 space-y-4 p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="border border-[#0A0A0A] bg-[#EBF5FF]/40 p-3.5">
                <strong>Filter Mix:</strong> {product.filterProfile.total} filters ·{" "}
                {product.filterProfile.newGen} new-gen / {product.filterProfile.oldGen} older-gen
              </div>
              <div className="border border-[#0A0A0A] bg-white p-3.5">
                <strong>Pregnancy Note:</strong>{" "}
                {product.evidence.hasPregnancyNote ? "Ask a doctor first" : "No flagged filters"}
              </div>
              <div className="border border-[#0A0A0A] bg-white p-3.5">
                <strong>Best For:</strong> {product.bestFor}
              </div>
              <div className="border border-[#0A0A0A] bg-white p-3.5">
                <strong>Think Twice If:</strong> {product.notIdealFor}
              </div>
            </div>

            <div className="border border-[#0A0A0A]/30 bg-white p-3.5 text-xs leading-relaxed text-neutral-600">
              <div className="mb-1 font-mono text-[10px] font-bold uppercase text-[#0284C7]">
                Paper trail
              </div>
              <p>
                Captured from{" "}
                <a
                  href={product.ingredientSourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-bold text-[#0A0A0A] underline hover:text-[#0284C7]"
                >
                  {product.ingredientSourceTitle}
                </a>{" "}
                on {formatDate(product.ingredientsCheckedOn)}. Always verify the physical pack in
                your hand.
              </p>
              {product.sourceNotes ? (
                <p className="mt-2 text-neutral-700">{product.sourceNotes}</p>
              ) : null}
            </div>

            {product.sources.length > 0 ? (
              <div className="space-y-2">
                {product.sources.map((src) => (
                  <div
                    key={src.id}
                    className="flex flex-wrap items-center justify-between gap-2 border border-[#0A0A0A]/20 px-3 py-2 text-xs"
                  >
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="font-bold text-[#0A0A0A] hover:text-[#0284C7]"
                    >
                      {src.title} ↗
                    </a>
                    <span className="font-mono text-[10px] uppercase text-neutral-500">
                      {SOURCE_TYPE_LABELS[src.sourceType]} · {formatDate(src.accessedOn)}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      </div>

      {/* Similar Sunscreens */}
      {related.length > 0 ? (
        <section className="mt-14 border-t-[1.5px] border-[#0A0A0A] pt-10">
          <h3 className="mb-5 text-xl font-bold tracking-tight text-[#0A0A0A]">
            Similar sunscreens
          </h3>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {related.map((item) => (
              <ProductCard key={item.slug} product={item} />
            ))}
          </div>
        </section>
      ) : null}

      {/* Ingredient Spotlight Slider (Desktop Right Drawer / Mobile Bottom Sheet) */}
      {activeIngredient ? (
        <>
          <div
            onClick={() => setActiveIngredient(null)}
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]"
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={activeIngredient.ingredient.commonName}
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[82vh] w-full flex-col rounded-t-lg border-t-[1.5px] border-[#0A0A0A] bg-white shadow-[0_-8px_0_rgba(10,10,10,0.08)] md:inset-y-0 md:left-auto md:right-0 md:h-full md:max-h-none md:max-w-md md:rounded-none md:border-l-[1.5px] md:border-t-0 md:shadow-[-8px_0_0_rgba(10,10,10,0.08)]"
          >
            <div className="flex items-center justify-between border-b-[1.5px] border-[#0A0A0A] bg-[#EBF5FF]/40 px-6 py-4">
              <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0284C7]">
                Ingredient Spotlight
              </span>
              <button
                type="button"
                onClick={() => setActiveIngredient(null)}
                aria-label="Close ingredient spotlight"
                className="flex h-8 w-8 items-center justify-center border border-[#0A0A0A] bg-white text-lg leading-none transition-colors hover:bg-[#0A0A0A] hover:text-white"
              >
                ×
              </button>
            </div>

            <div className="compact-scroll flex-1 space-y-5 overflow-y-auto p-6">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[#0A0A0A]">
                  {activeIngredient.ingredient.commonName}
                </h2>
                <div className="mt-0.5 font-mono text-xs text-neutral-500">
                  INCI: {activeIngredient.ingredient.inciName}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="border border-[#0A0A0A] bg-[#EBF5FF] px-2 py-0.5 font-mono text-[10px] uppercase text-[#0A0A0A]">
                    {activeIngredient.ingredient.role}
                  </span>
                  <span className="border border-[#0A0A0A] bg-[#0A0A0A] px-2 py-0.5 font-mono text-[10px] uppercase text-white">
                    {EVIDENCE_META[activeIngredient.ingredient.evidenceLevel].label}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="mb-1 font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                  What it is
                </h3>
                <p className="text-sm leading-relaxed text-neutral-800">
                  {activeIngredient.ingredient.whatItIs}
                </p>
              </div>

              <div>
                <h3 className="mb-1 font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                  What it does for skin
                </h3>
                <p className="text-sm leading-relaxed text-neutral-800">
                  {activeIngredient.ingredient.benefits}
                </p>
              </div>

              <div className="border-[1.5px] border-[#0A0A0A] bg-[#EBF5FF]/50 p-4">
                <div className="mb-1 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-[#0A0A0A]">
                  <span>⚠</span> Watch-outs
                </div>
                <p className="text-xs leading-relaxed text-neutral-800">
                  {activeIngredient.ingredient.watchOuts}
                </p>
              </div>

              <div>
                <h3 className="mb-1 font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                  Best for
                </h3>
                <p className="text-sm leading-relaxed text-neutral-800">
                  {activeIngredient.ingredient.bestFor}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t-[1.5px] border-[#0A0A0A] bg-white px-6 py-4">
              <Link
                href={`/ingredients/${activeIngredient.ingredient.slug}`}
                onClick={() => setActiveIngredient(null)}
                className="text-xs font-bold text-[#0A0A0A] hover:text-[#0284C7]"
              >
                Open full ingredient page →
              </Link>
              <button
                type="button"
                onClick={() => setActiveIngredient(null)}
                className="btn-3d rounded-full px-5 py-2 font-mono text-xs uppercase"
              >
                Done
              </button>
            </div>
          </aside>
        </>
      ) : null}
    </div>
  );
}
