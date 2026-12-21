import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  ChevronRight,
  CircleCheck,
  ShieldAlert,
  Sun,
  TriangleAlert,
} from "lucide-react";
import { EvidenceMeter, EvidencePill, FlagChips } from "@/components/badges";
import {
  getCatalogStats,
  getIngredientDetail,
  getIngredientGroup,
  getIngredientList,
  getIngredientSlugs,
} from "@/lib/repository";
import { getAccent } from "@/lib/accents";
import { clampText as truncate } from "@/lib/format";
import { INGREDIENT_GROUP_META } from "@/lib/types";
import { EVIDENCE_META } from "@/lib/vocab";

export const dynamicParams = true;
export const revalidate = 60;

export async function generateStaticParams() {
  return (await getIngredientSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const ingredient = await getIngredientDetail(slug);
  if (!ingredient) return { title: "Ingredient not found" };
  return {
    title: `${ingredient.commonName} — what it is and what it does`,
    description: truncate(
      `${ingredient.commonName} (${ingredient.inciName}): ${ingredient.whatItIs} ${ingredient.benefits}`,
      180,
    ),
  };
}

export default async function IngredientDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ingredient = await getIngredientDetail(slug);
  if (!ingredient) notFound();

  const stats = await getCatalogStats();
  const group = getIngredientGroup(ingredient);
  const groupMeta = INGREDIENT_GROUP_META[group];
  const evidenceMeta = EVIDENCE_META[ingredient.evidenceLevel];
  const isUvFilter = ingredient.flags.includes("uv_filter");

  const related = (await getIngredientList())
    .filter((item) => item.group === group && item.slug !== ingredient.slug)
    .sort(
      (a, b) =>
        b.usedInCount - a.usedInCount ||
        a.commonName.localeCompare(b.commonName, "en", { sensitivity: "base" }),
    )
    .slice(0, 4);

  return (
    <div className="page-container pb-12 pt-6">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-[12px] font-bold text-muted"
      >
        <Link href="/" className="rounded-full px-1 transition-colors hover:text-ink">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <Link href="/ingredients" className="rounded-full px-1 transition-colors hover:text-ink">
          Ingredients
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate px-1 text-ink-soft" aria-current="page">
          {ingredient.commonName}
        </span>
      </nav>

      {/* Ingredient header */}
      <header className="relative mt-5 overflow-hidden rounded-[2.5rem] border border-line bg-paper p-6 sm:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-butter/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-12 h-52 w-52 rounded-full border border-sun/20"
        />

        <div className="relative grid gap-7 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={
                  group === "uv_filters"
                    ? "pill bg-butter-soft px-3 py-1.5 text-[#6e470b]"
                    : "pill bg-cream px-3 py-1.5 text-ink-soft"
                }
              >
                {groupMeta.label}
              </span>
              {isUvFilter ? (
                <span className="pill bg-sun-soft px-3 py-1.5 text-[#93401f]">
                  <Sun className="h-3.5 w-3.5" strokeWidth={2.4} />
                  UV filter
                </span>
              ) : null}
            </div>

            <h1 className="display-title mt-4 text-[2.7rem] leading-[1.02] text-ink sm:text-[3.6rem]">
              {ingredient.commonName}
            </h1>
            <p className="mt-3 break-words text-[12.5px] font-semibold leading-6 text-muted">
              INCI name: <span className="text-ink-soft">{ingredient.inciName}</span>
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="pill bg-ink px-3.5 py-1.5 text-paper">{ingredient.role}</span>
              <FlagChips flags={ingredient.flags} exclude={["uv_filter"]} max={8} />
            </div>
          </div>

          <div className="flex h-full flex-col justify-between gap-4 rounded-[1.75rem] border border-line bg-cream/55 p-5">
            <div>
              <p className="eyebrow">Evidence for this ingredient</p>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <EvidenceMeter level={ingredient.evidenceLevel} showLabel={false} />
                <p className="font-display text-[1.35rem] font-semibold leading-none text-ink">
                  {evidenceMeta.label}
                </p>
              </div>
              <p className="mt-3 text-[12.5px] leading-6 text-ink-soft">
                {evidenceMeta.description}
              </p>
            </div>
            <p className="border-t border-line pt-3.5 text-[12px] leading-5 text-muted">
              Used in{" "}
              <span className="font-extrabold text-ink">{ingredient.usedInCount}</span> of{" "}
              {stats.productCount} sunscreens in this edition.
            </p>
          </div>
        </div>
      </header>

      {/* Body */}
      <div className="mt-7 grid gap-7 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] lg:items-start">
        <div className="space-y-4">
          <section className="rounded-[1.9rem] border border-line bg-paper p-6 sm:p-8">
            <p className="eyebrow">In plain words</p>
            <p className="mt-3 font-display text-[1.45rem] font-medium leading-[1.42] tracking-[-0.01em] text-ink sm:text-[1.65rem]">
              {ingredient.whatItIs}
            </p>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-[1.75rem] border border-[#c9dfd2] bg-moss-soft/55 p-6">
              <p className="flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#1f5140]">
                <CircleCheck className="h-4 w-4" strokeWidth={2.3} />
                What it does for skin
              </p>
              <p className="mt-3 text-[14px] leading-[1.75] text-ink-soft">
                {ingredient.benefits}
              </p>
            </section>

            <section className="rounded-[1.75rem] border border-[#ead9c0] bg-[#fbf4e9] p-6">
              <p className="flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#7a4d0c]">
                <TriangleAlert className="h-4 w-4" strokeWidth={2.3} />
                Watch-outs
              </p>
              <p className="mt-3 text-[14px] leading-[1.75] text-ink-soft">
                {ingredient.watchOuts}
              </p>
            </section>
          </div>

          <section className="rounded-[1.75rem] border border-line bg-paper p-6 sm:p-7">
            <p className="eyebrow">Best for</p>
            <p className="mt-3 text-[14.5px] leading-[1.75] text-ink-soft">
              {ingredient.bestFor}
            </p>
          </section>

          <div className="rounded-[1.75rem] bg-ink p-5 text-paper sm:p-6">
            <p className="flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-butter">
              <ShieldAlert className="h-4 w-4" />
              Keep it in context
            </p>
            <p className="mt-2.5 text-[13px] leading-6 text-paper/75">
              Ingredient notes are general — they describe what an ingredient usually does, not
              what this particular formula does. Concentration, the other ingredients around it and
              whether the finished product was tested all matter. A well-studied ingredient near the
              end of a label may be present in a tiny amount, and a “minimal evidence” ingredient
              can still be essential for texture or stability.
            </p>
          </div>
        </div>

        {/* Found in */}
        <aside aria-label="Sunscreens containing this ingredient">
          <div className="rounded-[1.9rem] border border-line bg-paper p-5 sm:p-6 lg:sticky lg:top-24">
            <p className="eyebrow">Found in</p>
            <h2 className="mt-2 font-display text-[1.7rem] font-semibold leading-[1.12] text-ink">
              {ingredient.usedInCount}{" "}
              {ingredient.usedInCount === 1 ? "sunscreen" : "sunscreens"} in this edition
            </h2>
            <p className="mt-2 text-[12px] leading-5 text-muted">
              Tap a product to see where it sits in the full ingredient list.
            </p>

            {ingredient.products.length > 0 ? (
              <ul className="thin-scrollbar mt-4 max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
                {ingredient.products.map((product) => {
                  const accent = getAccent(product.accent);
                  return (
                    <li key={product.productSlug}>
                      <Link
                        href={`/products/${product.productSlug}#ingredients`}
                        className="group flex items-start gap-3 rounded-2xl border border-transparent p-2.5 transition-colors hover:border-line hover:bg-cream/60"
                      >
                        <span
                          className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-black/[0.06]"
                          style={{ background: accent.bg, color: accent.ink }}
                          aria-hidden="true"
                        >
                          <Sun className="h-4 w-4" strokeWidth={1.9} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10px] font-extrabold uppercase tracking-[0.14em] text-muted">
                            {product.brandName}
                          </span>
                          <span className="mt-0.5 block text-[13px] font-extrabold leading-[1.35] text-ink transition-colors group-hover:text-moss">
                            {product.productShortName}
                          </span>
                          <span className="mt-1 block text-[11px] font-semibold leading-4 text-muted">
                            Label position {product.position} · as written: “{product.rawName}”
                          </span>
                        </span>
                        <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-4 rounded-2xl bg-cream/70 p-4 text-[13px] leading-6 text-ink-soft">
                This ingredient isn&apos;t listed in any of the sunscreens in this edition yet.
              </p>
            )}

            <div className="mt-4 border-t border-line pt-4">
              <Link
                href="/products"
                className="inline-flex items-center gap-1.5 rounded-full text-[12.5px] font-extrabold text-ink transition-colors hover:text-sun"
              >
                Browse all {stats.productCount} sunscreens
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {/* Related */}
      {related.length > 0 ? (
        <section className="mt-14" aria-labelledby="related-heading">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Keep reading</p>
              <h2
                id="related-heading"
                className="mt-2 font-display text-[2rem] font-semibold leading-[1.1] text-ink"
              >
                More {group === "uv_filters" ? "UV filters" : groupMeta.shortLabel.toLowerCase()}
              </h2>
            </div>
            <Link
              href={`/ingredients?group=${group}`}
              className="btn-secondary !px-5 !py-2.5 text-[13px]"
            >
              See the whole group
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {related.map((item) => (
              <Link
                key={item.slug}
                href={`/ingredients/${item.slug}`}
                className="group flex h-full flex-col rounded-[1.6rem] border border-line bg-paper p-5 transition duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-[0_26px_50px_-36px_rgba(22,37,31,0.45)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <EvidencePill level={item.evidenceLevel} />
                  <ArrowUpRight className="h-4 w-4 text-muted transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
                </div>
                <h3 className="mt-4 font-display text-[1.32rem] font-semibold leading-[1.16] text-ink transition-colors group-hover:text-moss">
                  {item.commonName}
                </h3>
                <p className="mt-1 break-words text-[11px] font-semibold leading-4 text-muted">
                  {item.inciName}
                </p>
                <p className="mt-3 line-clamp-3 text-[12.5px] leading-[1.65] text-ink-soft">
                  {item.role}
                </p>
                <p className="mt-auto pt-4 text-[11px] font-extrabold text-muted">
                  In {item.usedInCount} {item.usedInCount === 1 ? "sunscreen" : "sunscreens"}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
