"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { ProductSummary } from "@/lib/types";
import {
  SKIN_CONCERNS,
  SKIN_CONCERN_LABELS,
  SKIN_TYPES,
  SKIN_TYPE_LABELS,
  type SkinConcern,
  type SkinType,
} from "@/lib/vocab";
import { cn } from "@/lib/utils";
import { ProductCard } from "./product-card";

type SortKey = "recommended" | "filters" | "price-low" | "name";

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: "recommended", label: "Recommended" },
  { value: "filters", label: "Most UV filters" },
  { value: "price-low", label: "Price: Low to high" },
  { value: "name", label: "Name: A–Z" },
];

export type CatalogInitial = {
  query?: string;
  skin?: string;
  concern?: string;
  source?: string;
  fragrance?: string;
  sort?: string;
  brand?: string;
  spf?: string;
  priceMin?: string;
  priceMax?: string;
};

function normalizeSkin(value: string | undefined): SkinType | "all" {
  return SKIN_TYPES.includes(value as SkinType) ? (value as SkinType) : "all";
}

function normalizeConcern(value: string | undefined): SkinConcern | "all" {
  return SKIN_CONCERNS.includes(value as SkinConcern) ? (value as SkinConcern) : "all";
}

function normalizeSource(value: string | undefined): "all" | "official" | "conflicts" {
  return value === "official" || value === "conflicts" ? value : "all";
}

function normalizeBrand(value: string | undefined): string | "all" {
  return value === undefined ? "all" : value;
}

function normalizeSpf(value: string | undefined): string | "all" {
  return value === undefined ? "all" : value;
}

