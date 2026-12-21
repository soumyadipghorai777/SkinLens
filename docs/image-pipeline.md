# Automated product image pipeline

SkinLens shows a real pack image for every sunscreen. This pipeline keeps those images
flowing without manual work: add a product to the database and the rest happens on its own.

```
Add new sunscreen to database
          ↓
Queue a job (Supabase Queue trigger, or `images:backfill` locally)
          ↓
Worker: find candidate images on the product page (JSON-LD, og:image, <img>)
          ↓
Worker: check provenance / usage policy (brand page? retailer? unknown?)
          ↓
Worker: verify it really is this product (brand + product tokens, cross-brand guard)
          ↓
Worker: validate it is a real raster image, then optimise (WebP, ≤1200px)
          ↓
Worker: upload to Supabase Storage  (or public/products/ in local mode)
          ↓
Worker: write products.image_url + image_credit (and a product_images provenance row)
          ↓
The site renders it on the card, product page and compare view
```

It is designed to work **today with no cloud account** (local mode), and to switch to
**Supabase Storage + Supabase Queues** as soon as the project keys exist — same commands,
same code.

| Piece | Where |
| --- | --- |
| Worker package | [`workers/image_pipeline/`](../workers/image_pipeline) |
| Postgres schema, Storage bucket, PGMQ queue + trigger | [`supabase/image_pipeline.sql`](../supabase/image_pipeline.sql) |
| Base Postgres schema (includes `products.image_url/image_credit/image_status`) | [`supabase/schema.sql`](../supabase/schema.sql) |
| UI image component with graceful fallback | [`src/components/product-image.tsx`](../src/components/product-image.tsx) |
| URL normaliser | [`src/lib/product-image.ts`](../src/lib/product-image.ts) |

---

## 1. One-time setup

### 1.1 Local mode (works right now, no keys)

```bash
npm run images:setup     # pip install httpx Pillow psycopg[binary]
npm run images:test      # 28 unit tests, offline
npm run images:status    # see products, current image paths, queue depth
```

In local mode the worker:

- reads/writes `data/csv/products.csv` (keeping your BOM and CRLF line endings, and writing a
  one-time `products.csv.bak` backup);
- updates `data/skinlens.db` directly so the running app picks up the new URL on the next request;
- writes optimised files to `public/products/{slug}.webp` and keeps every existing file in place;
- records provenance in `workers/.state/product_images.jsonl`;
- uses a local file queue (`workers/.state/queue.json`).

### 1.2 Supabase mode (permanent storage + queues)

1. Create the project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run [`supabase/schema.sql`](../supabase/schema.sql).
3. In **Integrations → Queues**, enable Queues once (this installs the `pgmq` extension).
4. Run [`supabase/image_pipeline.sql`](../supabase/image_pipeline.sql). It adds:

   - `products.image_url`, `image_credit`, `image_status`, `image_updated_at`;
   - `public.product_images` (one row per candidate: source URL, rights status, match score,
     storage path, dimensions, checksum);
   - a public Storage bucket `product-images` (5 MB limit, WebP/JPEG/PNG only);
   - the PGMQ queue `product_images`;
   - a trigger `products_enqueue_image_job` that enqueues `{ "product_slug": … }` whenever a
     product is inserted without an image;
   - `public.request_product_image(slug)` for manual/backfill jobs;
   - the `public.product_image_overview` view for operators.

