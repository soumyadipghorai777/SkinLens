import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EvidenceBars } from "@/components/EvidenceBars";
import {
  getCatalogStats,
  getIngredientDetail,
  getIngredientGroup,
  getIngredientList,
  getIngredientSlugs,
} from "@/lib/repository";
import { clampText as truncate } from "@/lib/format";
import { INGREDIENT_GROUP_META } from "@/lib/types";
import { EVIDENCE_META, INGREDIENT_FLAG_META } from "@/lib/vocab";

export const dynamicParams = true;
export const dynamic = "force-dynamic";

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

  const related = (await getIngredientList())
    .filter((item) => item.group === group && item.slug !== ingredient.slug)
    .sort(
      (a, b) =>
        b.usedInCount - a.usedInCount ||
        a.commonName.localeCompare(b.commonName, "en", { sensitivity: "base" }),
    )
    .slice(0, 4);

  return (
    <div>
      {/* Top Header Band */}
      <section className="bg-dot-grid border-b-[1.5px] border-[#0A0A0A] py-8 sm:py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <nav
            aria-label="Breadcrumb"
            className="mb-6 flex flex-wrap items-center gap-2 font-mono text-xs text-neutral-600"
          >
            <Link href="/" className="transition-colors hover:text-[#0284C7]">
              Home
            </Link>
            <span>/</span>
            <Link href="/ingredients" className="transition-colors hover:text-[#0284C7]">
              Ingredients
            </Link>
            <span>/</span>
            <span className="font-bold text-[#0A0A0A]" aria-current="page">
              {ingredient.commonName}
            </span>
          </nav>

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Left Header */}
            <div className="space-y-3 lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="border border-[#0A0A0A] bg-white px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-[#0A0A0A]">
                  {groupMeta.label}
                </span>
                <span className="border border-[#0A0A0A] bg-[#EBF5FF] px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-[#0A0A0A]">
                  {ingredient.role}
                </span>
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-[#0A0A0A] sm:text-5xl">
                {ingredient.commonName}
              </h1>
              <div className="font-mono text-sm text-neutral-600 sm:text-base">
                INCI name: {ingredient.inciName}
              </div>
              <p className="pt-1 text-base font-medium text-neutral-700">{groupMeta.description}</p>

              {ingredient.flags.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-2">
                  {ingredient.flags.map((flag) => (
                    <span
                      key={flag}
                      className="border border-[#0A0A0A] bg-white px-2.5 py-0.5 font-mono text-[11px] uppercase text-[#0A0A0A]"
                    >
                      {INGREDIENT_FLAG_META[flag]?.label ?? flag.replace(/_/g, " ")}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Right Evidence Card */}
            <div className="lg:col-span-4">
              <div className="card-3d bg-white p-5">
                <div className="mb-3 font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                  Evidence for this ingredient
                </div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="border border-[#0A0A0A] bg-[#0A0A0A] px-2.5 py-1 font-mono text-xs font-bold uppercase text-white">
                    {evidenceMeta.label}
                  </span>
                  <EvidenceBars level={ingredient.evidenceLevel} />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-neutral-700">
                  {evidenceMeta.description}
                </p>
                <div className="mt-4 border-t border-black/15 pt-3 font-mono text-xs text-neutral-600">
                  Used in {ingredient.usedInCount} of {stats.productCount} sunscreens in this
                  edition.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl space-y-12 px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Editorial Blocks */}
          <div className="space-y-6 lg:col-span-7">
            <div className="border-[1.5px] border-[#0A0A0A] bg-white p-6">
              <h2 className="mb-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0284C7]">
                In plain words
              </h2>
              <p className="text-sm leading-relaxed text-neutral-800 sm:text-base">
                {ingredient.whatItIs}
              </p>
            </div>

            <div className="border-[1.5px] border-[#0A0A0A] bg-white p-6">
              <h2 className="mb-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0284C7]">
                What it does for skin
              </h2>
              <p className="text-sm leading-relaxed text-neutral-800 sm:text-base">
                {ingredient.benefits}
              </p>
            </div>

            <div className="border-[1.5px] border-[#0A0A0A] bg-[#EBF5FF]/55 p-6">
              <h2 className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">
                <span>⚠</span> Watch-outs
              </h2>
              <p className="text-sm leading-relaxed text-neutral-800">{ingredient.watchOuts}</p>
            </div>

            <div className="border-[1.5px] border-[#0A0A0A] bg-white p-6">
              <h2 className="mb-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0284C7]">
                Best for
              </h2>
              <p className="text-sm leading-relaxed text-neutral-800 sm:text-base">
                {ingredient.bestFor}
              </p>
            </div>
          </div>

          {/* Found In List */}
          <div className="space-y-4 lg:col-span-5">
            <div className="border-b-[1.5px] border-[#0A0A0A] pb-3">
              <div className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0284C7]">
                Found in
              </div>
              <h2 className="mt-0.5 text-2xl font-bold tracking-tight text-[#0A0A0A]">
                {ingredient.products.length} sunscreen{ingredient.products.length === 1 ? "" : "s"}{" "}
                in this edition
              </h2>
              <p className="mt-1 text-xs text-neutral-600">
                Tap a product to see where it sits in the full ingredient list.
              </p>
            </div>

            <div className="space-y-3">
              {ingredient.products.length > 0 ? (
                ingredient.products.map((item) => (
                  <Link
                    key={`${item.productSlug}-${item.position}`}
                    href={`/products/${item.productSlug}`}
                    className="card-3d group flex w-full items-center justify-between gap-3 p-4 text-left"
                  >
                    <div>
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                        {item.brandName}
                      </div>
                      <div className="text-sm font-bold text-[#0A0A0A] transition-colors group-hover:text-[#0284C7]">
                        {item.productShortName}
                      </div>
                      <div className="mt-0.5 text-xs text-neutral-600">
                        Label position {item.position} — as written: &ldquo;{item.rawName}&rdquo;
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-[#0A0A0A]">→</span>
                  </Link>
                ))
              ) : (
                <div className="border border-[#0A0A0A]/30 bg-white p-4 text-xs text-neutral-600">
                  This ingredient appears in archived formulas within Edition 01.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Context Callout */}
        <div className="flex flex-col items-start justify-between gap-6 border-[1.5px] border-[#0A0A0A] bg-[#EBF5FF]/35 p-6 sm:p-8 md:flex-row md:items-center">
          <div className="max-w-3xl">
            <div className="mb-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0284C7]">
              Keep it in context
            </div>
            <p className="text-sm leading-relaxed text-neutral-800">
              Ingredient notes are general — they describe what an ingredient usually does, not what
              this particular formula does. Concentration, the other ingredients around it and whether
              the finished product was tested all matter.
            </p>
          </div>
          <Link
            href="/products"
            className="btn-3d whitespace-nowrap rounded-sm px-5 py-3 font-mono text-xs uppercase"
          >
            Browse sunscreens ↗
          </Link>
        </div>

        {/* More In This Group */}
        {related.length > 0 ? (
          <div className="border-t-[1.5px] border-[#0A0A0A] pt-6">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0284C7]">
                  Keep reading
                </div>
                <h2 className="mt-0.5 text-2xl font-bold tracking-tight text-[#0A0A0A]">
                  More {groupMeta.label.toLowerCase()}
                </h2>
              </div>
              <Link
                href={`/ingredients?group=${group}`}
                className="text-xs font-bold text-[#0A0A0A] underline underline-offset-4 hover:text-[#0284C7]"
              >
                See the whole group →
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((item) => (
                <Link
                  key={item.slug}
                  href={`/ingredients/${item.slug}`}
                  className="card-3d flex flex-col justify-between p-4"
                >
                  <div>
                    <span className="border border-[#0A0A0A] bg-[#EBF5FF] px-2 py-0.5 font-mono text-[10px] uppercase text-[#0A0A0A]">
                      {EVIDENCE_META[item.evidenceLevel].label}
                    </span>
                    <h3 className="mt-2.5 text-base font-bold text-[#0A0A0A]">
                      {item.commonName}
                    </h3>
                    <div className="mt-0.5 line-clamp-1 font-mono text-[11px] text-neutral-500">
                      {item.inciName}
                    </div>
                    <p className="mt-2 text-xs text-neutral-600">{item.role}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-black/10 pt-3 font-mono text-[11px] text-neutral-600">
                    <span>Used in {item.usedInCount} formulas</span>
                    <span>→</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
