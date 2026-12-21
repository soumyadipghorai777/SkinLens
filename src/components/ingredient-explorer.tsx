"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, RotateCcw, Search, X } from "lucide-react";
import type { IngredientListItem } from "@/lib/types";
import {
  INGREDIENT_GROUPS,
  INGREDIENT_GROUP_META,
  type IngredientGroupKey,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { EvidenceMeter, EvidencePill, FlagChips } from "./badges";

type GroupFilter = IngredientGroupKey | "all";

const CARD_HIDDEN_FLAGS = ["uv_filter", "uv_chemical", "emollient"] as const;

function normalizeGroup(value: string | undefined): GroupFilter {
  return INGREDIENT_GROUPS.includes(value as IngredientGroupKey)
    ? (value as IngredientGroupKey)
    : "all";
}

export function IngredientExplorer({
  ingredients,
  initialQuery = "",
  initialGroup,
}: {
  ingredients: IngredientListItem[];
  initialQuery?: string;
  initialGroup?: string;
}) {
  const pathname = usePathname();
  const [query, setQuery] = useState(initialQuery);
  const [group, setGroup] = useState<GroupFilter>(() => normalizeGroup(initialGroup));

  const groupCounts = useMemo(() => {
    const counts: Record<GroupFilter, number> = {
      all: ingredients.length,
      uv_filters: 0,
      actives: 0,
      hydrators: 0,
      preservatives: 0,
      texture: 0,
    };
    for (const ingredient of ingredients) counts[ingredient.group] += 1;
    return counts;
  }, [ingredients]);

  // Keep the directory searchable and shareable via the URL.
  useEffect(() => {
    const params = new URLSearchParams();
    const trimmed = query.trim();
    if (trimmed) params.set("q", trimmed);
    if (group !== "all") params.set("group", group);
    const queryString = params.toString();
    window.history.replaceState(null, "", queryString ? `${pathname}?${queryString}` : pathname);
  }, [query, group, pathname]);

  const filtered = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    return ingredients.filter((ingredient) => {
      if (group !== "all" && ingredient.group !== group) return false;
      if (tokens.length > 0 && !tokens.every((token) => ingredient.searchText.includes(token))) {
        return false;
      }
      return true;
    });
  }, [ingredients, query, group]);

  const isFiltered = query.trim() !== "" || group !== "all";

  function resetFilters() {
    setQuery("");
    setGroup("all");
  }

  return (
    <div>
      <section
        aria-label="Search and filter ingredients"
        className="rounded-[2rem] border border-line bg-paper p-4 shadow-[0_20px_50px_-44px_rgba(22,37,31,0.4)] sm:p-6"
      >
        <label className="relative block">
          <span className="sr-only">
            Search ingredients by name, INCI, function or flag
          </span>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted"
            strokeWidth={2.2}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name or INCI, or try “niacinamide”, “fragrance”, “pregnancy”…"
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

        <div className="mt-4 flex flex-wrap gap-2">
          <GroupChip active={group === "all"} count={groupCounts.all} onClick={() => setGroup("all")}>
            All ingredients
          </GroupChip>
          {INGREDIENT_GROUPS.map((key) => (
            <GroupChip
              key={key}
              active={group === key}
              count={groupCounts[key]}
              onClick={() => setGroup(key)}
            >
              {INGREDIENT_GROUP_META[key].shortLabel}
            </GroupChip>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/80 pt-4">
          <p aria-live="polite" className="text-[13px] font-semibold text-muted">
            Showing <span className="font-extrabold text-ink">{filtered.length}</span> of{" "}
            {ingredients.length} ingredients
            {query.trim() ? (
              <>
                {" "}
                for <span className="font-extrabold text-ink">“{query.trim()}”</span>
              </>
            ) : null}
            {group !== "all" ? (
              <>
                {" "}
                in <span className="font-extrabold text-ink">{INGREDIENT_GROUP_META[group].shortLabel}</span>
              </>
            ) : null}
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

      {group !== "all" ? (
        <p className="mt-5 max-w-3xl px-1 text-[13px] leading-6 text-ink-soft">
          <span className="font-extrabold text-ink">{INGREDIENT_GROUP_META[group].label}:</span>{" "}
          {INGREDIENT_GROUP_META[group].description}
        </p>
      ) : null}

      {filtered.length > 0 ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((ingredient) => {
            const displayFlags = ingredient.flags.filter(
              (flag) => !(CARD_HIDDEN_FLAGS as readonly string[]).includes(flag),
            );
            return (
              <Link
                key={ingredient.slug}
                href={`/ingredients/${ingredient.slug}`}
                className="group flex h-full flex-col rounded-[1.65rem] border border-line bg-paper p-5 transition duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-[0_26px_50px_-36px_rgba(22,37,31,0.45)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={cn(
                      "pill px-2.5 py-1",
                      ingredient.group === "uv_filters"
                        ? "bg-butter-soft text-[#70480b]"
                        : "bg-cream text-ink-soft",
                    )}
                  >
                    {INGREDIENT_GROUP_META[ingredient.group].shortLabel}
                  </span>
                  <EvidenceMeter level={ingredient.evidenceLevel} showLabel={false} />
                </div>

                <div className="flex-1">
                  <h3 className="mt-4 font-display text-[1.42rem] font-semibold leading-[1.14] tracking-[-0.015em] text-ink transition-colors group-hover:text-moss">
                    {ingredient.commonName}
                  </h3>
                  <p className="mt-1 break-words text-[11.5px] font-semibold leading-5 text-muted">
                    {ingredient.inciName}
                  </p>
                  <p className="mt-3 line-clamp-3 text-[13px] leading-[1.65] text-ink-soft">
                    {ingredient.whatItIs}
                  </p>

                  {displayFlags.length > 0 ? (
                    <FlagChips flags={displayFlags} max={2} className="mt-3.5" />
                  ) : null}
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-line/80 pt-4">
                  <EvidencePill level={ingredient.evidenceLevel} />
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-extrabold text-muted transition-colors group-hover:text-ink">
                    In {ingredient.usedInCount}{" "}
                    {ingredient.usedInCount === 1 ? "sunscreen" : "sunscreens"}
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 rounded-[2rem] border border-dashed border-line-strong bg-paper/70 px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-cream text-ink-soft">
            <Search className="h-6 w-6" />
          </div>
          <h2 className="mt-5 font-display text-3xl font-semibold tracking-[-0.02em] text-ink">
            No ingredient matches that search
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-soft">
            Try a shorter term, a brand-style name like “Uvinul”, or clear the group filter to
            search across every ingredient.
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

function GroupChip({
  active,
  count,
  onClick,
  children,
}: {
  active: boolean;
  count: number;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[12px] font-bold leading-none transition-all duration-150 active:scale-[0.97]",
        active
          ? "border-ink bg-ink text-paper shadow-sm"
          : "border-line bg-paper text-ink-soft hover:border-line-strong hover:bg-white hover:text-ink",
      )}
    >
      {children}
      <span
        className={cn(
          "rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none",
          active ? "bg-paper/15 text-butter" : "bg-cream text-muted",
        )}
      >
        {count}
      </span>
    </button>
  );
}
