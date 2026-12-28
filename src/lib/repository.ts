import "server-only";

import { cache } from "react";
import { createPublicSupabaseClient } from "./supabase/server";
import {
  CLAIM_STATUSES,
  parsePipeList,
  type ClaimStatus,
  type EvidenceLevel,
  type IngredientFlag,
  type SkinConcern,
  type SkinType,
  type SourceType,
  type VerificationStatus,
} from "./vocab";
import type {
  CatalogData,
  CatalogStats,
  Claim,
  ClaimCounts,
  CompareIngredient,
  CompareProduct,
  CompareSnapshot,
  FilterInfo,
  FilterProfile,
  Ingredient,
  IngredientDetail,
  IngredientGroup,
  IngredientGroupKey,
  IngredientListItem,
  ProductDetail,
  ProductEvidence,
  ProductSummary,
  Reference,
  Source,
} from "./types";

/* ------------------------------------------------------------------ */
/* Raw row shapes (snake_case, exactly as stored in SQLite)            */
/* ------------------------------------------------------------------ */

type ProductRow = {
  id: number;
  slug: string;
  name: string;
  short_name: string;
  size_value: number | null;
  size_unit: string | null;
  mrp_inr: number | null;
  price_checked_on: string | null;
  spf: string | null;
  pa: string | null;
  format: string | null;
  finish: string | null;
  description: string;
  hero_ingredients: string | null;
  best_for: string | null;
  not_ideal_for: string | null;
  skin_types: string | null;
  concerns: string | null;
  ingredient_source_title: string;
  ingredient_source_url: string;
  ingredients_checked_on: string;
  verification_status: VerificationStatus;
  source_notes: string | null;
  accent: string;
  is_featured: number;
  sort_order: number;
  brand_slug: string;
  brand_name: string;
  category_slug: string;
  image_url: string | null;
  image_credit: string | null;
};

type IngredientRow = {
  id: number;
  slug: string;
  inci_name: string;
  common_name: string;
  role: string;
  what_it_is: string;
  benefits: string;
  watch_outs: string;
  best_for: string;
  evidence_level: EvidenceLevel;
  flags: string | null;
};

type ProductIngredientRow = {
  product_id: number;
  ingredient_id: number;
  position: number;
  sub_position: number;
  raw_name: string;
};

type ClaimRow = {
  id: number;
  product_id: number;
  sort_order: number;
  claim_text: string;
  status: ClaimStatus;
  headline: string;
  detail: string;
  source_url: string | null;
  product_slug: string;
};

type SourceRow = {
  id: number;
  product_id: number | null;
  title: string;
  publisher: string | null;
  url: string;
  source_type: SourceType;
  accessed_on: string | null;
  notes: string | null;
  product_slug: string | null;
};

type ReferenceRow = {
  id: number;
  title: string;
  publisher: string | null;
  url: string;
  note: string | null;
  sort_order: number;
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function emptyClaimCounts(): ClaimCounts {
  return {
    supported: 0,
    partly_supported: 0,
    unverified: 0,
    caution: 0,
    total: 0,
  };
}

function emptyFilterProfile(): FilterProfile {
  return {
    total: 0,
    mineral: 0,
    chemical: 0,
    newGen: 0,
    oldGen: 0,
    kind: "chemical",
    kindLabel: "Chemical-only",
    hasBroadSpectrum: false,
  };
}

function mapIngredient(row: IngredientRow): Ingredient {
  return {
    id: row.id,
    slug: row.slug,
    inciName: row.inci_name,
    commonName: row.common_name,
    role: row.role,
    whatItIs: row.what_it_is,
    benefits: row.benefits,
    watchOuts: row.watch_outs,
    bestFor: row.best_for,
    evidenceLevel: row.evidence_level,
    flags: parsePipeList<IngredientFlag>(row.flags),
  };
}

function mapClaim(row: ClaimRow): Claim {
  return {
    id: row.id,
    sortOrder: row.sort_order,
    claimText: row.claim_text,
    status: row.status,
    headline: row.headline,
    detail: row.detail,
    sourceUrl: row.source_url,
  };
}

function mapSource(row: SourceRow): Source {
  return {
    id: row.id,
    title: row.title,
    publisher: row.publisher,
    url: row.url,
    sourceType: row.source_type,
    accessedOn: row.accessed_on,
    notes: row.notes,
  };
}

function groupBy<T, K>(items: T[], getKey: (item: T) => K | null): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const key = getKey(item);
    if (key === null) continue;
    const bucket = map.get(key);
    if (bucket) bucket.push(item);
    else map.set(key, [item]);
  }
  return map;
}

