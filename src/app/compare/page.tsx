import type { Metadata } from "next";
import { GitCompareArrows } from "lucide-react";
import { CompareExplorer } from "@/components/compare-explorer";
import { getCompareSnapshots } from "@/lib/repository";

export const metadata: Metadata = {
  title: "Compare sunscreens — filters, fragrance & claims side by side",
  description:
    "Compare up to three bestselling Indian sunscreens by UV filters, fragrance, pregnancy flags, shared ingredients, Claim Check statuses and indicative price.",
};

const DEFAULT_COMPARE = [
  "minimalist-multi-vitamin-sunscreen",
  "requil-ultra-matte-dry-touch-sunscreen",
  "derma-co-hyaluronic-sunscreen-aqua-gel",
];

export const revalidate = 60;

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.products) ? params.products[0] : params.products;
  const snapshots = await getCompareSnapshots();
  const valid = new Set(snapshots.map((product) => product.slug));

  let initialSlugs: string[];
  if (raw === undefined) {
    initialSlugs = DEFAULT_COMPARE.filter((slug) => valid.has(slug));
  } else {
    initialSlugs = raw
      .split(",")
      .map((slug) => slug.trim())
      .filter((slug) => valid.has(slug))
      .filter((slug, index, list) => list.indexOf(slug) === index)
      .slice(0, 3);
  }

  return (
    <div className="page-container pb-12 pt-10 sm:pt-14">
      <header className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="pill bg-ink px-3.5 py-1.5 text-paper">
            <GitCompareArrows className="h-3.5 w-3.5 text-butter" />
            Compare
          </span>
          <span className="text-[12px] font-bold text-muted">
            Up to 3 sunscreens · labels side by side
          </span>
        </div>
        <h1 className="display-title mt-5 text-[2.65rem] leading-[1.03] text-ink sm:text-6xl">
          Two labels. <span className="italic text-sun">Zero guesswork.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-[15px] leading-7 text-ink-soft sm:text-base">
          Line up two or three sunscreens and let the declared formula do the talking: UV filters,
          fragrance, pregnancy notes, shared ingredients, claim checks and pack price in one view.
        </p>
      </header>

      <div className="mt-8">
        <CompareExplorer products={snapshots} initialSlugs={initialSlugs} />
      </div>
    </div>
  );
}
