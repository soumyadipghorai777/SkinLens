"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Plus,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
  X,
} from "lucide-react";
import type { IngredientEntry, IngredientGroup, ProductSummary } from "@/lib/types";
import { getAccent } from "@/lib/accents";
import { EvidencePill, FlagChips } from "./badges";

const DETAIL_FLAGS = [
  "uv_mineral",
  "uv_new_gen",
  "uv_old_gen",
  "uv_broad_spectrum",
  "fragrance",
  "pregnancy_consult",
  "environment_caution",
  "undisclosed_blend",
  "brightening",
  "barrier_support",
  "cooling",
  "colorant",
] as const;

type ActiveInfo = {
  entry: IngredientEntry;
  positions: number[];
};

export function ProductIngredientList({
  product,
  groups,
}: {
  product: Pick<ProductSummary, "slug" | "brandName" | "shortName" | "accent" | "ingredientCount">;
  groups: IngredientGroup[];
}) {
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const accent = getAccent(product.accent);

  const active: ActiveInfo | null = (() => {
    if (!activeSlug) return null;
    for (const group of groups) {
      for (const entry of group.entries) {
        if (entry.ingredient.slug !== activeSlug) continue;
        const positions: number[] = [];
        for (const g of groups) {
          for (const e of g.entries) {
            if (e.ingredient.slug === activeSlug && !positions.includes(e.position)) {
              positions.push(e.position);
            }
          }
        }
        return { entry, positions };
      }
    }
    return null;
  })();

  function openIngredient(slug: string, trigger: HTMLButtonElement) {
    lastTriggerRef.current = trigger;
    setActiveSlug(slug);
  }

  useEffect(() => {
    if (!activeSlug) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveSlug(null);
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const activeElement = document.activeElement;
      if (event.shiftKey && (activeElement === first || !panel.contains(activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeSlug]);

  useEffect(() => {
    if (activeSlug === null && lastTriggerRef.current) {
      lastTriggerRef.current.focus({ preventScroll: true });
      lastTriggerRef.current = null;
    }
  }, [activeSlug]);

  return (
    <>
      <div className="overflow-hidden rounded-[1.75rem] border border-line bg-paper">
        {groups.map((group) => {
          const isBlend = group.entries.length > 1;
          return (
            <div
              key={group.position}
              className="grid grid-cols-[42px_1fr] gap-2.5 border-b border-line/80 px-3 py-4 last:border-b-0 sm:grid-cols-[56px_1fr] sm:gap-3 sm:px-5"
            >
              <div className="flex justify-end">
                <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-full bg-cream px-2 text-[12px] font-extrabold text-ink-soft">
                  {group.position}
                </span>
              </div>
              <div>
                {isBlend ? (
                  <p className="px-3 pb-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-muted">
                    One label entry · blend of {group.entries.length} ingredients
                  </p>
                ) : null}
                <div className="space-y-1">
                  {group.entries.map((entry) => {
                    const ingredient = entry.ingredient;
                    const shownFlags = ingredient.flags.filter((flag) =>
                      (DETAIL_FLAGS as readonly string[]).includes(flag),
                    );
                    return (
                      <button
                        key={`${entry.position}-${entry.subPosition}`}
                        type="button"
                        onClick={(event: MouseEvent<HTMLButtonElement>) =>
                          openIngredient(ingredient.slug, event.currentTarget)
                        }
                        aria-label={`Open details for ${ingredient.commonName}`}
                        className="group flex w-full items-start justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-cream/80"
                      >
                        <span className="min-w-0">
                          <span className="block text-[14px] font-extrabold leading-5 text-ink transition-colors group-hover:text-moss sm:text-[15px]">
                            {ingredient.commonName}
                          </span>
                          <span className="mt-0.5 block text-[12px] leading-5 text-muted">
                            {ingredient.inciName}
                          </span>
                          {shownFlags.length > 0 ? (
                            <FlagChips flags={shownFlags} max={3} className="mt-1.5" />
                          ) : null}
                        </span>
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-muted transition-all duration-200 group-hover:border-ink group-hover:bg-ink group-hover:text-paper">
                          <Plus className="h-4 w-4" strokeWidth={2.4} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {active ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ingredient-sheet-title"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close ingredient details"
            onClick={() => setActiveSlug(null)}
            className="animate-fade-in absolute inset-0 cursor-default bg-ink/50 backdrop-blur-[2px]"
          />
          <div
            ref={panelRef}
            className="animate-sheet-up relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-[2rem] bg-paper shadow-[0_30px_80px_-20px_rgba(10,25,20,0.6)] sm:my-3 sm:mr-3 sm:h-[calc(100%-1.5rem)] sm:max-h-none sm:w-[460px] sm:rounded-[2rem] sm:animate-sheet-in lg:w-[500px]"
          >
            {/* Sheet header */}
            <div
              className="relative shrink-0 border-b border-line px-6 pb-6 pt-6"
              style={{ background: `linear-gradient(135deg, ${accent.soft} 0%, #fffdf8 78%)` }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="eyebrow flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-sun" />
                    Ingredient spotlight
                  </p>
                  <h2
                    id="ingredient-sheet-title"
                    className="mt-2 font-display text-[2rem] font-semibold leading-[1.08] tracking-[-0.025em] text-ink"
                  >
                    {active.entry.ingredient.commonName}
                  </h2>
                  <p className="mt-2 break-words text-[12px] font-semibold leading-5 text-muted">
                    INCI: <span className="text-ink-soft">{active.entry.ingredient.inciName}</span>
                  </p>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={() => setActiveSlug(null)}
                  aria-label="Close ingredient details"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper/80 text-ink transition-colors hover:border-ink hover:bg-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="pill bg-ink/90 text-paper">{active.entry.ingredient.role}</span>
                <EvidencePill level={active.entry.ingredient.evidenceLevel} />
              </div>
              {active.entry.ingredient.flags.length > 0 ? (
                <FlagChips
                  flags={active.entry.ingredient.flags}
                  exclude={["uv_filter", "uv_chemical", "emollient"]}
                  max={8}
                  className="mt-3"
                />
              ) : null}
            </div>

            {/* Sheet body */}
            <div className="thin-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6">
              <SheetSection title="What it is">
                <p>{active.entry.ingredient.whatItIs}</p>
              </SheetSection>

              <SheetSection title="What it does for skin">
                <p>{active.entry.ingredient.benefits}</p>
              </SheetSection>

              <div className="rounded-2xl border border-[#efd9b9] bg-warn-soft/65 p-4">
                <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-warn">
                  <TriangleAlert className="h-3.5 w-3.5" />
                  Watch-outs
                </p>
                <p className="mt-2 text-[14px] leading-6 text-ink-soft">
                  {active.entry.ingredient.watchOuts}
                </p>
              </div>

              <SheetSection title="Best for">
                <p>{active.entry.ingredient.bestFor}</p>
              </SheetSection>

              <div className="rounded-2xl border border-line bg-cream/55 p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted">
                  On this label
                </p>
                <p className="mt-2 text-[13px] leading-6 text-ink-soft">
                  Listed at{" "}
                  <span className="font-extrabold text-ink">
                    position {active.positions.join(" and ")}
                  </span>{" "}
                  for {product.brandName} {product.shortName}
                  {active.positions.length > 1 ? " (it appears more than once)" : ""}. As written
                  on the pack:{" "}
                  <span className="font-semibold text-ink">“{active.entry.rawName}”</span>.
                </p>
                <p className="mt-2 text-[12px] leading-5 text-muted">
                  Position shows label order, not percentage.
                </p>
              </div>

              <div className="rounded-2xl bg-ink px-4 py-4 text-paper">
                <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-butter">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Keep it in context
                </p>
                <p className="mt-2 text-[13px] leading-6 text-paper/80">
                  Ingredients work as part of a whole formula. A “good” ingredient low on the list
                  may be present in a tiny amount, and a “minimal evidence” ingredient can still be
                  essential for texture or stability.
                </p>
              </div>
            </div>

            {/* Sheet footer */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line bg-paper px-6 py-4">
              <Link
                href={`/ingredients/${active.entry.ingredient.slug}`}
                className="group inline-flex items-center gap-2 text-[13px] font-extrabold text-ink transition-colors hover:text-sun"
              >
                Open full ingredient page
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <button
                type="button"
                onClick={() => setActiveSlug(null)}
                className="rounded-full border border-line px-4 py-2 text-[12px] font-bold text-ink-soft transition-colors hover:border-ink hover:text-ink"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function SheetSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted">{title}</h3>
      <div className="mt-1.5 text-[14px] leading-6 text-ink-soft">{children}</div>
    </section>
  );
}