5. Copy `.env.local.example` to `.env.local` and fill in:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=…            # server-side only, never in the browser
   SUPABASE_DB_URL=postgresql://postgres.YOUR-PROJECT:PASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres
   ```

   `SUPABASE_DB_URL` is what the worker uses for `pgmq.send/read/delete/archive`. Use the
   **session pooler** string (port 5432) or the direct connection. Without it the worker runs the
   local file queue even when Storage is configured.

6. Check the wiring:

   ```bash
   npm run images:status          # should print: mode: supabase, queue: supabase
   ```

---

## 2. The workflow in practice

### A new product is added

| Where the product was added | What happens |
| --- | --- |
| Supabase `products` table | The `products_enqueue_image_job` trigger enqueues a job. The running worker picks it up. |
| Local `data/csv/products.csv` then `npm run db:import` | No database trigger exists in SQLite. Run `npm run images:backfill` (or `python -m workers.image_pipeline.cli enqueue <slug>`) and the worker picks it up. |

### Run the worker

```bash
npm run images:worker          # poll the queue forever (Ctrl+C to stop)
# or drain once:
python -m workers.image_pipeline.cli run --max 20
```

The worker is intentionally small and single-process: one job at a time, 3 attempts per
message, then the message is archived.

### Process one product immediately (skips the queue)

```bash
python -m workers.image_pipeline.cli process <slug>                 # discover from its source URL
python -m workers.image_pipeline.cli process <slug> --image-url URL # use a specific image
python -m workers.image_pipeline.cli process <slug> --from-file path # use a local file
python -m workers.image_pipeline.cli process <slug> --dry-run       # preview only, touch nothing
python -m workers.image_pipeline.cli process <slug> --force         # replace an existing image
```

`--dry-run` writes the optimised preview to `workers/.state/preview/` and changes nothing else.

### Migrate the existing 15 images into Supabase Storage

`seed` registers the files already sitting in `public/products/`. In Supabase mode it **uploads**
them to the `product-images` bucket, switches `products.image_url` to the Storage public URL, and
keeps the local copy as an offline mirror.

```bash
python -m workers.image_pipeline.cli seed --dry-run   # see what would happen
npm run images:seed
```

> **Note on the current files:** only `minimalist-multi-vitamin-sunscreen.jpg` is a real raster
> image. The other 14 `*.png` files contain SVG markup, so the worker reports
> `not a raster image (HTML/SVG body)` and skips them. Those products keep their
> catalogue rows and the UI shows the illustrated fallback until a real image is sourced
> (`images:backfill` → worker).

### Review and approve

Candidates that fail the provenance policy (retailer, marketplace, unknown host) or that score
below `IMAGE_PIPELINE_MIN_SCORE` are **not published**. They are optimised, saved as a preview,
and recorded with `status = needs_review`.

```bash
python -m workers.image_pipeline.cli review           # list what is waiting
python -m workers.image_pipeline.cli approve <slug>   # publish the held candidate
```

### Bring Supabase images back to the local app

The Next.js app still reads SQLite in Edition 01. After the worker publishes to Supabase, sync the
image fields back so the local site shows them:

```bash
python -m workers.image_pipeline.cli pull
```

(Once the repository layer reads from Supabase directly — see README "Moving to Supabase" — this
step is unnecessary.)

---

## 3. What each stage checks

### Discovery (`discover.py`)

Fetches the product's `ingredient_source_url` (the brand product page recorded for its INCI) and
extracts candidates in order of trust:

1. JSON-LD `Product.image` / `ImageObject.url`
2. `og:image`, `og:image:secure_url`, `twitter:image`
3. `<link rel="image_src">`
4. `<img>` tags whose `src` or `alt` shares a token with the brand/product

Relative and protocol-relative URLs are resolved; `data:` URIs, tracking params and obvious theme
chrome (`logo`, `icon`, `sprite`) are dropped. Shopify/Speedsize CDN URLs have `width=` raised to
1600.

### Provenance / usage rights (`rights.py`)

This is a **provenance heuristic, not a legal clearance**. It records where the file came from:

| `rights_status` | Meaning | Auto-publish? |
| --- | --- | --- |
| `brand_owned` | Found on the brand's own product page, served from the brand's domain or a known CDN | Yes |
| `existing_local` | A file already in `public/products/` | Yes |
| `retailer` | Retailer listing (Nykaa, Purplle, …) | Only with `IMAGE_PIPELINE_ALLOW_RETAILER=1`, otherwise held |
| `marketplace` | Marketplace listing (Amazon, Flipkart, …) | Same |
| `unknown` | Anything else | Held |

Every published record keeps `rights_note` and `source_image_url` so credit can be audited.
The product row's `image_credit` is set to `"{Brand} product page"` for brand images.

### Product match (`validate.py`)

Scores each candidate 0–1 from the image URL and alt text only:

- **0.40** brand signal — brand name, slug or domain root appears;
- **0.45** product signal — distinctive product words (e.g. `multi`, `vitamin`, `matte`, `touch`) present;
- **0.15** attribute signal — SPF number or pack size present;
- exact product slug in the URL → **1.0**;
- logo/icon/banner/placeholder URLs → **0.0**;
- another brand's distinctive name without this product's brand → rejected outright
  (guards against "related products" carousels).

Candidates below `IMAGE_PIPELINE_MIN_SCORE` (default `0.55`) are skipped with the reason recorded.

### Image validation (`validate.py`)

- rejects HTML/SVG bodies and non-image content types (this is what catches "PNG" files that are
  really SVG text);
- Pillow must decode the file; format must be JPEG/PNG/WebP/AVIF/GIF;
- minimum 400×400 (web candidates only — operator-supplied local files bypass the size floor);
- aspect ratio between 1:5 and 5:1;
- max 8 MB download.

### Optimisation (`optimize.py`)

EXIF auto-rotate → keep transparency if present, otherwise RGB → downscale longest side to
1200 px (never upscales) → re-encode as WebP quality 82 → SHA-256 checksum.

### Storage and linking (`storage.py`, `pipeline.py`)

- **Supabase mode:** `PUT /storage/v1/object/product-images/products/{slug}.webp` (upsert, long
  cache), public URL = `…/storage/v1/object/public/product-images/products/{slug}.webp`, and a
  mirror copy in `public/products/`.
- **Local mode:** `public/products/{slug}.webp`, URL `/products/{slug}.webp`.
- Writes `products.image_url`, `image_credit` (+ `image_status = 'published'` in Supabase) and
  inserts/updates the `product_images` provenance row.

### Rendering (`src/components/product-image.tsx`)

`ProductImage` resolves the URL (leading slash, `/public/` typo tolerance, http/https/Supabase
pass-through) and renders it with `object-contain`. If the URL is empty, invalid, or fails to load
(`onError`), it renders the illustrated `ProductPack` instead — a broken-image icon can never
appear on the site.

---

## 4. Configuration reference

All variables are read from `.env.local` / `.env` (or the process environment). See
[`.env.local.example`](../.env.local.example).

| Variable | Default | Purpose |
| --- | --- | --- |
| `IMAGE_PIPELINE_MODE` | `auto` | `auto` uses Supabase when `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are set; force with `local` / `supabase` |
| `IMAGE_PIPELINE_BUCKET` | `product-images` | Storage bucket |
| `SUPABASE_DB_URL` | — | Postgres connection for PGMQ queue ops; absent → local queue |
| `IMAGE_PIPELINE_STATE_DIR` | `./workers/.state` | Local queue, previews, provenance JSONL |
| `IMAGE_PIPELINE_MIN_SCORE` | `0.55` | Minimum match score to publish |
| `IMAGE_PIPELINE_AUTO_PUBLISH` | `1` | `0` holds every candidate for review |
| `IMAGE_PIPELINE_ALLOW_RETAILER` | `0` | Allow retailer/marketplace images to auto-publish |
| `IMAGE_PIPELINE_ALLOWED_DOMAINS` | — | Extra comma-separated hosts trusted as brand-owned |
| `IMAGE_PIPELINE_TARGET_WIDTH` | `1200` | Longest side after resize |
| `IMAGE_PIPELINE_WEBP_QUALITY` | `82` | WebP quality |
| `IMAGE_PIPELINE_MIN_WIDTH` / `MIN_HEIGHT` | `400` | Web candidate size floor |
| `IMAGE_PIPELINE_MAX_BYTES` | `8000000` | Download size cap |
| `IMAGE_PIPELINE_TIMEOUT` | `20` | Per-request timeout (seconds) |
| `IMAGE_PIPELINE_QUEUE` | `product_images` | PGMQ queue name |
| `IMAGE_PIPELINE_MIRROR_LOCAL` | `1` | Keep a local copy of uploaded images |
| `IMAGE_PIPELINE_USER_AGENT` | browser-like + `SkinLensImageBot/1.0` | Request UA |

