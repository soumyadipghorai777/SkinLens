export const SQLITE_DDL = `
CREATE TABLE IF NOT EXISTS brands (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  website TEXT,
  tagline TEXT
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  brand_id INTEGER NOT NULL REFERENCES brands(id),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  size_value REAL,
  size_unit TEXT,
  mrp_inr REAL,
  price_checked_on TEXT,
  spf TEXT,
  pa TEXT,
  format TEXT,
  finish TEXT,
  description TEXT NOT NULL,
  hero_ingredients TEXT,
  best_for TEXT,
  not_ideal_for TEXT,
  skin_types TEXT,
  concerns TEXT,
  ingredient_source_title TEXT NOT NULL,
  ingredient_source_url TEXT NOT NULL,
  ingredients_checked_on TEXT NOT NULL,
  verification_status TEXT NOT NULL,
  source_notes TEXT,
  accent TEXT NOT NULL DEFAULT 'teal',
  is_featured INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  image_url TEXT,
  image_credit TEXT
);

CREATE TABLE IF NOT EXISTS ingredients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  inci_name TEXT NOT NULL,
  common_name TEXT NOT NULL,
  role TEXT NOT NULL,
  what_it_is TEXT NOT NULL,
  benefits TEXT NOT NULL,
  watch_outs TEXT NOT NULL,
  best_for TEXT NOT NULL,
  evidence_level TEXT NOT NULL,
  flags TEXT
);

CREATE TABLE IF NOT EXISTS product_ingredients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id),
  ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
  position INTEGER NOT NULL,
  sub_position INTEGER NOT NULL DEFAULT 1,
  raw_name TEXT NOT NULL,
  note TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS product_ingredients_position_idx
  ON product_ingredients(product_id, position, sub_position);

CREATE TABLE IF NOT EXISTS claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id),
  sort_order INTEGER NOT NULL DEFAULT 0,
  claim_text TEXT NOT NULL,
  status TEXT NOT NULL,
  headline TEXT NOT NULL,
  detail TEXT NOT NULL,
  source_url TEXT
);

CREATE TABLE IF NOT EXISTS sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER REFERENCES products(id),
  title TEXT NOT NULL,
  publisher TEXT,
  url TEXT NOT NULL,
  source_type TEXT NOT NULL,
  accessed_on TEXT NOT NULL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS "references" (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  publisher TEXT,
  url TEXT NOT NULL,
  note TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS import_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  imported_at TEXT NOT NULL,
  counts_json TEXT NOT NULL
);
`;
