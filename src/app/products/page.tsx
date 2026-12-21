import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { CatalogExplorer } from "@/components/catalog-explorer";
import { getCatalogStats, getProductSummaries } from "@/lib/repository";

export async function generateMetadata(): Promise<Metadata> {
  const stats = await getCatalogStats();
  return {
    title: `${stats.productCount} bestselling sunscreens, decoded`,
    description: `Browse the full ingredient lists of ${stats.productCount} bestselling Indian sunscreens. Filter by skin type, concern, fragrance, or search any declared ingredient.`,
  };
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export const revalidate = 60;

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const products = await getProductSummaries();
  const stats = await getCatalogStats();

  return (
    <div className="page-container pb-12 pt-10 sm:pt-14">
      <header className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="pill bg-ink text-paper">
            <Sparkles className="h-3.5 w-3.5 text-butter" />
            The Sunscreen Edit
          </span>
          <span className="text-[12px] font-bold text-muted">
            {stats.productCount} formulas · {stats.ingredientCount} ingredients · checked Dec 2026
          </span>
        </div>
        <h1 className="display-title mt-5 text-[2.65rem] leading-[1.03] text-ink sm:text-6xl">
          Find a sunscreen that{" "}
          <span className="italic text-sun">actually fits your skin.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-[15px] leading-7 text-ink-soft sm:text-base">
          Every list here comes from the brand or pack, mapped ingredient by ingredient. Search
          for an active you love, filter out fragrance, or see which labels still need a pack
          check.
        </p>
      </header>

      <div className="mt-8">
        <CatalogExplorer
          products={products}
          initial={{
            query: firstParam(params.q),
            skin: firstParam(params.skin),
            concern: firstParam(params.concern),
            source: firstParam(params.source),
            fragrance: firstParam(params.fragrance),
            sort: firstParam(params.sort),
          }}
        />
      </div>

      <div className="mt-10 flex flex-col gap-3 rounded-[1.75rem] border border-line bg-paper/70 px-5 py-5 text-[13px] leading-6 text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="max-w-3xl">
          <span className="font-extrabold text-ink">A quick reminder:</span> an ingredient list
          tells you what is in the formula, not how much — except that ingredients appear in
          descending order up to 1%. SPF and PA ratings still depend on the full formula and
          testing. Always check the pack in your hand.
        </p>
        <span className="inline-flex shrink-0 items-center gap-2 text-[12px] font-extrabold uppercase tracking-[0.14em] text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-sun" />
          {stats.claimCount} claims checked
        </span>
      </div>
    </div>
  );
}
