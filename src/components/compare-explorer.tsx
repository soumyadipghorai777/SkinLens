"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  ChevronDown,
  GitCompareArrows,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import type { CompareIngredient, CompareSnapshot } from "@/lib/types";
import { CLAIM_STATUSES, SKIN_TYPE_LABELS, type VerificationStatus } from "@/lib/vocab";
import { formatDate, formatInr, formatSize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ClaimStatusBadge, VerificationPill } from "./badges";
import { ClaimDots } from "./product-card";
import { ProductPack } from "./product-pack";

const PRESETS: Array<{ label: string; slugs: string[] }> = [
  {
    label: "Mineral vs chemical vs hybrid",
    slugs: [
      "la-shield-fisico-sunscreen",
      "deconstruct-gel-sunscreen",
      "minimalist-multi-vitamin-sunscreen",
    ],
  },
  {
    label: "Oily & acne-prone trio",
    slugs: [
      "requil-ultra-matte-dry-touch-sunscreen",
      "deconstruct-gel-sunscreen",
      "wishcare-niacinamide-oil-balance-sunscreen",
    ],
  },
  {
    label: "Tinted vs sheer",
    slugs: [
      "dot-key-strawberry-dew-tinted-sunscreen",
      "dot-key-watermelon-cooling-sunscreen",
      "neutrogena-ultra-sheer-dry-touch-sunscreen",
    ],
  },
];

function verificationNote(status: VerificationStatus): string {
  if (status === "cross_checked_with_conflicts") {
    return "Sources disagree — treat this list as provisional and check your pack.";
  }
  if (status === "official_with_notes") {
    return "From the brand's official page, with a version or disclosure note.";
  }
  return "Full INCI published on the brand's own page.";
}

