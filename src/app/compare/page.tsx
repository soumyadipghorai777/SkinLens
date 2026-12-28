import type { Metadata } from "next";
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

export const dynamic = "force-dynamic";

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

  return <CompareExplorer products={snapshots} initialSlugs={initialSlugs} />;
}
