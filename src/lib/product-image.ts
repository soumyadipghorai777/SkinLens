/**
 * Normalises a product image URL coming from the database.
 *
 * Accepts two shapes:
 *   - Local files under `public/`: `/products/{slug}.jpg` (served from the site root)
 *   - Absolute URLs, e.g. a Supabase Storage public URL written by the image pipeline
 *
 * Returns `null` for anything that should not be rendered (empty values, data: URIs,
 * `javascript:` and other non-http schemes).
 */
export function resolveProductImage(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (/^data:/i.test(trimmed)) return null;
  if (/^\/\//.test(trimmed)) return `https:${trimmed}`;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return null;

  // Root-relative path. Tolerate the common mistake of writing `public/products/x.jpg`
  // or `/public/products/x.jpg` — Next serves `public/` at the root, not under /public.
  return `/${trimmed.replace(/^\/+/, "")}`.replace(/^\/public\//, "/");
}

export function isRemoteImage(src: string): boolean {
  return /^https?:\/\//i.test(src);
}
