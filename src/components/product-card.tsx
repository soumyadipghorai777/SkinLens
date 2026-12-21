import Link from "next/link";
import { Sun } from "lucide-react";
import type { ProductSummary } from "@/lib/types";
import { CLAIM_STATUSES, type ClaimStatus } from "@/lib/vocab";
import { formatInr, formatSize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ProductImage } from "./product-image";
import { toPackProduct } from "./product-pack";

const DOT_CLASS: Record<ClaimStatus, string> = {
  supported: "bg-[#4c8a73]",
  partly_supported: "bg-[#d2a03e]",
  unverified: "bg-[#a4a59c]",
  caution: "bg-[#d76d43]",
};

export function ClaimDots({
  counts,
  className,
}: {
  counts: ProductSummary["claimCounts"];
  className?: string;
}) {
  const segments = CLAIM_STATUSES.flatMap((status) =>
    Array.from({ length: counts[status] }, () => status),
  );
  if (segments.length === 0) return null;
  return (
    <span
      className={cn("inline-flex items-center gap-[3px]", className)}
      aria-label={CLAIM_STATUSES.map((status) => `${counts[status]} ${status.replace("_", " ")}`).join(", ")}
    >
      {segments.map((status, index) => (
        <span
          key={`${status}-${index}`}
          className={cn("h-1.5 w-4 rounded-full", DOT_CLASS[status])}
        />
      ))}
    </span>
  );
}

export function ProductCard({
  product,
  className,
}: {
  product: ProductSummary;
  className?: string;
}) {
  const lowTrust = product.verificationStatus === "cross_checked_with_conflicts";
  const filterText =
    product.filterProfile.total === 0
      ? "No UV filter listed"
      : product.filterProfile.newGen > 0
        ? `${product.filterProfile.total} filters · ${product.filterProfile.newGen} new-gen`
        : `${product.filterProfile.total} filters · older mix`;

  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-line bg-paper transition-[opacity,box-shadow] duration-300 hover:opacity-90 hover:-translate-y-1 hover:border-line-strong hover:shadow-[0_28px_55px_-34px_rgba(22,37,31,0.45)]",
        className,
      )}
    >
      {/* Neutral stage for the pack image; ProductImage swaps in the illustration on error */}
      <div className="relative flex h-48 shrink-0 items-center justify-center overflow-hidden border-b border-line bg-[linear-gradient(180deg,#faf8f3_0%,#f1eee6_100%)]">
        <ProductImage
          src={product.imageUrl}
          alt={`${product.shortName} — ${product.brandName}`}
          pack={toPackProduct(product)}
          packSize="md"
          packTilt={false}
          packClassName="h-full w-full rounded-none"
          className="p-3 transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      </div>

      <div className="p-4 pt-0 sm:px-6 sm:pt-6">
        <div className="flex items-center justify-between gap-3">
          <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted">
            {product.brandName}
          </span>
          <span className="shrink-0 text-[10px] font-bold text-muted">
            {formatSize(product.sizeValue, product.sizeUnit)} · {formatInr(product.mrpInr)}
          </span>
        </div>

        <h3 className="mt-1.5 font-display text-[1.2rem] font-semibold leading-[1.1] tracking-[-0.01em] text-ink">
          <Link
            href={`/products/${product.slug}`}
            className="rounded-sm outline-none after:absolute after:inset-0 after:z-10 after:rounded-sm group-hover:text-moss"
          >
            {product.shortName}
          </Link>
        </h3>

        <p className="mt-1.5 line-clamp-2 text-[12px] leading-[1.5] text-ink-soft">
          {product.description}
        </p>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <span className="pill bg-[#fbf0d5] text-[#70480b]">
            <Sun className="h-2.5 w-2.5" strokeWidth={2} />
            {product.spf} · {product.pa}
          </span>
          <span className="pill bg-[#f1ede4] text-ink-soft">{filterText}</span>
          {product.evidence.hasFragrance ? (
            <span className="pill bg-warn-soft text-warn">Fragrance listed</span>
          ) : (
            <span className="pill bg-moss-soft text-[#245043]">No fragrance listed</span>
          )}
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2 border-t border-line/80 pt-3">
            <span className="inline-flex items-center gap-2">
              <ClaimDots counts={product.claimCounts} />
              <span className="text-[10px] font-bold text-muted">
                {product.claimCounts.total} claims checked
              </span>
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px] font-extrabold transition-colors",
                lowTrust ? "text-[#93401f]" : "text-ink group-hover:text-moss",
              )}
            >
              See formula
              <Sun className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}