/**
 * Broad grouping used by the ingredient directory.
 * Precedence matters: a preservative with antioxidant properties belongs with
 * preservatives, while a UV filter always belongs with UV filters.
 */
export function getIngredientGroup(ingredient: Ingredient): IngredientGroupKey {
  const flags = new Set(ingredient.flags);
  if (flags.has("uv_filter")) return "uv_filters";

  const role = ingredient.role.toLowerCase();
  if (
    flags.has("fragrance") ||
    flags.has("undisclosed_blend") ||
    role.includes("preservative") ||
    role.includes("antimicrobial") ||
    ingredient.slug === "benzyl-alcohol"
  ) {
    return "preservatives";
  }

  if (
    ["brightening", "barrier_support", "soothing", "cooling", "colorant", "antioxidant"].some(
      (flag) => flags.has(flag as IngredientFlag),
    )
  ) {
    return "actives";
  }

  if (flags.has("hydrating") || flags.has("emollient")) return "hydrators";
  return "texture";
}

function buildFilterData(filters: FilterInfo[]): FilterProfile {
  if (filters.length === 0) return emptyFilterProfile();
  // Single pass: count all flag types in one loop instead of 4 separate .filter() calls
  let mineral = 0;
  let chemical = 0;
  let newGen = 0;
  let oldGen = 0;
  for (const filter of filters) {
    if (filter.flags.includes("uv_mineral")) mineral += 1;
    if (filter.flags.includes("uv_chemical")) chemical += 1;
    if (filter.flags.includes("uv_new_gen")) newGen += 1;
    if (filter.flags.includes("uv_old_gen")) oldGen += 1;
  }
  const kind: FilterProfile["kind"] =
    mineral > 0 && chemical > 0 ? "hybrid" : mineral > 0 ? "mineral" : "chemical";
  return {
    total: filters.length,
    mineral,
    chemical,
    newGen,
    oldGen,
    kind,
    kindLabel:
      kind === "hybrid" ? "Hybrid filters" : kind === "mineral" ? "Mineral-only" : "Chemical-only",
    hasBroadSpectrum: filters.some((filter) => filter.flags.includes("uv_broad_spectrum")),
  };
}

/* ------------------------------------------------------------------ */
/* Catalog loading (cached per request)                                */
/* ------------------------------------------------------------------ */

const PAGE_SIZE = 1000;

