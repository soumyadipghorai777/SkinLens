import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetailView } from "@/components/product-detail-view";
import {
  getProductDetail,
  getProductSlugs,
  getProductSummaries,
} from "@/lib/repository";
import type { ProductSummary } from "@/lib/types";

export const dynamicParams = true;
export const dynamic = "force-dynamic";

export async function generateStaticParams() {
  return (await getProductSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductDetail(slug);
  if (!product) return { title: "Sunscreen not found" };
  return {
    title: `${product.brandName} ${product.shortName} — ingredients & claim check`,
    description: `${product.spf} ${product.pa} sunscreen with ${product.ingredientCount} declared ingredients. Read the full INCI list, ingredient explanations and claim check.`,
  };
}

async function getRelatedProducts(product: ProductSummary): Promise<ProductSummary[]> {
  return (await getProductSummaries())
    .filter((item) => item.slug !== product.slug)
    .map((item) => {
      const concernOverlap = item.concerns.filter((concern) =>
        product.concerns.includes(concern),
      ).length;
      const skinOverlap = item.skinTypes.filter((skin) => product.skinTypes.includes(skin)).length;
      const score =
        concernOverlap * 3 +
        skinOverlap +
        (item.filterProfile.kind === product.filterProfile.kind ? 2 : 0) +
        (item.brandSlug === product.brandSlug ? 5 : 0);
      return { item, score };
    })
    .sort((a, b) => b.score - a.score || a.item.sortOrder - b.item.sortOrder)
    .slice(0, 3)
    .map(({ item }) => item);
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductDetail(slug);
  if (!product) notFound();

  const related = await getRelatedProducts(product);

  return <ProductDetailView product={product} related={related} />;
}
