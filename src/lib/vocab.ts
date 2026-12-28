// ⚠ INGREDIENT_FLAGS and INGREDIENT_FLAG_META below must stay in sync:
// any new flag added to INGREDIENT_FLAGS must also be added to INGREDIENT_FLAG_META
// (with a matching label and tone), and vice‑versa. A future refactor could auto-
// derive INGREDIENT_FLAG_META from INGREDIENT_FLAGS at build time.
export const INGREDIENT_FLAGS = [
  // UV filters
  "uv_filter",
  "uv_broad_spectrum",
  "uv_uva",
  "uv_uvb",
  "uv_mineral",
  "uv_chemical",
  "uv_new_gen",
  "uv_old_gen",
  // Notable attributes
  "fragrance",
  "drying_alcohol",
  "pregnancy_consult",
  "environment_caution",
  "undisclosed_blend",
  // Functional signals used for badges and explanations
  "antioxidant",
  "brightening",
  "hydrating",
  "barrier_support",
  "soothing",
  "oil_absorbing",
  "cooling",
  "colorant",
  "emollient",
] as const;

export type IngredientFlag = (typeof INGREDIENT_FLAGS)[number];

export const EVIDENCE_LEVELS = [
  "Strong",
  "Good",
  "Limited",
  "Minimal",
] as const;

export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number];

export const EVIDENCE_META: Record<
  EvidenceLevel,
  { label: string; description: string; bars: number; tone: "strong" | "good" | "limited" | "minimal" }
> = {
  Strong: {
    label: "Strong evidence",
    description: "Multiple good-quality human studies support this ingredient for its main use.",
    bars: 4,
    tone: "strong",
  },
  Good: {
    label: "Good evidence",
    description: "Solid human evidence exists, though not every strength or formula is proven.",
    bars: 3,
    tone: "good",
  },
  Limited: {
    label: "Limited evidence",
    description: "Some promising evidence, often from small studies or ingredient-maker research.",
    bars: 2,
    tone: "limited",
  },
  Minimal: {
    label: "Minimal direct evidence",
    description: "Mostly used for texture, stability or formula function; little direct skin-benefit evidence.",
    bars: 1,
    tone: "minimal",
  },
};

export type FlagTone = "sun" | "good" | "warn" | "neutral";

export const INGREDIENT_FLAG_META: Record<IngredientFlag, { label: string; tone: FlagTone }> = {
  uv_filter: { label: "UV filter", tone: "sun" },
  uv_broad_spectrum: { label: "Broad spectrum", tone: "sun" },
  uv_uva: { label: "UVA", tone: "sun" },
  uv_uvb: { label: "UVB", tone: "sun" },
  uv_mineral: { label: "Mineral", tone: "good" },
  uv_chemical: { label: "Chemical", tone: "neutral" },
  uv_new_gen: { label: "New-gen", tone: "good" },
  uv_old_gen: { label: "Older-gen", tone: "neutral" },
  fragrance: { label: "Fragrance", tone: "warn" },
  drying_alcohol: { label: "Drying alcohol", tone: "warn" },
  pregnancy_consult: { label: "Pregnancy: ask a doctor", tone: "warn" },
  environment_caution: { label: "Environment note", tone: "warn" },
  undisclosed_blend: { label: "Undisclosed blend", tone: "warn" },
  antioxidant: { label: "Antioxidant", tone: "good" },
  brightening: { label: "Brightening", tone: "good" },
  hydrating: { label: "Hydrating", tone: "good" },
  barrier_support: { label: "Barrier support", tone: "good" },
  soothing: { label: "Soothing", tone: "good" },
  oil_absorbing: { label: "Oil-absorbing", tone: "good" },
  cooling: { label: "Cooling", tone: "good" },
  colorant: { label: "Colourant", tone: "neutral" },
  emollient: { label: "Emollient", tone: "neutral" },
};

export const VERIFICATION_STATUSES = [
  "verified_official",
  "official_with_notes",
  "cross_checked_with_conflicts",
] as const;

export const CLAIM_STATUSES = [
  "supported",
  "partly_supported",
  "unverified",
  "caution",
] as const;

export const SOURCE_TYPES = [
  "official_product_page",
  "official_test_page",
  "retailer_cross_check",
  "bestseller_ranking",
  "regulatory_reference",
  "other",
] as const;

export const SKIN_TYPES = [
  "oily",
  "combination",
  "normal",
  "dry",
  "sensitive",
] as const;

export const SKIN_CONCERNS = [
  "oil_control",
  "acne",
  "hydration",
  "dullness",
  "dark_spots",
  "redness",
  "barrier_support",
] as const;

export type ClaimStatus = (typeof CLAIM_STATUSES)[number];
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];
export type SourceType = (typeof SOURCE_TYPES)[number];
export type SkinType = (typeof SKIN_TYPES)[number];
export type SkinConcern = (typeof SKIN_CONCERNS)[number];

export const CLAIM_STATUS_META: Record<
  ClaimStatus,
  { label: string; short: string; tone: "good" | "ok" | "grey" | "warn" }
> = {
  supported: {
    label: "Backed by published evidence",
    short: "Supported",
    tone: "good",
  },
  partly_supported: {
    label: "Partly supported",
    short: "Partly supported",
    tone: "ok",
  },
  unverified: {
    label: "Can't be verified from the label",
    short: "Needs proof",
    tone: "grey",
  },
  caution: {
    label: "Worth a closer look",
    short: "Caution",
    tone: "warn",
  },
};

export const VERIFICATION_META: Record<
  VerificationStatus,
  { label: string; description: string }
> = {
  verified_official: {
    label: "Official ingredient list found",
    description:
      "The full INCI list was published on the brand's own product page or official listing.",
  },
  official_with_notes: {
    label: "Official list — read the notes",
    description:
      "The list comes from the brand or its official listing, but there is a version, rating or disclosure detail you should know about.",
  },
  cross_checked_with_conflicts: {
    label: "Sources disagree",
    description:
      "Official pages, listings or pack versions show different details. Treat the ingredient list as provisional and check your pack.",
  },
};

export const SKIN_TYPE_LABELS: Record<SkinType, string> = {
  oily: "Oily",
  combination: "Combination",
  normal: "Normal",
  dry: "Dry",
  sensitive: "Sensitive",
};

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  official_product_page: "Official product page",
  official_test_page: "Official test page",
  retailer_cross_check: "Retailer cross-check",
  bestseller_ranking: "Bestseller list",
  regulatory_reference: "Regulatory reference",
  other: "Other source",
};

export const SKIN_CONCERN_LABELS: Record<SkinConcern, string> = {
  oil_control: "Oil control",
  acne: "Acne-prone",
  hydration: "Dryness & dehydration",
  dullness: "Dullness",
  dark_spots: "Dark spots & tan",
  redness: "Redness & irritation",
  barrier_support: "Barrier support",
};

export function parsePipeList<T extends string = string>(value: string | null | undefined): T[] {
  if (!value) return [];
  return value
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean) as T[];
}
