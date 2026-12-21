import type {
  ClaimStatus,
  EvidenceLevel,
  IngredientFlag,
  SkinConcern,
  SkinType,
  SourceType,
  VerificationStatus,
} from "./vocab";

export type ClaimCounts = Record<ClaimStatus, number> & { total: number };

export type FilterInfo = {
  slug: string;
  commonName: string;
  inciName: string;
  flags: IngredientFlag[];
  position: number;
};

export type FilterProfile = {
  total: number;
  mineral: number;
  chemical: number;
  newGen: number;
  oldGen: number;
  kind: "mineral" | "chemical" | "hybrid";
  kindLabel: string;
  hasBroadSpectrum: boolean;
};

export type ProductEvidence = {
  hasFragrance: boolean;
  fragranceIngredients: string[];
  hasPregnancyNote: boolean;
  pregnancyIngredients: string[];
  hasUndisclosedBlend: boolean;
  isTinted: boolean;
};

export type ProductSummary = {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  brandSlug: string;
  brandName: string;
  categorySlug: string;
  sizeValue: number | null;
  sizeUnit: string | null;
  mrpInr: number | null;
  priceCheckedOn: string | null;
  spf: string | null;
  pa: string | null;
  format: string | null;
  finish: string | null;
  description: string;
  heroIngredients: string | null;
  bestFor: string | null;
  notIdealFor: string | null;
  skinTypes: SkinType[];
  concerns: SkinConcern[];
  ingredientSourceTitle: string;
  ingredientSourceUrl: string;
  ingredientsCheckedOn: string;
  verificationStatus: VerificationStatus;
  sourceNotes: string | null;
  accent: string;
  isFeatured: boolean;
  sortOrder: number;
  filters: FilterInfo[];
  filterProfile: FilterProfile;
  evidence: ProductEvidence;
  claimCounts: ClaimCounts;
  ingredientCount: number;
  labelPositionCount: number;
  searchText: string;
  imageUrl: string | null;
  imageCredit: string | null;
};

export type Claim = {
  id: number;
  sortOrder: number;
  claimText: string;
  status: ClaimStatus;
  headline: string;
  detail: string;
  sourceUrl: string | null;
};

export type Source = {
  id: number;
  title: string;
  publisher: string | null;
  url: string;
  sourceType: SourceType;
  accessedOn: string | null;
  notes: string | null;
};

export type Reference = {
  id: number;
  title: string;
  publisher: string | null;
  url: string;
  note: string | null;
  sortOrder: number;
};

export type Ingredient = {
  id: number;
  slug: string;
  inciName: string;
  commonName: string;
  role: string;
  whatItIs: string;
  benefits: string;
  watchOuts: string;
  bestFor: string;
  evidenceLevel: EvidenceLevel;
  flags: IngredientFlag[];
};

export type IngredientEntry = {
  position: number;
  subPosition: number;
  rawName: string;
  ingredient: Ingredient;
};

export type IngredientGroup = {
  position: number;
  entries: IngredientEntry[];
};

export type ProductDetail = ProductSummary & {
  groups: IngredientGroup[];
  claims: Claim[];
  sources: Source[];
  imageUrl: string | null;
  imageCredit: string | null;
};

export const INGREDIENT_GROUPS = [
  "uv_filters",
  "actives",
  "hydrators",
  "preservatives",
  "texture",
] as const;

export type IngredientGroupKey = (typeof INGREDIENT_GROUPS)[number];

export const INGREDIENT_GROUP_META: Record<
  IngredientGroupKey,
  { label: string; shortLabel: string; description: string }
> = {
  uv_filters: {
    label: "UV filters",
    shortLabel: "UV filters",
    description: "The ingredients that actually absorb or block UVA and UVB rays.",
  },
  actives: {
    label: "Actives & botanicals",
    shortLabel: "Actives & botanicals",
    description: "Vitamins, plant extracts, barrier lipids, antioxidants, cooling agents and colourants.",
  },
  hydrators: {
    label: "Hydrators & emollients",
    shortLabel: "Hydrators & emollients",
    description: "Ingredients that hold water, soften skin or improve how the formula spreads.",
  },
  preservatives: {
    label: "Preservatives & fragrance",
    shortLabel: "Preservatives & fragrance",
    description: "Ingredients that keep the formula safe and fresh, plus any added fragrance.",
  },
  texture: {
    label: "Texture & stabilisers",
    shortLabel: "Texture & stabilisers",
    description: "Emulsifiers, thickeners, silicones, powders, pH adjusters and chelators.",
  },
};

export type IngredientListItem = Ingredient & {
  group: IngredientGroupKey;
  usedInCount: number;
  searchText: string;
};

export type IngredientProductUsage = {
  productSlug: string;
  productName: string;
  productShortName: string;
  brandName: string;
  accent: string;
  verificationStatus: VerificationStatus;
  position: number;
  rawName: string;
};

export type IngredientDetail = IngredientListItem & {
  products: IngredientProductUsage[];
};

export type CompareProduct = ProductSummary & {
  claims: Array<Pick<Claim, "id" | "status" | "headline" | "claimText">>;
  imageUrl: string | null;
  imageCredit: string | null;
};

export type CompareIngredient = {
  slug: string;
  commonName: string;
  inciName: string;
  position: number;
  flags: IngredientFlag[];
};

/** Everything the interactive compare table needs for one product. */
export type CompareSnapshot = ProductSummary & {
  claims: Array<Pick<Claim, "id" | "status" | "headline" | "claimText">>;
  ingredients: CompareIngredient[];
  imageUrl: string | null;
  imageCredit: string | null;
};

export type CatalogStats = {
  productCount: number;
  ingredientCount: number;
  claimCount: number;
  labelEntryCount: number;
  brandCount: number;
  conflictCount: number;
  fragranceCount: number;
  mineralOnlyCount: number;
  claimCounts: ClaimCounts;
};

export type CatalogData = {
  products: ProductDetail[];
  ingredients: Array<Ingredient & { usedInCount: number }>;
  references: Reference[];
  generalSources: Source[];
  stats: CatalogStats;
};
