# SkinLens

**Sunscreen labels, decoded.** SkinLens reads the back of bestselling Indian sunscreens so shoppers
don't have to: every declared ingredient in plain English, and every brand promise checked against
what the formula actually says.

Edition 01 covers **15 sunscreens from 13 brands**, **183 ingredients** and **64 brand claims**, all
sourced from brand-published INCI lists (checked 19 December 2026).

> SkinLens explains labels and claims. It is not a lab test, medical advice, or an authenticity
> service. "Supported" means the brand publishes evidence for a claim or the declared INCI is
> consistent with it — not that SkinLens verified it independently.

---

## What's in the app

| Route | What it does |
| --- | --- |
| `/` | Editorial home: the edition, what the labels revealed, six featured sunscreens with
real pack images, and motion-rich section reveals. |
| `/products` | Full catalogue with live search across brands, ingredients and concerns; filters for skin type, main concern, fragrance-free formulas and source/verification status; sorting. Filter state is kept in the URL. |
| `/products/[slug]` | Formula snapshot (UV filters, new/old generation, flags, claim counts), the Claim Check cards, the full INCI list in label order with tappable ingredient notes, the source paper trail, and related products. |
| `/ingredients` | Ingredient dictionary: search by name, INCI, function or flag; group chips (UV filters, actives & botanicals, hydrators & emollients, preservatives & fragrance, texture & stabilisers). |
| `/ingredients/[slug]` | Plain-English note for one ingredient: what it is, what it does, watch-outs, best for, evidence level, flags, and the products it appears in. |
| `/compare` | Pick two or three sunscreens and compare filters, fragrance, pregnancy notes, shared/unique ingredients, claim statuses, best-for and pack price side by side. Ready-made matchups included; the selection lives in `?products=slug,slug,slug`. |
| `/methodology` | How lists are sourced and cross-checked, how Claim Check works, what each verdict and evidence level means, what the edition does not do, and references. |
| everything else | An editorial 404 that points back to the catalogue, dictionary and compare tool. |

Design: minimal UI, smaller type scale, system sans (Helvetica-style) and serif fonts,
muted colour palette with sun/butter accents, and real product pack images for all 15 sunscreens.
Product images are pulled from each brand's product page (saved locally in `public/products/` with
source attribution). Motion effects use subtle fade-in-up/reveal animations; reduced-motion fallback
is supported. The former illustrated `ProductPack` art is kept as a fallback when an official image
is unavailable, and the card/hero no longer show a broken-image icon if a file fails to load.
Images are discovered, validated, optimised and linked by an automated
[image pipeline](docs/image-pipeline.md) (local files now, Supabase Storage + Queues when the
project is connected).

---

## Quick start

Requirements: **Node.js 20.9+** and npm. Tested on Windows; the scripts are cross-platform.

```bash
npm install
npm run dev        # http://localhost:3000
```

