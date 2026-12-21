"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, RotateCcw, Search, X } from "lucide-react";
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
  { value: "recommended", label: "Sort: Recommended" },
  { value: "filters", label: "Sort: Most UV filters" },
  { value: "price-low", label: "Sort: Price, low to high" },
  { value: "name", label: "Sort: Name, A–Z" },
];

export type CatalogInitial = {
  query?: string;
  skin?: string;
  concern?: string;
  source?: string;
  fragrance?: string;
  sort?: string;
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

function normalizeSort(value: string | undefined): SortKey {
  return SORT_OPTIONS.some((option) => option.value === value) ? (value as SortKey) : "recommended";
}

export function CatalogExplorer({
  products,
  initial = {},
}: {
  products: ProductSummary[];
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

  // Keep the URL shareable without triggering a navigation or losing scroll.
  useEffect(() => {
    const params = new URLSearchParams();
    const trimmedQuery = query.trim();
    if (trimmedQuery) params.set("q", trimmedQuery);
    if (skin !== "all") params.set("skin", skin);
    if (concern !== "all") params.set("concern", concern);
    if (source !== "all") params.set("source", source);
    if (fragranceFree) params.set("fragrance", "free");
    if (sort !== "recommended") params.set("sort", sort);
    const queryString = params.toString();
    window.history.replaceState(null, "", queryString ? `${pathname}?${queryString}` : pathname);
  }, [query, skin, concern, source, fragranceFree, sort, pathname]);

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
  }, [products, query, skin, concern, source, fragranceFree, sort]);

  const isFiltered =
    query.trim() !== "" ||
    skin !== "all" ||
    concern !== "all" ||
    source !== "all" ||
    fragranceFree;

  function resetFilters() {
    setQuery("");
    setSkin("all");
    setConcern("all");
    setSource("all");
    setFragranceFree(false);
    setSort("recommended");
  }

  return (
    <div>
      <section
        aria-label="Search and filter sunscreens"
        className="rounded-[2rem] border border-line bg-paper p-4 shadow-[0_20px_50px_-44px_rgba(22,37,31,0.4)] sm:p-6"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative block flex-1">
            <span className="sr-only">Search sunscreens by brand, ingredient or concern</span>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted"
              strokeWidth={2.2}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by brand, ingredient or concern — try “niacinamide” or “zinc”"
              className="h-[52px] w-full rounded-2xl border border-line bg-cream/55 pl-11 pr-11 text-sm font-semibold text-ink placeholder:font-medium placeholder:text-muted/80 transition-colors hover:border-line-strong focus:border-ink focus:bg-white focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-cream hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </label>

          <div className="relative shrink-0">
            <label htmlFor="catalog-sort" className="sr-only">
              Sort sunscreens
            </label>
            <select
              id="catalog-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              className="h-[52px] w-full appearance-none rounded-2xl border border-line bg-paper pl-4 pr-10 text-[13px] font-bold text-ink transition-colors hover:border-line-strong focus:border-ink focus:outline-none lg:w-[232px]"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="mt-5 space-y-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start">
            <span className="w-[92px] shrink-0 pt-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-muted">
              Skin type
            </span>
            <div className="flex flex-wrap gap-2">
              <FilterChip active={skin === "all"} onClick={() => setSkin("all")}>
                Any skin
              </FilterChip>
              {SKIN_TYPES.map((type) => (
                <FilterChip
                  key={type}
                  active={skin === type}
                  onClick={() => setSkin(skin === type ? "all" : type)}
                >
                  {SKIN_TYPE_LABELS[type]}
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start">
            <span className="w-[92px] shrink-0 pt-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-muted">
              Main concern
            </span>
            <div className="flex flex-wrap gap-2">
              <FilterChip active={concern === "all"} onClick={() => setConcern("all")}>
                Any concern
              </FilterChip>
              {SKIN_CONCERNS.map((item) => (
                <FilterChip
                  key={item}
                  active={concern === item}
                  onClick={() => setConcern(concern === item ? "all" : item)}
                >
                  {SKIN_CONCERN_LABELS[item]}
                </FilterChip>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start">
            <span className="w-[92px] shrink-0 pt-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-muted">
              Formula
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <label
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-[12px] font-bold transition-colors",
                  fragranceFree
                    ? "border-[#2d5a4b] bg-moss-soft text-[#1f4f3f]"
                    : "border-line bg-paper text-ink-soft hover:border-line-strong",
                )}
              >
                <input
                  type="checkbox"
                  checked={fragranceFree}
                  onChange={(event) => setFragranceFree(event.target.checked)}
                  className="h-3.5 w-3.5 accent-[#2d5a4b]"
                />
                No fragrance listed
              </label>
              <label
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-[12px] font-bold transition-colors",
                  source === "conflicts"
                    ? "border-[#b35a33] bg-sun-soft text-[#8f3c1e]"
                    : "border-line bg-paper text-ink-soft hover:border-line-strong",
                )}
              >
                <input
                  type="checkbox"
                  checked={source === "conflicts"}
                  onChange={(event) => setSource(event.target.checked ? "conflicts" : "all")}
                  className="h-3.5 w-3.5 accent-[#b35a33]"
                />
                Only lists with conflicting sources
              </label>
              <label
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-[12px] font-bold transition-colors",
                  source === "official"
                    ? "border-[#2d5a4b] bg-moss-soft text-[#1f4f3f]"
                    : "border-line bg-paper text-ink-soft hover:border-line-strong",
                )}
              >
                <input
                  type="checkbox"
                  checked={source === "official"}
                  onChange={(event) => setSource(event.target.checked ? "official" : "all")}
                  className="h-3.5 w-3.5 accent-[#2d5a4b]"
                />
                Hide conflicting lists
              </label>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line/80 pt-4">
          <p aria-live="polite" className="text-[13px] font-semibold text-muted">
            Showing <span className="font-extrabold text-ink">{filtered.length}</span> of{" "}
            {products.length} sunscreens
            {query.trim() ? (
              <>
                {" "}
                for <span className="font-extrabold text-ink">“{query.trim()}”</span>
              </>
            ) : null}
            <span className="hidden sm:inline"> · search reads every declared ingredient</span>
          </p>
          {isFiltered ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-extrabold text-ink-soft transition-colors hover:bg-cream hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      {filtered.length > 0 ? (
        <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      ) : (
        <div className="mt-7 rounded-[2rem] border border-dashed border-line-strong bg-paper/70 px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-cream text-ink-soft">
            <Search className="h-6 w-6" />
          </div>
          <h2 className="mt-5 font-display text-3xl font-semibold tracking-[-0.02em] text-ink">
            No sunscreen fits all of those filters
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-soft">
            Try removing one filter, or search for a broader term like “niacinamide”, “zinc” or
            “fragrance-free”.
          </p>
          <button type="button" onClick={resetFilters} className="btn-primary mt-6">
            <RotateCcw className="h-4 w-4" />
            Clear all filters
          </button>
        </div>
      )}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3.5 py-2 text-[12px] font-bold leading-none transition-all duration-150 active:scale-[0.97]",
        active
          ? "border-ink bg-ink text-paper shadow-sm"
          : "border-line bg-paper text-ink-soft hover:border-line-strong hover:bg-white hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