export function CompareExplorer({
  products,
  initialSlugs,
}: {
  products: CompareSnapshot[];
  initialSlugs: string[];
}) {
  const pathname = usePathname();
  const bySlug = new Map(products.map((product) => [product.slug, product]));

  const [slots, setSlots] = useState<Array<string | null>>(() => {
    const valid = initialSlugs
      .filter((slug) => bySlug.has(slug))
      .filter((slug, index, list) => list.indexOf(slug) === index)
      .slice(0, 3);
    return [valid[0] ?? null, valid[1] ?? null, valid[2] ?? null];
  });

  const selected = slots.filter((slug): slug is string => Boolean(slug));
  const selectedKey = selected.join(",");
  const selectedProducts = selected
    .map((slug) => bySlug.get(slug))
    .filter((product): product is CompareSnapshot => Boolean(product));

  // Keep the comparison shareable without a server round-trip. Slugs are
  // URL-safe, so write the comma-separated list without percent-encoding it.
  useEffect(() => {
    window.history.replaceState(null, "", `${pathname}?products=${selectedKey}`);
  }, [selectedKey, pathname]);

  function setSlot(index: number, slug: string | null) {
    setSlots((previous) => previous.map((value, i) => (i === index ? slug : value)));
  }

  function applyPreset(slugs: string[]) {
    const onlyValid = slugs.filter((slug) => bySlug.has(slug)).slice(0, 3);
    setSlots([onlyValid[0] ?? null, onlyValid[1] ?? null, onlyValid[2] ?? null]);
  }

  // Shared / unique ingredient math for the current selection.
  const ingredientSets = new Map<string, Set<string>>(
    selectedProducts.map((product) => [
      product.slug,
      new Set(product.ingredients.map((ingredient) => ingredient.slug)),
    ]),
  );

  const commonAll: CompareIngredient[] = [];
  if (selectedProducts.length >= 2) {
    const [first, ...rest] = selectedProducts;
    for (const ingredient of first.ingredients) {
      if (rest.every((product) => ingredientSets.get(product.slug)?.has(ingredient.slug))) {
        commonAll.push(ingredient);
      }
    }
  }

  function sharedAndUnique(product: CompareSnapshot): {
    shared: CompareIngredient[];
    unique: CompareIngredient[];
  } {
    const others = selectedProducts.filter((item) => item.slug !== product.slug);
    return {
      shared: product.ingredients.filter((ingredient) =>
        others.some((other) => ingredientSets.get(other.slug)?.has(ingredient.slug)),
      ),
      unique: product.ingredients.filter(
        (ingredient) =>
          !others.some((other) => ingredientSets.get(other.slug)?.has(ingredient.slug)),
      ),
    };
  }

  return (
    <div>
      {/* Builder */}
      <section
        aria-label="Choose sunscreens to compare"
        className="rounded-[2rem] border border-line bg-paper p-4 shadow-[0_20px_50px_-44px_rgba(22,37,31,0.4)] sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Build your comparison</p>
            <h2 className="mt-2 font-display text-[1.7rem] font-semibold leading-[1.12] text-ink">
              Pick two or three sunscreens
            </h2>
            <p className="mt-1.5 text-[13px] leading-6 text-ink-soft">
              Filters, fragrance flags, pregnancy notes, shared ingredients and claim checks — all
              counted from the declared labels.
            </p>
          </div>

          <div className="shrink-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
              Or try a ready-made matchup
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESETS.map((preset) => {
                const active = preset.slugs.join(",") === selectedKey;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyPreset(preset.slugs)}
                    className={cn(
                      "rounded-full border px-3.5 py-2 text-[11.5px] font-bold leading-none transition-all active:scale-[0.97]",
                      active
                        ? "border-ink bg-ink text-paper"
                        : "border-line bg-paper text-ink-soft hover:border-line-strong hover:bg-white hover:text-ink",
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {slots.map((slug, index) => {
            const takenElsewhere = new Set(
              slots.filter((value, i) => i !== index && value !== null),
            );
            return (
              <div
                key={index}
                className={cn(
                  "rounded-2xl border p-3 transition-colors",
                  slug ? "border-line bg-cream/55" : "border-dashed border-line-strong bg-cream/30",
                )}
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <label
                    htmlFor={`compare-slot-${index}`}
                    className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted"
                  >
                    Sunscreen {index + 1}
                    {index === 0 ? "" : " · optional"}
                  </label>
                  {slug ? (
                    <button
                      type="button"
                      onClick={() => setSlot(index, null)}
                      className="rounded-full px-2 py-0.5 text-[11px] font-extrabold text-muted transition-colors hover:bg-paper hover:text-ink"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>

                <div className="relative mt-2">
                  <select
                    id={`compare-slot-${index}`}
                    value={slug ?? ""}
                    onChange={(event) => setSlot(index, event.target.value || null)}
                    className="h-[48px] w-full appearance-none rounded-xl border border-line bg-paper pl-3.5 pr-9 text-[12.5px] font-bold text-ink transition-colors hover:border-line-strong focus:border-ink focus:outline-none"
                  >
                    <option value="">
                      {index === 0 ? "Choose a sunscreen…" : "Add another sunscreen…"}
                    </option>
                    {products.map((product) => (
                      <option
                        key={product.slug}
                        value={product.slug}
                        disabled={takenElsewhere.has(product.slug)}
                      >
                        {product.brandName} — {product.shortName}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {selectedProducts.length < 2 ? (
        <div className="mt-7 rounded-[2rem] border border-dashed border-line-strong bg-paper/70 px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-cream text-ink-soft">
            <GitCompareArrows className="h-6 w-6" />
          </div>
          <h2 className="mt-5 font-display text-[2rem] font-semibold leading-tight tracking-[-0.02em] text-ink">
            {selectedProducts.length === 0
              ? "Pick two sunscreens to start comparing"
              : "Add one more sunscreen to go side by side"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-soft">
            Choose from the menus above, or tap a ready-made matchup to load three formulas
            instantly — you can swap any of them out afterwards.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset.slugs)}
                className="rounded-full border border-line-strong bg-paper px-4 py-2.5 text-[12px] font-extrabold text-ink transition-colors hover:border-ink hover:bg-white"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Comparison table */}
          <section className="mt-9" aria-labelledby="compare-table-heading">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="eyebrow">Side by side</p>
                <h2
                  id="compare-table-heading"
                  className="mt-2 font-display text-[2.1rem] font-semibold leading-[1.08] text-ink sm:text-[2.5rem]"
                >
                  The formula, row by row
                </h2>
              </div>
              <p className="max-w-xs text-[11.5px] font-bold leading-5 text-muted sm:text-right">
                {selectedProducts.length} formulas compared · swipe the table sideways on a small
                screen
              </p>
            </div>

            <div className="mt-5 flex flex-col gap-2.5 rounded-2xl border border-line bg-paper/75 px-5 py-4 sm:flex-row sm:items-start sm:gap-4">
              <p className="shrink-0 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-muted sm:pt-1">
                In every selected formula ({commonAll.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {commonAll.length > 0 ? (
                  <>
                    {commonAll.slice(0, 12).map((ingredient) => (
                      <span
                        key={ingredient.slug}
                        className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-bold leading-none text-ink-soft ring-1 ring-inset ring-line"
                      >
                        {ingredient.commonName}
                      </span>
                    ))}
                    {commonAll.length > 12 ? (
                      <span className="px-1 py-1 text-[11px] font-bold text-muted">
                        +{commonAll.length - 12} more
                      </span>
                    ) : null}
                  </>
                ) : (
                  <p className="text-[12px] font-semibold leading-5 text-muted">
                    No single ingredient appears in all of these formulas — they are built on
                    quite different bases.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 overflow-x-auto rounded-[1.9rem] border border-line bg-paper shadow-[0_26px_60px_-48px_rgba(22,37,31,0.5)]">
              <table
                className="w-full border-collapse text-left align-top"
                style={{ minWidth: 178 + selectedProducts.length * 242 }}
              >
                <caption className="sr-only">
                  Side-by-side comparison of {selectedProducts.length} sunscreens from their
                  declared ingredient lists
                </caption>
                <thead>
                  <tr className="border-b border-line">
                    <th
                      scope="col"
                      className="sticky left-0 z-20 w-[178px] min-w-[178px] bg-paper p-5 align-bottom"
                    >
                      <p className="eyebrow">The line-up</p>
                      <p className="mt-2 font-display text-[1.4rem] font-semibold leading-tight text-ink">
                        {selectedProducts.length} formulas
                      </p>
                      <p className="mt-1.5 text-[11px] font-semibold leading-4 text-muted">
                        Read from declared labels and brand pages, Dec 2026.
                      </p>
                    </th>

                    {selectedProducts.map((product) => (
                      <th
                        key={product.slug}
                        scope="col"
                        className="min-w-[242px] border-l border-line/80 p-4 align-top"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <VerificationPill status={product.verificationStatus} short />
                          <button
                            type="button"
                            onClick={() => {
                              const index = slots.indexOf(product.slug);
                              if (index >= 0) setSlot(index, null);
                            }}
                            aria-label={`Remove ${product.brandName} ${product.shortName} from comparison`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink-soft transition-colors hover:border-ink hover:bg-white hover:text-ink"
                          >
                            <span aria-hidden="true" className="text-[16px] leading-none">
                              ×
                            </span>
                          </button>
                        </div>
                        <ProductPack
                          product={product}
                          size="md"
                          tilt={false}
                          showKind={false}
                          className="mt-2.5 !rounded-[1.25rem]"
                        />

                        <p className="mt-3.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
                          {product.brandName}
                        </p>
                        <Link
                          href={`/products/${product.slug}`}
                          className="mt-1 block font-display text-[1.28rem] font-semibold leading-[1.18] tracking-[-0.015em] text-ink transition-colors hover:text-sun"
                        >
                          {product.shortName}
                        </Link>
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span className="pill bg-butter-soft text-[#6e470b]">
                            {product.spf} · {product.pa}
                          </span>
                          <span className="pill bg-cream text-ink-soft">
                            {formatSize(product.sizeValue, product.sizeUnit)}
                          </span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  <CompareRow label="Source check" hint="Where the INCI comes from">
                    {selectedProducts.map((product) => (
                      <CompareCell key={product.slug}>
                        <VerificationPill status={product.verificationStatus} short />
                        <p className="mt-2 text-[12px] leading-[1.65] text-ink-soft">
                          {verificationNote(product.verificationStatus)}
                        </p>
                      </CompareCell>
                    ))}
                  </CompareRow>

                  <CompareRow label="Filter system" hint="Counted from declared UV filters">
                    {selectedProducts.map((product) => (
                      <CompareCell key={product.slug}>
                        <p className="font-display text-[1.7rem] font-semibold leading-none text-ink">
                          {product.filterProfile.total}{" "}
                          <span className="font-sans text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted">
                            filters
                          </span>
                        </p>
                        <p className="mt-2 text-[12px] font-bold text-ink">
                          {product.filterProfile.kindLabel}
                        </p>
                        <p className="mt-1 text-[11.5px] leading-[1.6] text-muted">
                          {product.filterProfile.mineral} mineral · {product.filterProfile.chemical}{" "}
                          chemical
                          <br />
                          {product.filterProfile.newGen} new-gen · {product.filterProfile.oldGen}{" "}
                          older-gen
                        </p>
                      </CompareCell>
                    ))}
                  </CompareRow>

                  <CompareRow label="UV filters" hint="Tap any filter for its note">
                    {selectedProducts.map((product) => (
                      <CompareCell key={product.slug}>
                        {product.filters.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {product.filters.map((filter) => (
                              <Link
                                key={filter.slug}
                                href={`/ingredients/${filter.slug}`}
                                className="rounded-full bg-cream px-2.5 py-1.5 text-[10.5px] font-bold leading-none text-ink-soft ring-1 ring-inset ring-line transition-colors hover:bg-butter-soft hover:text-ink"
                              >
                                {filter.commonName}
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[12px] text-muted">No UV filters identified.</p>
                        )}
                      </CompareCell>
                    ))}
                  </CompareRow>

                  <CompareRow label="Fragrance" hint="Any declared fragrance or parfum">
                    {selectedProducts.map((product) => (
                      <CompareCell key={product.slug}>
                        {product.evidence.hasFragrance ? (
                          <>
                            <span className="pill bg-warn-soft px-2.5 py-1.5 text-warn">
                              <TriangleAlert className="h-3.5 w-3.5" />
                              Fragrance listed
                            </span>
                            <p className="mt-2 text-[12px] leading-[1.6] text-ink-soft">
                              Declared as:{" "}
                              <span className="font-bold text-ink">
                                {product.evidence.fragranceIngredients.join(", ")}
                              </span>
                              .
                            </p>
                          </>
                        ) : (
                          <>
                            <span className="pill bg-moss-soft px-2.5 py-1.5 text-[#245043]">
                              No fragrance listed
                            </span>
                            <p className="mt-2 text-[12px] leading-[1.6] text-ink-soft">
                              No fragrance or parfum appears in the declared INCI.
                            </p>
                          </>
                        )}
                      </CompareCell>
                    ))}
                  </CompareRow>

                  <CompareRow
                    label="Pregnancy note"
                    hint="Ingredients we flag “ask a doctor” for"
                  >
                    {selectedProducts.map((product) => (
                      <CompareCell key={product.slug}>
                        {product.evidence.hasPregnancyNote ? (
                          <>
                            <span className="pill bg-warn-soft px-2.5 py-1.5 text-warn">
                              <TriangleAlert className="h-3.5 w-3.5" />
                              Ask a doctor first
                            </span>
                            <p className="mt-2 text-[12px] leading-[1.6] text-ink-soft">
                              Flagged in this list:{" "}
                              <span className="font-bold text-ink">
                                {product.evidence.pregnancyIngredients.join(", ")}
                              </span>
                              . This is a prompt, not medical advice.
                            </p>
                          </>
                        ) : (
                          <>
                            <span className="pill bg-moss-soft px-2.5 py-1.5 text-[#245043]">
                              No flagged filters
                            </span>
                            <p className="mt-2 text-[12px] leading-[1.6] text-ink-soft">
                              No ingredient here carries our pregnancy-consult flag. Ask your
                              doctor if unsure.
                            </p>
                          </>
                        )}
                      </CompareCell>
                    ))}
                  </CompareRow>

                  <CompareRow
                    label="Claim Check"
                    hint="Counts by verdict; full claims below"
                  >
                    {selectedProducts.map((product) => (
                      <CompareCell key={product.slug}>
                        <div className="flex items-center gap-2">
                          <ClaimDots counts={product.claimCounts} />
                          <span className="text-[11.5px] font-extrabold text-ink">
                            {product.claimCounts.total} claims checked
                          </span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {CLAIM_STATUSES.filter(
                            (status) => product.claimCounts[status] > 0,
                          ).map((status) => (
                            <span key={status} className="inline-flex items-center gap-1.5">
                              <ClaimStatusBadge status={status} />
                              <span className="text-[11px] font-extrabold text-ink">
                                ×{product.claimCounts[status]}
                              </span>
                            </span>
                          ))}
                        </div>
                      </CompareCell>
                    ))}
                  </CompareRow>

                  <CompareRow label="Shared ingredients" hint="Also in at least one other column">
                    {selectedProducts.map((product) => {
                      const { shared } = sharedAndUnique(product);
                      return (
                        <CompareCell key={product.slug}>
                          <p className="text-[12.5px] leading-[1.65] text-ink-soft">
                            <span className="font-display text-[1.5rem] font-semibold leading-none text-ink">
                              {shared.length}
                            </span>{" "}
                            of {product.ingredients.length} ingredients also appear in another
                            selected formula.
                          </p>
                          {shared.length > 0 ? (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {shared.slice(0, 6).map((ingredient) => (
                                <span
                                  key={ingredient.slug}
                                  className="rounded-full bg-cream px-2.5 py-1 text-[10.5px] font-bold leading-none text-ink-soft ring-1 ring-inset ring-line"
                                >
                                  {ingredient.commonName}
                                </span>
                              ))}
                              {shared.length > 6 ? (
                                <span className="px-1 py-1 text-[10.5px] font-bold text-muted">
                                  +{shared.length - 6} more
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                        </CompareCell>
                      );
                    })}
                  </CompareRow>

                  <CompareRow label="Unique to this formula" hint="Not in any other selected column">
                    {selectedProducts.map((product) => {
                      const { unique } = sharedAndUnique(product);
                      return (
                        <CompareCell key={product.slug}>
                          <p className="text-[12.5px] leading-[1.65] text-ink-soft">
                            <span className="font-display text-[1.5rem] font-semibold leading-none text-ink">
                              {unique.length}
                            </span>{" "}
                            ingredients are only in this formula.
                          </p>
                          {unique.length > 0 ? (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {unique.slice(0, 6).map((ingredient) => (
                                <span
                                  key={ingredient.slug}
                                  className="rounded-full bg-butter-soft/60 px-2.5 py-1 text-[10.5px] font-bold leading-none text-[#6e470b] ring-1 ring-inset ring-[#ead3a2]"
                                >
                                  {ingredient.commonName}
                                </span>
                              ))}
                              {unique.length > 6 ? (
                                <span className="px-1 py-1 text-[10.5px] font-bold text-muted">
                                  +{unique.length - 6} more
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                        </CompareCell>
                      );
                    })}
                  </CompareRow>

                  <CompareRow label="Best for" hint="The skin types this formula suits">
                    {selectedProducts.map((product) => (
                      <CompareCell key={product.slug}>
                        <p className="text-[12.5px] leading-[1.7] text-ink-soft">
                          {product.bestFor}
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {product.skinTypes.map((skin) => (
                            <span
                              key={skin}
                              className="pill bg-moss-soft px-2.5 py-1 text-[#245043]"
                            >
                              {SKIN_TYPE_LABELS[skin]}
                            </span>
                          ))}
                        </div>
                      </CompareCell>
                    ))}
                  </CompareRow>

                  <CompareRow label="Think twice if" hint="Who should skip this one">
                    {selectedProducts.map((product) => (
                      <CompareCell key={product.slug}>
                        <p className="text-[12.5px] leading-[1.7] text-ink-soft">
                          {product.notIdealFor}
                        </p>
                      </CompareCell>
                    ))}
                  </CompareRow>

                  <CompareRow label="Pack & price" hint="Indicative MRP, not a live price">
                    {selectedProducts.map((product) => (
                      <CompareCell key={product.slug}>
                        <p className="font-display text-[1.55rem] font-semibold leading-none text-ink">
                          {formatInr(product.mrpInr)}
                        </p>
                        <p className="mt-1.5 text-[11.5px] font-bold text-muted">
                          {formatSize(product.sizeValue, product.sizeUnit)}
                          {product.mrpInr === null ? " · MRP not captured" : ""}
                        </p>
                        <p className="mt-2 text-[12px] leading-[1.6] text-ink-soft">
                          {[product.format, product.finish].filter(Boolean).join(" · ")}
                        </p>
                        <p className="mt-1 text-[11px] text-muted">
                          Price checked {formatDate(product.priceCheckedOn)}
                        </p>
                      </CompareCell>
                    ))}
                  </CompareRow>

                  <CompareRow label="Full ingredient list" hint="Every declared ingredient, in order">
                    {selectedProducts.map((product) => (
                      <CompareCell key={product.slug}>
                        <p className="text-[12.5px] leading-[1.65] text-ink-soft">
                          <span className="font-extrabold text-ink">
                            {product.ingredientCount} unique ingredients
                          </span>{" "}
                          across {product.labelPositionCount} label positions.
                        </p>
                        <Link
                          href={`/products/${product.slug}#ingredients`}
                          className="mt-2.5 inline-flex items-center gap-1.5 rounded-full text-[12px] font-extrabold text-ink transition-colors hover:text-sun"
                        >
                          Open the full breakdown
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </CompareCell>
                    ))}
                  </CompareRow>
                </tbody>
              </table>
            </div>
          </section>

          {/* Claim check in full */}
          <section className="mt-14" aria-labelledby="compare-claims-heading">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="eyebrow">Claim Check, in full</p>
                <h2
                  id="compare-claims-heading"
                  className="mt-2 font-display text-[2.1rem] font-semibold leading-[1.08] text-ink sm:text-[2.5rem]"
                >
                  What each brand promises
                </h2>
                <p className="mt-3 text-[14px] leading-7 text-ink-soft">
                  The same promises you see on the pack, set beside each other — with the status
                  we gave each one after reading the formula.
                </p>
              </div>
              <Link
                href="/methodology#claim-statuses"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full text-[12.5px] font-extrabold text-ink transition-colors hover:text-sun"
              >
                What the statuses mean
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div
              className={cn(
                "mt-6 grid gap-4",
                selectedProducts.length === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3",
              )}
            >
              {selectedProducts.map((product) => (
                <article
                  key={product.slug}
                  className="flex h-full flex-col rounded-[1.8rem] border border-line bg-paper p-5 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-line/80 pb-4">
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
                        {product.brandName}
                      </p>
                      <h3 className="mt-1 font-display text-[1.4rem] font-semibold leading-[1.15] text-ink">
                        {product.shortName}
                      </h3>
                    </div>
                    <span className="mt-1 shrink-0">
                      <ClaimDots counts={product.claimCounts} />
                    </span>
                  </div>

                  <ul className="mt-4 space-y-4">
                    {product.claims.map((claim) => (
                      <li key={claim.id} className="border-b border-line/70 pb-4 last:border-0 last:pb-0">
                        <ClaimStatusBadge status={claim.status} long />
                        <p className="mt-2.5 font-display text-[1.08rem] font-medium italic leading-[1.42] text-ink">
                          “{claim.claimText}”
                        </p>
                        <p className="mt-1.5 text-[12.5px] leading-[1.65] text-ink-soft">
                          {claim.headline}
                        </p>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={`/products/${product.slug}#claims-heading`}
                    className="mt-auto inline-flex items-center gap-1.5 self-start pt-5 text-[12.5px] font-extrabold text-ink transition-colors hover:text-sun"
                  >
                    Read the full claim check
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      {/* Footnote */}
      <div className="mt-10 flex flex-col gap-3 rounded-2xl border border-line bg-paper/70 px-5 py-5 text-[12.5px] leading-6 text-ink-soft sm:flex-row sm:items-start sm:gap-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-butter-soft text-[#7a4d0c]">
          <Sparkles className="h-4 w-4" />
        </span>
        <p>
          <span className="font-extrabold text-ink">How to read this table:</span> ingredient
          counts come from the declared INCI, not from a lab test. Sharing an ingredient says
          nothing about concentration — position order matters, and formulas with similar lists
          can still perform differently. Always check the pack in your hand.
        </p>
      </div>
    </div>
  );
}

function CompareRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <tr className="border-b border-line/80 last:border-b-0">
      <th scope="row" className="sticky left-0 z-10 bg-paper px-5 py-4 align-top">
        <span className="block text-[12px] font-extrabold leading-5 text-ink">{label}</span>
        {hint ? (
          <span className="mt-1 block text-[11px] font-medium leading-[1.45] text-muted">
            {hint}
          </span>
        ) : null}
      </th>
      {children}
    </tr>
  );
}

function CompareCell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td className={cn("border-l border-line/80 px-4 py-4 align-top", className)}>{children}</td>
  );
}