No environment variables are needed for Edition 01 — the app reads the committed SQLite database at
`data/skinlens.db`. Copy `.env.local.example` to `.env.local` only if you want to override a path or
connect Supabase later.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js dev server (Turbopack). |
| `npm run build` | Production build. Prerenders 15 product pages, 183 ingredient pages and static pages. |
| `npm run start` | Serve the production build. |
| `npm run lint` | ESLint (Next.js config). |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm run db:validate` | Validate all CSVs against the Zod schema and import rules using a throwaway database. Nothing in `data/` is touched. |
| `npm run db:import` | Rebuild `data/skinlens.db` from `data/csv/*.csv` (drop + re-import in one transaction). |
| `npm run images:setup` | Install the Python worker dependencies (`httpx`, `Pillow`, `psycopg`). |
| `npm run images:test` | Run the image worker's 28 offline unit tests. |
| `npm run images:status` | Show mode (local/Supabase), queue depth, and every product's image URL / local file / last result. |
| `npm run images:seed` | Register the images already in `public/products/` (uploads them to Supabase Storage when configured). |
| `npm run images:backfill` | Enqueue every product that has no image yet. |
| `npm run images:worker` | Start the queue worker (Supabase Queues / local queue) and keep it running. |
| `npm run check` | Lint, typecheck and production build in one go. |

Typical data change: edit the CSV, then

```bash
npm run db:validate && npm run db:import
```

---

## Managing data: CSV → SQLite

All content is data-driven. The spreadsheets in [`data/csv/`](data/csv) are the editable source of
truth; there is no admin panel or CMS. Open the CSVs in Excel, Google Sheets, Numbers or any editor,
export as UTF-8 CSV, then validate and import.

### Files

| File | Rows | What it holds |
| --- | ---: | --- |
| `brands.csv` | 13 | Brand slug, display name, website, tagline. |
| `categories.csv` | 1 | Product categories (`sunscreens` for now; the model is ready for serums etc.). |
| `products.csv` | 15 | One row per SKU: names, brand/category slugs, size, indicative MRP, SPF/PA, format, finish, descriptions, best-for / not-ideal-for, skin types, concerns, the ingredient source (title + URL + date checked), verification status, source notes, accent colour, featured flag, sort order. |
| `ingredients.csv` | 183 | The knowledge base: slug, INCI name, common name, role, what it is, benefits, watch-outs, best for, evidence level, flags. |
| `product_ingredients.csv` | 498 | The declared formula: one row per ingredient occurrence, in label order. |
| `claims.csv` | 64 | Claim Check records: the brand's claim text, status, one-line headline, detail, optional source URL. |
| `sources.csv` | 30 | Paper trail per product: official pages, test pages, retailer cross-checks, bestseller lists, accessed date, notes. |
| `references.csv` | 6 | Background references shown on the methodology page. |

The raw, unparsed INCI strings and their source metadata are archived in
[`research/raw-incis.json`](research/raw-incis.json) for auditability.

### Rules the importer enforces

The importer (`src/db/import.ts`) validates everything with Zod before touching the database. If any
row fails, nothing is imported and the row number and field are reported.

- **Slugs** are lowercase kebab-case (`^[a-z0-9]+(?:-[a-z0-9]+)*$`) and unique in their file.
- **Foreign keys are by slug**: `products.csv` points at `brand_slug` / `category_slug`;
  `product_ingredients.csv`, `claims.csv` and `sources.csv` point at `product_slug`;
  `product_ingredients.csv` also points at `ingredient_slug`. Unknown slugs fail the import.
- **Multi-value cells use `|`** (pipe), not commas: `products.skin_types`, `products.concerns`,
  `ingredients.flags`. Example: `combination|normal|dry`.
- **Empty numbers become `NULL`**: e.g. a blank `mrp_inr` renders as "MRP not captured" rather than
  ₹0.
- **Dates are ISO `YYYY-MM-DD`** (`price_checked_on`, `ingredients_checked_on`, `accessed_on`).
- **Ingredient order is protected.** In `product_ingredients.csv`, rows for a product must stay
  grouped and ascend by `position` (1 = first ingredient on the label). When a label lists a blend
  or a combined INCI name at one label position, split it into separate rows with the **same
  `position`** and ascending `sub_position` starting at `1`. Duplicate positions, gaps, backwards
  order and products with no ingredients all fail the import.
- **Same ingredient can repeat** across positions (e.g. water in two phases) — each occurrence keeps
  its own `raw_name`.
- **Every product needs at least one ingredient row.** Claims are optional structurally, but
  Edition 01 records five per product.
- **Controlled vocabularies live in [`src/lib/vocab.ts`](src/lib/vocab.ts)** and must match exactly.

### Controlled values (Edition 01)

| Field | Allowed values |
| --- | --- |
| `products.verification_status` | `verified_official`, `official_with_notes`, `cross_checked_with_conflicts` |
| `claims.status` | `supported`, `partly_supported`, `unverified`, `caution` |
| `ingredients.evidence_level` | `Strong`, `Good`, `Limited`, `Minimal` |
| `products.skin_types` | `oily`, `combination`, `normal`, `dry`, `sensitive` |
| `products.concerns` | `oil_control`, `acne`, `hydration`, `dullness`, `dark_spots`, `redness`, `barrier_support` |
| `sources.source_type` | `official_product_page`, `official_test_page`, `retailer_cross_check`, `bestseller_ranking`, `regulatory_reference`, `other` |
| `ingredients.flags` | `uv_filter`, `uv_broad_spectrum`, `uv_uva`, `uv_uvb`, `uv_mineral`, `uv_chemical`, `uv_new_gen`, `uv_old_gen`, `fragrance`, `drying_alcohol`, `pregnancy_consult`, `environment_caution`, `undisclosed_blend`, `antioxidant`, `brightening`, `hydrating`, `barrier_support`, `soothing`, `oil_absorbing`, `cooling`, `colorant`, `emollient` |

Flags are computed from these labels: UV filters (`uv_filter`), mineral vs chemical, new vs older
generation, fragrance, pregnancy-consult filters, environmental notes and undisclosed blends.
`products.verification_status` drives the catalogue's source filter.

### Recipe: add a sunscreen

1. Add the brand to `brands.csv` if it is new.
2. Add a row to `products.csv` with a new unique `slug`. Record where the INCI came from
   (`ingredient_source_title`, `ingredient_source_url`, `ingredients_checked_on`) and choose a
   `verification_status`.
3. Store the raw INCI string in `research/raw-incis.json`.
4. Parse the label in order into `product_ingredients.csv`:
   - one row per label position; splits of a blend share `position` and use `sub_position` 1, 2, …
   - if an ingredient is not yet in `ingredients.csv`, add a full knowledge-base row for it first
     (plain-English what it is / benefits / watch-outs / best for, evidence level, flags).
5. Add 3–5 promises on the pack or product page to `claims.csv`, each with a status, headline and
   reasoning. Be specific and fair: use `unverified` when the promise cannot be checked, not when
   you dislike it.
6. Add every page you checked to `sources.csv`. If sources disagree, keep the official/most current
   declared list, set `verification_status` to `cross_checked_with_conflicts`, and explain what
   differed in `source_notes`.
7. Leave `image_url` / `image_credit` blank — the image pipeline fills them. Update any
   `products.sources` URLs if they changed, then run:

   ```bash
   npm run db:validate
   npm run db:import
   npm run images:backfill      # local mode — in Supabase mode the insert trigger does this
   npm run images:worker        # discovers, checks, optimises, uploads, links
   npm run dev
   ```

   Or process just this product immediately:

   ```bash
   python -m workers.image_pipeline.cli process <slug> --dry-run
   python -m workers.image_pipeline.cli process <slug>
   ```

   If the brand page blocks fetching or needs a specific image, use
   `--image-url <url>` or drop the file in `public/products/<slug>.webp` and run `npm run images:seed`.
8. Confirm the new product page, ingredient pages, catalogue filters and `/compare` all render —
   and that the card shows the pack image (or the illustrated fallback, never a broken icon).

For longer ingredient lists, a quick spreadsheet formula can generate `product_ingredients.csv`
rows, but keep the import rules above in mind.

### Where the edition data stands

- Verification: 9 × `official_with_notes`, 6 × `cross_checked_with_conflicts`, 0 × `verified_official`.
- Claims: 22 supported, 17 partly supported, 14 unverified, 11 caution.
- 16 distinct UV filters across the 15 formulas; 1 mineral-only product; 3 with declared fragrance;
  6 conflict-flagged lists.
- MRPs are indicative and were checked on 19 December 2026; one product has no MRP captured.

---

## How the checks work

### Verification statuses (ingredient list provenance)

| Status | UI label | Meaning |
| --- | --- | --- |
| `verified_official` | Official ingredient list found | Full INCI published on the brand's own page with nothing extra to flag. |
| `official_with_notes` | Official list — read the notes | Official list, but there is a version, rating or disclosure detail to know. |
| `cross_checked_with_conflicts` | Sources disagree | Official pages, listings or pack versions disagree; treat the list as provisional and check the pack. |

### Claim Check statuses

| Status | UI label | Meaning |
| --- | --- | --- |
| `supported` | Backed by published evidence | The brand publishes evidence (e.g. in-vivo SPF/UVA summary) or the declared INCI is clearly consistent with the claim. |
| `partly_supported` | Partly supported | Part of the promise holds up (hero ingredient present, or a test covers part of it); concentration or specific benefit is unshown. |
| `unverified` | Can't be verified from the label | Not confirmable from the label, brand page or a linked report. Not the same as false. |
| `caution` | Worth a closer look | Leans on marketing language, or the formula carries a detail worth knowing before buying. |

### Ingredient evidence levels

`Strong` (4 bars) → `Good` (3 bars) → `Limited` (2 bars) → `Minimal` (1 bar). This rates the general
evidence for an ingredient's main use, **not** its concentration or performance in a specific
product.

### Product imagery

Pack visuals are real product images where available (stored in `public/products/`, or in Supabase
Storage once connected) and a generated illustration built from the product's accent colour, brand,
name and SPF/PA as the fallback. `ProductImage` swaps in the illustration automatically when an
image URL is missing or fails to load, so a broken-image icon never appears.

The automated pipeline behind this — discovery, provenance/usage checks, product-match scoring,
raster validation, WebP optimisation, Supabase upload and database linking — is documented in
[`docs/image-pipeline.md`](docs/image-pipeline.md).

> Edition 01 note: of the files currently in `public/products/`, only the Minimalist JPG is a real
> raster image; the other 14 `.png` files are SVG placeholders and are intentionally rejected by the
> worker (`not a raster image`). Those cards show the illustrated fallback until real pack shots are
> sourced.

---

## Project structure

```
data/
  csv/                  editable source-of-truth spreadsheets
  skinlens.db           local SQLite database built from the CSVs
research/
  raw-incis.json        archived raw INCI strings + source metadata
scripts/
  validate-csv.ts       db:validate — import into a temp DB and report
  import-csv.ts         db:import — rebuild data/skinlens.db
workers/
  image_pipeline/       Python product-image worker (discover → validate → optimise → upload → link)
    cli.py              command line: status, seed, backfill, enqueue, process, run, review, approve, pull
    discover.py         page scraping: JSON-LD, og:image, image_src, product <img>
    rights.py           provenance / usage-policy classification
    validate.py         product-match scoring + raster checks
    optimize.py         WebP conversion and resizing
    storage.py          Supabase Storage or public/products/
    catalog.py          CSV+SQLite or Supabase product access
    queue.py            Supabase Queues (PGMQ) or local file queue
    tests/              28 offline unit tests
docs/
  image-pipeline.md     setup, workflow, checks, configuration, troubleshooting
src/
  app/                  App Router pages (home, products, ingredients, compare, methodology, 404, icon)
  components/           shared UI: header/footer, product card & pack art, catalogue explorer,
                        ingredient explorer/sheet, compare explorer, claim cards, badges
  db/
    schema.ts           Drizzle SQLite schema
    ddl.ts              raw SQLite DDL used by the importer
    client.ts           better-sqlite3 + Drizzle connection (server-only)
    import.ts           CSV parsing, Zod validation, cross-checks and import transaction
  lib/
    vocab.ts            controlled vocabularies + UI labels and metas
    types.ts            domain types (ProductSummary, ProductDetail, CompareSnapshot, …)
    repository.ts       cached read layer used by pages (swap point for Supabase)
    accents.ts, format.ts, utils.ts
  app/globals.css       Tailwind v4 theme tokens, components classes and motion
supabase/
  schema.sql            Postgres mirror of the schema + read-only RLS policies (not wired up yet)
  image_pipeline.sql    product_images, Storage bucket, PGMQ queue + insert trigger (re-runnable)
```

The UI never queries SQLite directly: pages call functions in `src/lib/repository.ts`, which reads
through `src/db/client.ts`. That keeps a later Supabase/Postgres migration contained to the data
layer.

### Tech stack

- **Next.js 16.5** (App Router, React 19.3, Turbopack) + TypeScript
- **Tailwind CSS v4** via `@tailwindcss/turbopack`; system sans (Helvetica-style) and serif fonts,
  `lucide-react` icons
- **Data:** CSV (`csv-parse`) → `better-sqlite3` + Drizzle ORM, Zod validation, `tsx` scripts
- **Images:** Python 3.10+ worker (`httpx`, `Pillow`, `psycopg`) → local `public/products/` or
  Supabase Storage + Supabase Queues
- No auth, no accounts, no analytics, no payments, no third-party UI kit

---

## Moving to Supabase (next step, not yet connected)

Edition 01 is intentionally local-first. The schema and CSV pipeline are designed so the move can
be done without redesigning content.

> **Deploying before Supabase:** `npm run build` + `npm run start` runs as a normal Node server
> that reads `data/skinlens.db` at request time for `/products`, `/ingredients` and `/compare`, so
> any host that runs the Node process with this folder works. Serverless platforms with a
> read-only filesystem should be connected to Supabase first (step 1–4 below).

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in the SQL editor.
   It creates the Postgres mirror of every table, adds CHECK constraints for the vocabularies, and
   enables RLS with public `SELECT`-only policies (writes use the service role from a server-side
   importer). Then enable **Integrations → Queues** and run
   [`supabase/image_pipeline.sql`](supabase/image_pipeline.sql): it creates the `product-images`
   Storage bucket, the `product_images` provenance table, the `product_images` PGMQ queue and the
   trigger that enqueues an image job for every newly inserted product.
2. Fill in `.env.local` from `.env.local.example`:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   (server-only), `SUPABASE_DB_URL` (the worker's queue connection) and optionally `DATABASE_URL`
   (Supabase pooler string).
3. Load the same CSVs into Postgres (adapt `src/db/import.ts` to a service-role client or
   `psql`/Drizzle) — slugs already match what the CSV files use.
4. Replace the SQLite reads in `src/lib/repository.ts` with Supabase queries (or Drizzle over
   Postgres) and add caching/ISR as needed. Pages and components stay unchanged.
5. Move product images to Supabase Storage:
   ```bash
   npm run images:setup
   npm run images:seed          # uploads public/products/* to the bucket, keeps local copies
   npm run images:worker        # starts processing queued image jobs
   ```
   New products inserted into `products` are picked up automatically by the queue trigger.
6. Keep `supabase/schema.sql` and `supabase/image_pipeline.sql` in sync with `src/db/` whenever new
   fields are added.

---

## Limits

- SkinLens does not lab-test sunscreens; SPF/PA values are as declared by the brand.
- It does not give medical advice, authenticate stock, or track live prices.
- It can't promise a formula will suit a particular person; patch test and compare the pack in your
  hand.
- No brand pays for inclusion or has any say over statuses. Brand names and trademarks belong to
  their owners.

## Roadmap ideas

- More categories (serums, moisturisers, cleansers) using the existing `categories` table.
- Supabase-backed publishing so non-developers can edit data without rebuilding CSVs.
- Per-product change history / "formula changed" alerts.
- Shareable comparison images and saved shortlists (no account required).
