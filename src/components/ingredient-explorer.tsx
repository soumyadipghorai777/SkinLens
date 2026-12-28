"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { IngredientListItem } from "@/lib/types";
import {
  INGREDIENT_GROUPS,
  INGREDIENT_GROUP_META,
  type IngredientGroupKey,
} from "@/lib/types";
import { EVIDENCE_META } from "@/lib/vocab";
import { cn } from "@/lib/utils";

type GroupFilter = IngredientGroupKey | "all";

function normalizeGroup(value: string | undefined): GroupFilter {
  return INGREDIENT_GROUPS.includes(value as IngredientGroupKey)
    ? (value as IngredientGroupKey)
    : "all";
}

export function IngredientExplorer({
  ingredients,
  stats,
  initialQuery = "",
  initialGroup,
}: {
  ingredients: IngredientListItem[];
  stats: { productCount: number; uvCount: number; flagCount: number };
  initialQuery?: string;
  initialGroup?: string;
}) {
  const pathname = usePathname();
  const [query, setQuery] = useState(initialQuery);
  const [group, setGroup] = useState<GroupFilter>(() => normalizeGroup(initialGroup));

  useEffect(() => {
    const params = new URLSearchParams();
    const trimmed = query.trim();
    if (trimmed) params.set("q", trimmed);
    if (group !== "all") params.set("group", group);
    const queryString = params.toString();
    window.history.replaceState(null, "", queryString ? `${pathname}?${queryString}` : pathname);
  }, [query, group, pathname]);

  const tokens = useMemo(
    () => query.trim().toLowerCase().split(/\s+/).filter(Boolean),
    [query],
  );

  const filtered = useMemo(() => {
    return ingredients.filter((ingredient) => {
      if (group !== "all" && ingredient.group !== group) return false;
      if (tokens.length > 0 && !tokens.every((token) => ingredient.searchText.includes(token))) {
        return false;
      }
      return true;
    });
  }, [ingredients, group, tokens]);

  return (
    <div>
      {/* Header Band */}
      <section className="bg-dot-grid border-b-[1.5px] border-[#0A0A0A] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="font-mono text-xs uppercase tracking-widest text-[#0284C7]">
            Ingredient dictionary · {ingredients.length} ingredients · {stats.uvCount} UV filters ·{" "}
            {stats.flagCount} with a caution note
          </span>
          <h1 className="mt-1 text-4xl font-bold tracking-tight text-[#0A0A0A] sm:text-5xl">
            The back of the pack, in plain English.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600 sm:text-base">
            Every ingredient that turns up across the {stats.productCount} sunscreens — what it is,
            what it does for skin, and what to watch for.
          </p>

          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder='Search by name or INCI, or try "niacinamide", "fragrance", "pregnancy"...'
            className="mt-6 w-full max-w-2xl border-[1.5px] border-[#0A0A0A] bg-white px-4 py-3 text-sm text-[#0A0A0A] placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
          />

          <div className="mt-4 flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => setGroup("all")}
              className={cn(
                "whitespace-nowrap border border-[#0A0A0A] px-3 py-1.5 font-mono text-xs transition-colors",
                group === "all"
                  ? "bg-[#0A0A0A] text-white"
                  : "bg-white text-[#0A0A0A] hover:bg-[#EBF5FF]",
              )}
            >
              All ingredients
            </button>
            {INGREDIENT_GROUPS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setGroup(key)}
                className={cn(
                  "whitespace-nowrap border border-[#0A0A0A] px-3 py-1.5 font-mono text-xs transition-colors",
                  group === key
                    ? "bg-[#0A0A0A] text-white"
                    : "bg-white text-[#0A0A0A] hover:bg-[#EBF5FF]",
                )}
              >
                {INGREDIENT_GROUP_META[key].label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Grid */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 font-mono text-xs uppercase text-neutral-600">
          Showing {filtered.length} of {ingredients.length} ingredients
        </div>

        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((ingredient) => (
              <Link
                key={ingredient.slug}
                href={`/ingredients/${ingredient.slug}`}
                className="card-3d flex flex-col justify-between p-5"
              >
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="truncate border border-[#0A0A0A] bg-[#EBF5FF] px-2 py-0.5 font-mono text-[10px] uppercase text-[#0A0A0A]">
                      {ingredient.role}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-neutral-500">
                      {EVIDENCE_META[ingredient.evidenceLevel].label}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-[#0A0A0A]">{ingredient.commonName}</h2>
                  <div className="font-mono text-[11px] text-neutral-500">{ingredient.inciName}</div>
                  <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-neutral-700">
                    {ingredient.whatItIs}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-black/10 pt-3 text-xs font-bold text-[#0A0A0A]">
                  <span>Open full breakdown</span>
                  <span>→</span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="border-[1.5px] border-dashed border-[#0A0A0A] bg-[#EBF5FF]/30 px-6 py-16 text-center">
            <p className="text-base font-bold text-[#0A0A0A]">No ingredients match that search.</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setGroup("all");
              }}
              className="btn-3d mt-4 rounded-sm px-5 py-2.5 font-mono text-xs uppercase"
            >
              Show all ingredients
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
