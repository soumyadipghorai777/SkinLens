"use client";

import Link from "next/link";
import type { ProductSummary } from "@/lib/types";
import { CLAIM_STATUSES, type ClaimStatus } from "@/lib/vocab";
import { formatSize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ProductImage } from "@/components/product-image";
import { toPackProduct } from "@/components/product-pack";
import { useCompare } from "@/components/compare-context";

const DOT_CLASS: Record<ClaimStatus, string> = {
  supported: "bg-[#0284C7]",
  partly_supported: "bg-[#3B82F6]",
  unverified: "bg-neutral-400",
  caution: "bg-[#0A0A0A]",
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
      aria-label={CLAIM_STATUSES.map(
        (status) => `${counts[status]} ${status.replace("_", " ")}`,
      ).join(", ")}
    >
      {segments.map((status, index) => (
        <span
          key={`${status}-${index}`}
          className={cn("h-1.5 w-4 rounded-sm border border-[#0A0A0A]/20", DOT_CLASS[status])}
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
  const { has, toggle } = useCompare();
  const inCmp = has(product.slug);
  const lowTrust = product.verificationStatus === "cross_checked_with_conflicts";
  const filterLabel =
    product.filterProfile.mineral > 0 && product.filterProfile.chemical > 0
      ? "Hybrid"
      : product.filterProfile.mineral > 0
        ? "Mineral"
        : product.filterProfile.chemical > 0
          ? "Chemical"
          : "UV Mix";

  return (
    <article
      className={cn(
        "card-3d group relative flex h-full flex-col justify-between p-4",
        className,
      )}
    >
      <div>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="truncate font-mono text-[11px] font-bold uppercase tracking-wider text-[#0A0A0A]">
            {product.brandName}
          </span>
          <span className="shrink-0 border border-[#0A0A0A] bg-[#EBF5FF] px-1.5 py-0.5 font-mono text-[10px] text-[#0A0A0A]">
            {formatSize(product.sizeValue, product.sizeUnit)}
          </span>
        </div>

        <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden border-[1.5px] border-[#0A0A0A] bg-[#F8FAFC] p-4 transition-colors group-hover:bg-[#EBF5FF]/40">
          <ProductImage
            src={product.imageUrl}
            alt={`${product.brandName} ${product.shortName}`}
            pack={toPackProduct(product)}
            className="h-full w-full object-contain"
          />
        </div>

        <h3 className="mt-3 text-lg font-bold tracking-tight text-[#0A0A0A] transition-colors group-hover:text-[#0284C7]">
          <Link
            href={`/products/${product.slug}`}
            className="rounded-sm outline-none after:absolute after:inset-0 after:z-10"
          >
            {product.shortName}
          </Link>
        </h3>

        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-neutral-600">
          {product.description}
        </p>
      </div>

      <div className="mt-4 border-t border-black/15 pt-3">
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          <span className="border border-[#0A0A0A] bg-[#0A0A0A] px-2 py-0.5 font-mono text-[10px] text-white">
            {product.spf} {product.pa}
          </span>
          <span className="border border-[#0A0A0A] bg-white px-2 py-0.5 font-mono text-[10px] text-[#0A0A0A]">
            {filterLabel}
          </span>
          {lowTrust ? (
            <span className="border border-[#0A0A0A] bg-[#EBF5FF] px-2 py-0.5 font-mono text-[10px] text-[#0A0A0A]">
              Sources disagree
            </span>
          ) : null}
        </div>

        <div className="relative z-20 flex items-center justify-between text-xs font-bold text-[#0A0A0A]">
          <Link
            href={`/products/${product.slug}`}
            className="transition-colors group-hover:text-[#0284C7]"
          >
            See formula →
          </Link>
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              toggle(product.slug);
            }}
            className={cn(
              "border border-[#0A0A0A] px-2 py-0.5 font-mono text-[10px] uppercase transition-colors",
              inCmp ? "bg-[#DBEAFE] text-[#0A0A0A]" : "bg-white text-[#0A0A0A] hover:bg-[#EBF5FF]",
            )}
          >
            {inCmp ? "✓ Compared" : "+ Compare"}
          </button>
        </div>
      </div>
    </article>
  );
}