`SKINLENS_ROOT`, `SKINLENS_DATA_DIR`, `SKINLENS_PUBLIC_DIR` override paths (handy for tests).

---

## 5. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `HTTP 403` / `HTTP 429` for a brand page | Brands block automated fetches | Run `process <slug> --image-url <url>` with a direct image URL, or save the pack shot to `public/products/` and `seed` |
| `no image candidates found` | Page is JS-rendered or has no OG/JSON-LD image | Use `--image-url` or `--from-file` |
| `match score … below threshold` | Filename/alt doesn't mention the product | Pass `--image-url` with the product slug in the path, or lower `IMAGE_PIPELINE_MIN_SCORE` |
| `held for review (retailer)` | Image comes from Nykaa/Amazon etc. | Confirm usage, then `approve <slug>`, or set `IMAGE_PIPELINE_ALLOW_RETAILER=1` |
| `Storage upload failed (400)` | Bucket or policies missing | Re-run `supabase/image_pipeline.sql`; confirm `IMAGE_PIPELINE_BUCKET=product-images` |
| `psycopg is required for Supabase Queues` | Dependencies not installed | `npm run images:setup` |
| `pgmq is not installed` notice when running SQL | Queues not enabled | Enable Queues in the Supabase dashboard, then re-run the queue section |
| Worker prints `mode: local` although keys are set | Key names wrong or `.env.local` not at repo root | Check `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`; run `images:status` |
| Image appears in Supabase but not on the site | Site still reads SQLite | Run `python -m workers.image_pipeline.cli pull` |
| `Could not update SQLite directly` | DB locked by dev server | It still updates the CSV; run `npm run db:import` |

---

## 6. Security and fair use

- `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_DB_URL` are server-side only. They are never exposed
  to the browser or to `NEXT_PUBLIC_*`.
- RLS is enabled on `product_images` (public read, service-role write). Storage has a public-read
  policy for the `product-images` bucket only.
- Product photos remain the property of their respective brands/retailers. SkinLens uses them for
  product identification with a recorded credit; the pipeline records provenance so each image can
  be audited or removed. If a brand asks for removal, delete the row in `product_images`, clear
  `products.image_url`, and re-run `images:backfill` (or supply your own photo).
