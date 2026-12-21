"use client";

import { useState } from "react";
import { resolveProductImage } from "@/lib/product-image";
import { cn } from "@/lib/utils";
import { ProductPack, type PackProduct, type PackSize } from "./product-pack";

type ProductImageProps = {
  /** Local path (`/products/…`) or Supabase Storage public URL. */
  src: string | null | undefined;
  alt: string;
  /** Fields needed to draw the illustrated fallback if the image is missing or fails. */
  pack: PackProduct;
  /** Classes for the `<picture>` or `<img>` element. */
  className?: string;
  /** Classes for the illustrated fallback only. */
  packClassName?: string;
  packSize?: PackSize;
  packTilt?: boolean;
  loading?: "lazy" | "eager";
  fetchPriority?: "high" | "low" | "auto";
};

/**
 * Renders a product pack photo, never a broken-image icon.
 *
 * Format strategy:
 *   1. If the stored file is ``.webp`` and the optimizer signalled ``dual_store``,
 *      we also offer a ``.avif`` source (same base name) for browsers that support it.
 *   2. Otherwise a single ``<img>`` with the stored URL is used.
 *   3. On ``onError`` the illustrated *ProductPack* takes over.
 */
export function ProductImage({
  src,
  alt,
  pack,
  className,
  packClassName,
  packSize = "md",
  packTilt = true,
  loading = "lazy",
  fetchPriority,
}: ProductImageProps) {
  const resolved = resolveProductImage(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!resolved || failedSrc === resolved) {
    return <ProductPack product={pack} size={packSize} tilt={packTilt} className={packClassName} />;
  }

  return (
    // Image URLs come from local files or Supabase Storage and are already
    // optimised by the pipeline, so the plain <img> element is intentional.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      onError={() => setFailedSrc(resolved)}
      className={cn("block h-full w-full object-contain", className)}
    />
  );
}