function normalizePrice(value: string | null | undefined): number | null {
  if (!value) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizeSort(value: string | undefined): SortKey {
  return SORT_OPTIONS.some((option) => option.value === value) ? (value as SortKey) : "recommended";
}

export function CatalogExplorer({
  products,
  stats,
  initial = {},
}: {
  products: ProductSummary[];
  stats: { productCount: number; ingredientCount: number; claimCount: number };
  initial?: CatalogInitial;
}) {
  const pathname = usePathname();
  const [query, setQuery] = useState(initial.query ?? "");
  const [skin, setSkin] = useState<SkinType | "all">(() => normalizeSkin(initial.skin));
  const [concern, setConcern] = useState<SkinConcern | "all">(() =>
    normalizeConcern(initial.concern),
  );
  const [source, setSource] = useState<"all" | "official" | "conflicts">(() =>
    normalizeSource(initial.source),
  );
  const [fragranceFree, setFragranceFree] = useState(initial.fragrance === "free");
  const [sort, setSort] = useState<SortKey>(() => normalizeSort(initial.sort));
  const [brand, setBrand] = useState<string | "all">(() => normalizeBrand(initial.brand));
  const [spf, setSpf] = useState<string | "all">(() => normalizeSpf(initial.spf));
  const [priceMin, setPriceMin] = useState<string | null>(() =>
    String(normalizePrice(initial.priceMin) ?? ""),
  );
  const [priceMax, setPriceMax] = useState<string | null>(() =>
    String(normalizePrice(initial.priceMax) ?? ""),
  );

  const hasInitialAdvanced =
    normalizeSpf(initial.spf) !== "all" ||
    initial.fragrance === "free" ||
    normalizeSource(initial.source) === "conflicts" ||
    normalizePrice(initial.priceMin) != null ||
    normalizePrice(initial.priceMax) != null;
  const [showMoreFilters, setShowMoreFilters] = useState(hasInitialAdvanced);

  // Distinct filter options derived from the loaded products (no server round-trips).
  const brands = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) map.set(p.brandSlug, p.brandName);
    return Array.from(map.entries())
      .map(([slug, name]) => ({ slug, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products]);

  const spfValues = useMemo(
    () =>
      [...new Set(products.map((p) => p.spf).filter(Boolean) as string[])].sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true }),
      ),
    [products],
  );

  const priceMinNum = normalizePrice(priceMin);
  const priceMaxNum = normalizePrice(priceMax);

  // Debounce the history write so typing into search doesn't replaceState every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      const trimmedQuery = query.trim();
      if (trimmedQuery) params.set("q", trimmedQuery);
      if (skin !== "all") params.set("skin", skin);
      if (concern !== "all") params.set("concern", concern);
      if (source !== "all") params.set("source", source);
      if (fragranceFree) params.set("fragrance", "free");
      if (brand !== "all") params.set("brand", brand);
      if (spf !== "all") params.set("spf", spf);
      if (priceMinNum != null) params.set("priceMin", String(priceMinNum));
      if (priceMaxNum != null) params.set("priceMax", String(priceMaxNum));
      if (sort !== "recommended") params.set("sort", sort);
      const queryString = params.toString();
      window.history.replaceState(
        null,
        "",
        queryString ? `${pathname}?${queryString}` : pathname,
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [
    query,
    skin,
    concern,
    source,
    fragranceFree,
    brand,
    spf,
    priceMinNum,
    priceMaxNum,
    sort,
    pathname,
  ]);

  const filtered = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const matches = products.filter((product) => {
      if (tokens.length > 0 && !tokens.every((token) => product.searchText.includes(token))) {
        return false;
      }
      if (skin !== "all" && !product.skinTypes.includes(skin)) return false;
      if (concern !== "all" && !product.concerns.includes(concern)) return false;
      if (source === "conflicts" && product.verificationStatus !== "cross_checked_with_conflicts") {
        return false;
      }
      if (source === "official" && product.verificationStatus === "cross_checked_with_conflicts") {
        return false;
      }
      if (fragranceFree && product.evidence.hasFragrance) return false;
      if (brand !== "all" && product.brandSlug !== brand) return false;
      if (spf !== "all" && product.spf !== spf) return false;
      if (priceMinNum != null && (product.mrpInr ?? 0) < priceMinNum) return false;
      if (priceMaxNum != null && (product.mrpInr ?? Number.MAX_VALUE) > priceMaxNum) return false;
      return true;
    });

    const sorted = [...matches];
    sorted.sort((a, b) => {
      switch (sort) {
        case "filters":
          return (
            b.filterProfile.total - a.filterProfile.total ||
            b.filterProfile.newGen - a.filterProfile.newGen ||
            a.sortOrder - b.sortOrder
          );
        case "price-low":
          return (a.mrpInr ?? Number.POSITIVE_INFINITY) - (b.mrpInr ?? Number.POSITIVE_INFINITY);
        case "name":
          return `${a.brandName} ${a.shortName}`.localeCompare(`${b.brandName} ${b.shortName}`);
        default:
          return a.sortOrder - b.sortOrder;
      }
    });
    return sorted;
  }, [
    products,
    query,
    skin,
    concern,
    source,
    fragranceFree,
    brand,
    spf,
    priceMinNum,
    priceMaxNum,
    sort,
  ]);

  const isFiltered =
    query.trim() !== "" ||
    skin !== "all" ||
    concern !== "all" ||
    source !== "all" ||
    fragranceFree ||
    brand !== "all" ||
    spf !== "all" ||
    priceMinNum != null ||
    priceMaxNum != null ||
    sort !== "recommended";

  const advancedFilterCount =
    (spf !== "all" ? 1 : 0) +
    (fragranceFree ? 1 : 0) +
    (source === "conflicts" ? 1 : 0) +
    (priceMinNum != null || priceMaxNum != null ? 1 : 0);

  const brandNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of brands) map.set(b.slug, b.name);
    return map;
  }, [brands]);

  const activeChips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  if (query.trim()) {
    activeChips.push({
      key: "q",
      label: `"${query.trim()}"`,
      onRemove: () => setQuery(""),
    });
  }
  if (brand !== "all") {
    activeChips.push({
      key: "brand",
      label: `Brand: ${brandNameMap.get(brand) ?? brand}`,
      onRemove: () => setBrand("all"),
    });
  }
  if (skin !== "all") {
    activeChips.push({
      key: "skin",
      label: `Skin: ${SKIN_TYPE_LABELS[skin]}`,
      onRemove: () => setSkin("all"),
    });
  }
  if (concern !== "all") {
    activeChips.push({
      key: "concern",
      label: SKIN_CONCERN_LABELS[concern],
      onRemove: () => setConcern("all"),
    });
  }
  if (spf !== "all") {
    activeChips.push({
      key: "spf",
      label: spf,
      onRemove: () => setSpf("all"),
    });
  }
  if (fragranceFree) {
    activeChips.push({
      key: "fragrance",
      label: "No fragrance",
      onRemove: () => setFragranceFree(false),
    });
  }
  if (source === "conflicts") {
    activeChips.push({
      key: "source",
      label: "Sources disagree",
      onRemove: () => setSource("all"),
    });
  }
  if (priceMinNum != null || priceMaxNum != null) {
    const rangeLabel =
      priceMinNum != null && priceMaxNum != null
        ? `₹${priceMinNum}–₹${priceMaxNum}`
        : priceMinNum != null
          ? `≥ ₹${priceMinNum}`
          : `≤ ₹${priceMaxNum}`;
    activeChips.push({
      key: "price",
      label: rangeLabel,
      onRemove: () => {
        setPriceMin(null);
        setPriceMax(null);
      },
    });
  }

  function resetAll() {
    setQuery("");
    setSkin("all");
    setConcern("all");
    setSource("all");
    setFragranceFree(false);
    setBrand("all");
    setSpf("all");
    setPriceMin(null);
    setPriceMax(null);
    setSort("recommended");
  }

  const selectClass =
    "h-9 w-full border-[1.5px] border-[#0A0A0A] bg-white px-2.5 font-mono text-[11px] font-medium text-[#0A0A0A] transition-colors hover:bg-[#EBF5FF]/50 focus:outline-none focus:ring-2 focus:ring-[#3B82F6] sm:w-auto";

  return (
    <div>
      {/* Compact Header Band */}
      <section className="bg-dot-grid border-b-[1.5px] border-[#0A0A0A] py-6 sm:py-7">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#0284C7]">
            The Sunscreen Edit · {stats.productCount} formulas · {stats.ingredientCount} ingredients
          </span>
          <div className="mt-1 flex flex-col justify-between gap-2 md:flex-row md:items-end">
            <h1 className="text-3xl font-bold tracking-tight text-[#0A0A0A] sm:text-4xl">
              Find a sunscreen that fits your skin.
            </h1>
            <p className="max-w-md text-xs text-neutral-600 sm:text-sm md:text-right">
              Mapped ingredient by ingredient from official labels and pack photos.
            </p>
          </div>
        </div>
      </section>

      {/* Compact Unified Search / Filter / Sort Bar */}
      <div className="border-b-[1.5px] border-[#0A0A0A] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            {/* Search Input */}
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder='Search brand, ingredient or concern (e.g. "niacinamide")'
                aria-label="Search sunscreens"
                className="h-9 w-full border-[1.5px] border-[#0A0A0A] bg-white pl-9 pr-8 text-xs text-[#0A0A0A] placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-neutral-500 transition-colors hover:bg-[#EBF5FF] hover:text-[#0A0A0A]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            {/* Primary Dropdowns + More Filters + Sort */}
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:flex-nowrap">
              <select
                value={brand}
                onChange={(event) => setBrand(event.target.value)}
                aria-label="Filter by brand"
                className={cn(selectClass, "sm:max-w-[160px]")}
              >
                <option value="all">Brand: All</option>
                {brands.map(({ slug, name }) => (
                  <option key={slug} value={slug}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={skin}
                onChange={(event) => setSkin(event.target.value as SkinType | "all")}
                aria-label="Filter by skin type"
                className={cn(selectClass, "sm:max-w-[140px]")}
              >
                <option value="all">Skin: Any</option>
                {SKIN_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {SKIN_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>

              <select
                value={concern}
                onChange={(event) => setConcern(event.target.value as SkinConcern | "all")}
                aria-label="Filter by concern"
                className={cn(selectClass, "sm:max-w-[165px]")}
              >
                <option value="all">Concern: Any</option>
                {SKIN_CONCERNS.map((item) => (
                  <option key={item} value={item}>
                    {SKIN_CONCERN_LABELS[item]}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowMoreFilters((open) => !open)}
                aria-expanded={showMoreFilters}
                className={cn(
                  "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap border-[1.5px] border-[#0A0A0A] px-3 font-mono text-[11px] font-bold uppercase tracking-wide transition-colors",
                  showMoreFilters || advancedFilterCount > 0
                    ? "bg-[#0A0A0A] text-white"
                    : "bg-white text-[#0A0A0A] hover:bg-[#EBF5FF]",
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Filters</span>
                {advancedFilterCount > 0 ? (
                  <span
                    className={cn(
                      "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none",
                      showMoreFilters || advancedFilterCount > 0
                        ? "bg-[#3B82F6] text-white"
                        : "bg-[#0A0A0A] text-white",
                    )}
                  >
                    {advancedFilterCount}
                  </span>
                ) : null}
              </button>

              <div className="col-span-2 flex items-center gap-2 sm:col-span-1 lg:border-l lg:border-black/15 lg:pl-2">
                <span className="hidden font-mono text-[10px] uppercase tracking-wider text-neutral-500 xl:inline">
                  Sort
                </span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                  aria-label="Sort sunscreens"
                  className={cn(selectClass, "sm:max-w-[165px]")}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Collapsible Secondary Filters */}
          {showMoreFilters ? (
            <div className="mt-3 flex flex-col gap-3 border-t border-black/10 pt-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
              {/* SPF Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  SPF
                </span>
                <button
                  type="button"
                  onClick={() => setSpf("all")}
                  className={cn(
                    "border border-[#0A0A0A] px-2 py-0.5 font-mono text-[11px] transition-colors",
                    spf === "all"
                      ? "bg-[#0A0A0A] text-white"
                      : "bg-white text-[#0A0A0A] hover:bg-[#EBF5FF]",
                  )}
                >
                  Any
                </button>
                {spfValues.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setSpf(value)}
                    className={cn(
                      "border border-[#0A0A0A] px-2 py-0.5 font-mono text-[11px] transition-colors",
                      spf === value
                        ? "bg-[#0A0A0A] text-white"
                        : "bg-white text-[#0A0A0A] hover:bg-[#EBF5FF]",
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>

              {/* Price Range + Toggles */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-medium text-[#0A0A0A]">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                    Price
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={priceMin ?? ""}
                    onChange={(event) => setPriceMin(event.target.value || null)}
                    placeholder="₹ min"
                    aria-label="Minimum price in INR"
                    className="h-7 w-[72px] border border-[#0A0A0A] bg-white px-2 font-mono text-[11px] text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                  />
                  <span className="text-neutral-400">–</span>
                  <input
                    type="number"
                    min="0"
                    value={priceMax ?? ""}
                    onChange={(event) => setPriceMax(event.target.value || null)}
                    placeholder="₹ max"
                    aria-label="Maximum price in INR"
                    className="h-7 w-[72px] border border-[#0A0A0A] bg-white px-2 font-mono text-[11px] text-[#0A0A0A] focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={fragranceFree}
                    onChange={(event) => setFragranceFree(event.target.checked)}
                    className="h-3.5 w-3.5 border border-[#0A0A0A] accent-[#0A0A0A]"
                  />
                  <span>No fragrance listed</span>
                </label>

                <label className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={source === "conflicts"}
                    onChange={(event) => setSource(event.target.checked ? "conflicts" : "all")}
                    className="h-3.5 w-3.5 border border-[#0A0A0A] accent-[#0A0A0A]"
                  />
                  <span>Conflicting sources only</span>
                </label>
              </div>
            </div>
          ) : null}

          {/* Active Filter Chips */}
          {activeChips.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-black/10 pt-2.5">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1 border border-[#0A0A0A] bg-[#EBF5FF] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0A0A0A] transition-colors hover:bg-[#DBEAFE]"
                >
                  <span>{chip.label}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={resetAll}
                className="ml-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#0284C7] underline underline-offset-4 hover:text-[#0A0A0A]"
              >
                Clear all
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Catalog Grid */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-center justify-between gap-3">
          <span className="font-mono text-[11px] uppercase tracking-wider text-neutral-600">
            Showing <strong className="text-[#0A0A0A]">{filtered.length}</strong> of{" "}
            {products.length} sunscreens
          </span>
          {isFiltered && activeChips.length === 0 ? (
            <button
              type="button"
              onClick={resetAll}
              className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0284C7] underline underline-offset-4 hover:text-[#0A0A0A]"
            >
              Reset sort
            </button>
          ) : null}
        </div>

        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        ) : (
          <div className="border-[1.5px] border-dashed border-[#0A0A0A] bg-[#EBF5FF]/30 px-6 py-16 text-center">
            <p className="text-base font-bold text-[#0A0A0A]">No sunscreens match those filters.</p>
            <p className="mt-1 text-xs text-neutral-600">
              Try clearing a concern, skin type, or search term.
            </p>
            <button
              type="button"
              onClick={resetAll}
              className="btn-3d mt-5 rounded-sm px-5 py-2.5 font-mono text-xs uppercase"
            >
              Show all {products.length} sunscreens
            </button>
          </div>
        )}

        <div className="mt-10 flex flex-col gap-3 border-[1.5px] border-[#0A0A0A] bg-[#EBF5FF]/40 px-5 py-5 text-[13px] leading-6 text-neutral-700 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="max-w-3xl">
            <span className="font-bold text-[#0A0A0A]">A quick reminder:</span> an ingredient list
            tells you what is in the formula, not how much — except that ingredients appear in
            descending order up to 1%. SPF and PA ratings still depend on the full formula and
            testing. Always check the pack in your hand.
          </p>
          <span className="inline-flex shrink-0 items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#0284C7]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0284C7]" />
            {stats.claimCount} claims checked
          </span>
        </div>
      </div>
    </div>
  );
}
