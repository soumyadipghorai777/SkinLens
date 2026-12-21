import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen, FlaskConical, Sparkles } from "lucide-react";
import { EvidenceMeter } from "@/components/badges";
import { IngredientExplorer } from "@/components/ingredient-explorer";
import { getCatalogStats, getIngredientList } from "@/lib/repository";
import { EVIDENCE_LEVELS, EVIDENCE_META } from "@/lib/vocab";

export async function generateMetadata(): Promise<Metadata> {
  const ingredients = await getIngredientList();
  return {
    title: "Ingredient dictionary — what's actually in your sunscreen",
    description: `Plain-English notes on every ingredient found across bestselling Indian sunscreens (${ingredients.length} ingredients so far): what it is, what it does, which are UV filters, and what to watch for.`,
  };
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export const revalidate = 60;

export default async function IngredientsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const ingredients = await getIngredientList();
  const { productCount } = await getCatalogStats();
  const uvCount = ingredients.filter((ingredient) => ingredient.group === "uv_filters").length;
  const flagCount = ingredients.filter((ingredient) =>
    ingredient.flags.some((flag) =>
      ["fragrance", "pregnancy_consult", "environment_caution", "undisclosed_blend"].includes(flag),
    ),
  ).length;

  return (
    <div className="page-container pb-12 pt-10 sm:pt-14">
      <header className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="pill bg-ink px-3.5 py-1.5 text-paper">
            <BookOpen className="h-3.5 w-3.5 text-butter" />
            Ingredient dictionary
          </span>
          <span className="text-[12px] font-bold text-muted">
            {ingredients.length} ingredients · {uvCount} UV filters · {flagCount} with a caution note
          </span>
        </div>
        <h1 className="display-title mt-5 text-[2.65rem] leading-[1.03] text-ink sm:text-6xl">
          The back of the pack,{" "}
          <span className="italic text-sun">in plain English.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-[15px] leading-7 text-ink-soft sm:text-base">
          Every ingredient that turns up across the {productCount} sunscreens in the catalogue — what it is,
          what it does for skin, and what to watch for. Search a name you keep seeing on posters,
          or start with the UV filters doing the actual sun-blocking.
        </p>
      </header>

      <div className="mt-8">
        <IngredientExplorer
          ingredients={ingredients}
          initialQuery={firstParam(params.q)}
          initialGroup={firstParam(params.group)}
        />
      </div>

      {/* Legend */}
      <section
        aria-labelledby="legend-heading"
        className="mt-12 rounded-[2rem] border border-line bg-paper p-6 sm:p-8"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Reading the cards</p>
            <h2
              id="legend-heading"
              className="mt-2 font-display text-[1.9rem] font-semibold leading-tight text-ink"
            >
              What the bars and pills mean
            </h2>
          </div>
          <Link
            href="/methodology#evidence"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full text-[13px] font-extrabold text-ink transition-colors hover:text-sun"
          >
            Full methodology
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {EVIDENCE_LEVELS.map((level) => (
            <div key={level} className="rounded-2xl border border-line bg-cream/45 p-4">
              <EvidenceMeter level={level} />
              <p className="mt-2.5 text-[12.5px] leading-[1.65] text-ink-soft">
                {EVIDENCE_META[level].description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-4 rounded-2xl bg-ink px-5 py-5 text-paper sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper/10 text-butter">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-extrabold">Evidence level is about the ingredient, not the product.</p>
              <p className="mt-1 max-w-2xl text-[12.5px] leading-6 text-paper/70">
                A well-studied ingredient can sit low on a label or in a formula that wasn&apos;t
                tested for that benefit. Pills flag attributes and cautions — they are prompts to
                read the note, not safety scores.
              </p>
            </div>
          </div>
          <Link
            href="/methodology#filters"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full text-[12px] font-extrabold text-butter transition-colors hover:text-paper"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            How filter types work
          </Link>
        </div>
      </section>
    </div>
  );
}
