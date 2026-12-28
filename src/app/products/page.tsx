import type { Metadata } from "next";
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

export const dynamic = "force-dynamic";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const products = await getProductSummaries();
  const stats = await getCatalogStats();

  return (
    <CatalogExplorer
      products={products}
      stats={{
        productCount: stats.productCount,
        ingredientCount: stats.ingredientCount,
        claimCount: stats.claimCount,
      }}
      initial={{
        query: firstParam(params.q),
        skin: firstParam(params.skin),
        concern: firstParam(params.concern),
        source: firstParam(params.source),
        fragrance: firstParam(params.fragrance),
        sort: firstParam(params.sort),
        brand: firstParam(params.brand),
        spf: firstParam(params.spf),
        priceMin: firstParam(params.priceMin),
        priceMax: firstParam(params.priceMax),
      }}
    />
  );
}
