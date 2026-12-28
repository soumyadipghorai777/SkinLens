import type { Metadata } from "next";
import { IngredientExplorer } from "@/components/ingredient-explorer";
import { getCatalogStats, getIngredientList } from "@/lib/repository";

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

export const dynamic = "force-dynamic";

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
    <IngredientExplorer
      ingredients={ingredients}
      stats={{ productCount, uvCount, flagCount }}
      initialQuery={firstParam(params.q)}
      initialGroup={firstParam(params.group)}
    />
  );
}