async function fetchAllRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>,
  tableName: string,
): Promise<T[]> {
  const rows: T[] = [];
  let from = 0;
  while (true) {
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await fetchPage(from, to);
    if (error) throw new Error(`Supabase ${tableName} error: ${error.message}`);
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return rows;
}

const loadCatalog = cache(async (): Promise<CatalogData> => {
  const supabase = createPublicSupabaseClient();

  const [
    brandRows,
    categoryRows,
    rawProductRows,
    ingredientRows,
    productIngredientRows,
    rawClaimRows,
    rawSourceRows,
    referenceRows,
  ] = await Promise.all([
    fetchAllRows<{ id: number; slug: string; name: string }>(
      (from, to) => supabase.from("brands").select("id, slug, name").order("id", { ascending: true }).range(from, to),
      "brands",
    ),
    fetchAllRows<{ id: number; slug: string }>(
      (from, to) => supabase.from("categories").select("id, slug").order("id", { ascending: true }).range(from, to),
      "categories",
    ),
    fetchAllRows<ProductRow>(
      (from, to) =>
        supabase
          .from("products")
          .select("*")
          .order("sort_order", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      "products",
    ),
    fetchAllRows<IngredientRow>(
      (from, to) =>
        supabase
          .from("ingredients")
          .select("*")
          .order("inci_name", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      "ingredients",
    ),
    fetchAllRows<ProductIngredientRow>(
      (from, to) =>
        supabase
          .from("product_ingredients")
          .select("product_id, ingredient_id, position, sub_position, raw_name")
          .order("product_id", { ascending: true })
          .order("position", { ascending: true })
          .order("sub_position", { ascending: true })
          .range(from, to),
      "product_ingredients",
    ),
    fetchAllRows<Omit<ClaimRow, "product_slug">>(
      (from, to) =>
        supabase
          .from("claims")
          .select("id, product_id, sort_order, claim_text, status, headline, detail, source_url")
          .order("sort_order", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      "claims",
    ),
    fetchAllRows<Omit<SourceRow, "product_slug">>(
      (from, to) =>
        supabase
          .from("sources")
          .select("id, product_id, title, publisher, url, source_type, accessed_on, notes")
          .order("id", { ascending: true })
          .range(from, to),
      "sources",
    ),
    fetchAllRows<ReferenceRow>(
      (from, to) =>
        supabase
          .from("references")
          .select("*")
          .order("sort_order", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
      "references",
    ),
  ]);

  const brandById = new Map<number, { slug: string; name: string }>();
  for (const b of brandRows) brandById.set(b.id, { slug: b.slug, name: b.name });

  const categoryById = new Map<number, string>();
  for (const c of categoryRows) categoryById.set(c.id, c.slug);

  const productSlugById = new Map<number, string>();
  const productRows: ProductRow[] = rawProductRows.map((p) => {
    const raw = p as ProductRow & { brand_id?: number; category_id?: number };
    const brand = brandById.get(raw.brand_id as number) ?? { slug: "", name: "" };
    productSlugById.set(raw.id, raw.slug);
    return {
      ...raw,
      brand_slug: brand.slug,
      brand_name: brand.name,
      category_slug: categoryById.get(raw.category_id as number) ?? "",
    };
  });

  const claimRows: ClaimRow[] = rawClaimRows.map((c) => ({
    ...c,
    product_slug: productSlugById.get(c.product_id) ?? "",
  }));

  const sourceRows: SourceRow[] = rawSourceRows.map((s) => ({
    ...s,
    product_slug: s.product_id != null ? (productSlugById.get(s.product_id) ?? null) : null,
  }));

  const ingredientsById = new Map<number, Ingredient>();
  const baseIngredients: Ingredient[] = ingredientRows.map((row) => {
    const ingredient = mapIngredient(row);
    ingredientsById.set(ingredient.id, ingredient);
    return ingredient;
  });

  const piByProduct = groupBy(productIngredientRows, (row) => row.product_id);
  const claimsByProduct = groupBy(claimRows, (row) => row.product_slug);
  const sourcesByProduct = groupBy(sourceRows, (row) => row.product_slug);

  const allProducts: ProductDetail[] = productRows.map((row) => {
    const piRows = piByProduct.get(row.id) ?? [];
    const groups: IngredientGroup[] = [];

    for (const pi of piRows) {
      const ingredient = ingredientsById.get(pi.ingredient_id);
      if (!ingredient) continue;
      let group = groups[groups.length - 1];
      if (!group || group.position !== pi.position) {
        group = { position: pi.position, entries: [] };
        groups.push(group);
      }
      group.entries.push({
        position: pi.position,
        subPosition: pi.sub_position,
        rawName: pi.raw_name,
        ingredient,
      });
    }

    // Unique ingredients in label order (repeats such as titanium dioxide in two
    // places are counted once for summaries, but remain visible in the full list).
    const uniqueIngredients: Ingredient[] = [];
    const seen = new Set<number>();
    for (const pi of piRows) {
      if (seen.has(pi.ingredient_id)) continue;
      const ingredient = ingredientsById.get(pi.ingredient_id);
      if (!ingredient) continue;
      seen.add(pi.ingredient_id);
      uniqueIngredients.push(ingredient);
    }

    const filters: FilterInfo[] = uniqueIngredients
      .filter((ingredient) => ingredient.flags.includes("uv_filter"))
      .map((ingredient) => {
        const firstRow = piRows.find((pi) => pi.ingredient_id === ingredient.id);
        return {
          slug: ingredient.slug,
          commonName: ingredient.commonName,
          inciName: ingredient.inciName,
          flags: ingredient.flags,
          position: firstRow?.position ?? 0,
        };
      });

    const filterProfile = buildFilterData(filters);

    const evidence: ProductEvidence = {
      hasFragrance: uniqueIngredients.some((ingredient) => ingredient.flags.includes("fragrance")),
      fragranceIngredients: uniqueIngredients
        .filter((ingredient) => ingredient.flags.includes("fragrance"))
        .map((ingredient) => ingredient.commonName),
      hasPregnancyNote: uniqueIngredients.some((ingredient) =>
        ingredient.flags.includes("pregnancy_consult"),
      ),
      pregnancyIngredients: uniqueIngredients
        .filter((ingredient) => ingredient.flags.includes("pregnancy_consult"))
        .map((ingredient) => ingredient.commonName),
      hasUndisclosedBlend: uniqueIngredients.some((ingredient) =>
        ingredient.flags.includes("undisclosed_blend"),
      ),
      isTinted: uniqueIngredients.some((ingredient) => ingredient.flags.includes("colorant")),
    };

    const claims = (claimsByProduct.get(row.slug) ?? []).map(mapClaim);
    const claimCounts = emptyClaimCounts();
    for (const claim of claims) {
      claimCounts[claim.status] += 1;
      claimCounts.total += 1;
    }

    const sources = (sourcesByProduct.get(row.slug) ?? []).map(mapSource);

    const searchText = [
      row.name,
      row.short_name,
      row.brand_name,
      row.hero_ingredients,
      row.best_for,
      row.format,
      row.finish,
      row.spf,
      row.pa,
      ...uniqueIngredients.flatMap((ingredient) => [
        ingredient.inciName,
        ingredient.commonName,
        ingredient.role,
      ]),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      shortName: row.short_name,
      brandSlug: row.brand_slug,
      brandName: row.brand_name,
      categorySlug: row.category_slug,
      sizeValue: row.size_value,
      sizeUnit: row.size_unit,
      mrpInr: row.mrp_inr,
      priceCheckedOn: row.price_checked_on,
      spf: row.spf,
      pa: row.pa,
      format: row.format,
      finish: row.finish,
      description: row.description,
      heroIngredients: row.hero_ingredients,
      bestFor: row.best_for,
      notIdealFor: row.not_ideal_for,
      skinTypes: parsePipeList<SkinType>(row.skin_types),
      concerns: parsePipeList<SkinConcern>(row.concerns),
      ingredientSourceTitle: row.ingredient_source_title,
      ingredientSourceUrl: row.ingredient_source_url,
      ingredientsCheckedOn: row.ingredients_checked_on,
      verificationStatus: row.verification_status,
      sourceNotes: row.source_notes,
      accent: row.accent || "sage",
      isFeatured: row.is_featured === 1,
      sortOrder: row.sort_order,
      filters,
      filterProfile,
      evidence,
      claimCounts,
      ingredientCount: uniqueIngredients.length,
      labelPositionCount: groups.length,
      searchText,
      groups,
      claims,
      sources,
      imageUrl: row.image_url,
      imageCredit: row.image_credit,
    };
  });

  // A product is only published once its declared ingredient list is linked. Rows
  // created by a partial ingest (or awaiting ingredients) stay out of the public
  // catalogue instead of rendering an empty "0 ingredients" page.
  const products: ProductDetail[] = allProducts.filter((product) => product.groups.length > 0);
  const visibleProductIds = new Set(products.map((product) => product.id));

  // Count in how many distinct sunscreens each ingredient appears.
  // O(n) single pass: for each product, track seen ingredient IDs, then increment global count.
  // ponytail: global lock — this is a per-request cache; for production-scale throughput,
  // consider per-account locks or a DB-aggregated count (GROUP BY ingredient_id HAVING count > 0).
  const usedInCount = new Map<number, number>();
  for (const product of products) {
    const seen = new Set<number>();
    for (const group of product.groups) {
      for (const entry of group.entries) {
        if (seen.has(entry.ingredient.id)) continue;
        seen.add(entry.ingredient.id);
        usedInCount.set(entry.ingredient.id, (usedInCount.get(entry.ingredient.id) ?? 0) + 1);
      }
    }
  }

  const ingredients = baseIngredients.map((ingredient) => ({
    ...ingredient,
    usedInCount: usedInCount.get(ingredient.id) ?? 0,
  }));

  const references: Reference[] = referenceRows.map((row) => ({
    id: row.id,
    title: row.title,
    publisher: row.publisher,
    url: row.url,
    note: row.note,
    sortOrder: row.sort_order,
  }));

  const generalSources = sourceRows.filter((row) => row.product_id === null).map(mapSource);

  const totals = emptyClaimCounts();
  const claimCount = products.reduce((sum, product) => {
    for (const status of CLAIM_STATUSES) {
      totals[status] += product.claimCounts[status];
    }
    totals.total += product.claimCounts.total;
    return sum + product.claimCounts.total;
  }, 0);

  const stats: CatalogStats = {
    productCount: products.length,
    ingredientCount: ingredients.length,
    claimCount,
    labelEntryCount: productIngredientRows.filter((row) => visibleProductIds.has(row.product_id)).length,
    brandCount: new Set(products.map((product) => product.brandSlug).filter(Boolean)).size,
    conflictCount: products.filter(
      (product) => product.verificationStatus === "cross_checked_with_conflicts",
    ).length,
    fragranceCount: products.filter((product) => product.evidence.hasFragrance).length,
    mineralOnlyCount: products.filter((product) => product.filterProfile.kind === "mineral").length,
    claimCounts: totals,
  };

  return { products, ingredients, references, generalSources, stats };
});

/* ------------------------------------------------------------------ */
/* Public queries                                                      */
/* ------------------------------------------------------------------ */

function toSummary(product: ProductDetail): ProductSummary {
  const { groups: _groups, claims: _claims, sources: _sources, ...summary } = product;
  void _groups;
  void _claims;
  void _sources;
  return summary;
}

export async function getCatalog(): Promise<CatalogData> {
  return loadCatalog();
}

export async function getCatalogStats(): Promise<CatalogStats> {
  return (await loadCatalog()).stats;
}

export async function getProductSummaries(): Promise<ProductSummary[]> {
  return (await loadCatalog()).products.map(toSummary);
}

export async function getFeaturedProducts(limit = 6): Promise<ProductSummary[]> {
  return (await loadCatalog())
    .products.filter((product) => product.isFeatured)
    .slice(0, limit)
    .map(toSummary);
}

export async function getProductDetail(slug: string): Promise<ProductDetail | null> {
  return (await loadCatalog()).products.find((product) => product.slug === slug) ?? null;
}

export async function getProductSlugs(): Promise<string[]> {
  return (await loadCatalog()).products.map((product) => product.slug);
}

export async function getIngredientList(): Promise<IngredientListItem[]> {
  const catalog = await loadCatalog();
  const groupOrder = new Map<IngredientGroupKey, number>([
    ["uv_filters", 0],
    ["actives", 1],
    ["hydrators", 2],
    ["preservatives", 3],
    ["texture", 4],
  ]);

  return catalog.ingredients
    .map((ingredient) => {
      const group = getIngredientGroup(ingredient);
      const searchText = [
        ingredient.inciName,
        ingredient.commonName,
        ingredient.role,
        ingredient.whatItIs,
        ingredient.benefits,
        ingredient.bestFor,
        ...ingredient.flags,
      ]
        .join(" ")
        .toLowerCase();
      return { ...ingredient, group, searchText };
    })
    .sort((a, b) => {
      const orderDiff = (groupOrder.get(a.group) ?? 9) - (groupOrder.get(b.group) ?? 9);
      if (orderDiff !== 0) return orderDiff;
      return a.commonName.localeCompare(b.commonName, "en", { sensitivity: "base" });
    });
}

export async function getIngredientDetail(slug: string): Promise<IngredientDetail | null> {
  const list = await getIngredientList();
  const ingredient = list.find((item) => item.slug === slug);
  if (!ingredient) return null;

  const catalog = await loadCatalog();
  const products = catalog.products
    .map((product) => {
      let position = 0;
      let rawName = "";
      let found = false;
      for (const group of product.groups) {
        for (const entry of group.entries) {
          if (entry.ingredient.slug !== slug) continue;
          found = true;
          if (!rawName || entry.position < position) {
            position = entry.position;
            rawName = entry.rawName;
          }
        }
      }
      if (!found) return null;
      return {
        productSlug: product.slug,
        productName: product.name,
        productShortName: product.shortName,
        brandName: product.brandName,
        accent: product.accent,
        verificationStatus: product.verificationStatus,
        position,
        rawName,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return { ...ingredient, products };
}

export async function getIngredientSlugs(): Promise<string[]> {
  return (await loadCatalog()).ingredients.map((ingredient) => ingredient.slug);
}

export async function getReferences(): Promise<Reference[]> {
  return (await loadCatalog()).references;
}

export async function getGeneralSources(): Promise<Source[]> {
  return (await loadCatalog()).generalSources;
}

export async function getCompareProducts(slugs: string[]): Promise<CompareProduct[]> {
  const catalog = await loadCatalog();
  const unique = Array.from(new Set(slugs)).slice(0, 3);
  return unique
    .map((slug) => {
      const product = catalog.products.find((item) => item.slug === slug);
      if (!product) return null;
      const summary = toSummary(product);
      return {
        ...summary,
        claims: product.claims.map((claim) => ({
          id: claim.id,
          status: claim.status,
          headline: claim.headline,
          claimText: claim.claimText,
        })),
      };
    })
    .filter((item): item is CompareProduct => item !== null);
}

/** Compact per-product view used by the interactive compare page. */
export async function getCompareSnapshots(): Promise<CompareSnapshot[]> {
  const catalog = await loadCatalog();
  return catalog.products.map((product) => {
    const summary = toSummary(product);
    const ingredients: CompareIngredient[] = [];
    const seen = new Set<number>();
    for (const group of product.groups) {
      for (const entry of group.entries) {
        if (seen.has(entry.ingredient.id)) continue;
        seen.add(entry.ingredient.id);
        ingredients.push({
          slug: entry.ingredient.slug,
          commonName: entry.ingredient.commonName,
          inciName: entry.ingredient.inciName,
          position: entry.position,
          flags: entry.ingredient.flags,
        });
      }
    }
    return {
      ...summary,
      claims: product.claims.map((claim) => ({
        id: claim.id,
        status: claim.status,
        headline: claim.headline,
        claimText: claim.claimText,
      })),
      ingredients,
    };
  });
}

/** Builds a small list of factual observations for the home page. */
export async function getCatalogHighlights(): Promise<{
  conflictNames: string[];
  fragranceNames: string[];
  supportedClaims: number;
  cautionClaims: number;
  partlyClaims: number;
  unverifiedClaims: number;
  conflictCount: number;
  fragranceCount: number;
  productCount: number;
}> {
  const catalog = await loadCatalog();
  return {
    conflictNames: catalog.products
      .filter((product) => product.verificationStatus === "cross_checked_with_conflicts")
      .map((product) => product.shortName),
    fragranceNames: catalog.products
      .filter((product) => product.evidence.hasFragrance)
      .map((product) => product.shortName),
    supportedClaims: catalog.stats.claimCounts.supported,
    partlyClaims: catalog.stats.claimCounts.partly_supported,
    unverifiedClaims: catalog.stats.claimCounts.unverified,
    cautionClaims: catalog.stats.claimCounts.caution,
    conflictCount: catalog.stats.conflictCount,
    fragranceCount: catalog.stats.fragranceCount,
    productCount: catalog.stats.productCount,
  };
}
