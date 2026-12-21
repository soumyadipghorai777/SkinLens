import {
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/**
 * Local SQLite schema for the SkinLens MVP.
 *
 * The shape intentionally mirrors the planned Supabase/Postgres schema
 * (see `supabase/schema.sql`) so the data-access layer can be swapped later.
 */

export const brands = sqliteTable("brands", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  website: text("website"),
  tagline: text("tagline"),
});

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const products = sqliteTable("products", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  brandId: integer("brand_id")
    .notNull()
    .references(() => brands.id),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id),
  sizeValue: real("size_value"),
  sizeUnit: text("size_unit"),
  mrpInr: real("mrp_inr"),
  priceCheckedOn: text("price_checked_on"),
  spf: text("spf"),
  pa: text("pa"),
  format: text("format"),
  finish: text("finish"),
  description: text("description").notNull(),
  heroIngredients: text("hero_ingredients"),
  bestFor: text("best_for"),
  notIdealFor: text("not_ideal_for"),
  skinTypes: text("skin_types"),
  concerns: text("concerns"),
  ingredientSourceTitle: text("ingredient_source_title").notNull(),
  ingredientSourceUrl: text("ingredient_source_url").notNull(),
  ingredientsCheckedOn: text("ingredients_checked_on").notNull(),
  verificationStatus: text("verification_status").notNull(),
  sourceNotes: text("source_notes"),
  accent: text("accent").notNull().default("teal"),
  isFeatured: integer("is_featured").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  imageUrl: text("image_url"),
  imageCredit: text("image_credit"),
});

export const ingredients = sqliteTable("ingredients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  inciName: text("inci_name").notNull(),
  commonName: text("common_name").notNull(),
  role: text("role").notNull(),
  whatItIs: text("what_it_is").notNull(),
  benefits: text("benefits").notNull(),
  watchOuts: text("watch_outs").notNull(),
  bestFor: text("best_for").notNull(),
  evidenceLevel: text("evidence_level").notNull(),
  flags: text("flags"),
});

export const productIngredients = sqliteTable(
  "product_ingredients",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id),
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => ingredients.id),
    position: integer("position").notNull(),
    subPosition: integer("sub_position").notNull().default(1),
    rawName: text("raw_name").notNull(),
    note: text("note"),
  },
  (table) => [
    uniqueIndex("product_ingredients_position_idx").on(
      table.productId,
      table.position,
      table.subPosition,
    ),
  ],
);

export const claims = sqliteTable("claims", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id),
  sortOrder: integer("sort_order").notNull().default(0),
  claimText: text("claim_text").notNull(),
  status: text("status").notNull(),
  headline: text("headline").notNull(),
  detail: text("detail").notNull(),
  sourceUrl: text("source_url"),
});

export const sources = sqliteTable("sources", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  productId: integer("product_id").references(() => products.id),
  title: text("title").notNull(),
  publisher: text("publisher"),
  url: text("url").notNull(),
  sourceType: text("source_type").notNull(),
  accessedOn: text("accessed_on").notNull(),
  notes: text("notes"),
});

export const references = sqliteTable("references", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  publisher: text("publisher"),
  url: text("url").notNull(),
  note: text("note"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const importLogs = sqliteTable("import_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  importedAt: text("imported_at").notNull(),
  countsJson: text("counts_json").notNull(),
});
