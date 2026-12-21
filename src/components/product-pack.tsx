import { Sun } from "lucide-react";
import { getAccent } from "@/lib/accents";
import { cn, hashString } from "@/lib/utils";
import type { ProductSummary } from "@/lib/types";

export type PackProduct = Pick<
  ProductSummary,
  "slug" | "brandName" | "shortName" | "spf" | "pa" | "accent" | "filterProfile"
>;

/**
 * Keeps only the fields ProductPack needs, so client components do not receive
 * (or serialise) whole product rows.
 */
export function toPackProduct(product: PackProduct): PackProduct {
  return {
    slug: product.slug,
    brandName: product.brandName,
    shortName: product.shortName,
    spf: product.spf,
    pa: product.pa,
    accent: product.accent,
    filterProfile: product.filterProfile,
  };
}

export type PackSize = "sm" | "md" | "lg" | "hero";

const SHELL: Record<PackSize, string> = {
  sm: "aspect-[4/3] rounded-[1.25rem]",
  md: "aspect-[4/3] rounded-[1.65rem]",
  lg: "aspect-[5/4] rounded-[2rem]",
  hero: "aspect-[4/5] rounded-[1.75rem]",
};

const TUBE: Record<PackSize, string> = {
  sm: "w-[32cqw] rounded-b-[14px] rounded-t-[5px]",
  md: "w-[36cqw] rounded-b-[20px] rounded-t-[7px]",
  lg: "w-[35cqw] rounded-b-[26px] rounded-t-[9px]",
  hero: "w-[42cqw] rounded-b-[24px] rounded-t-[8px]",
};

// Container-query units keep the inner spacing proportional to the illustrated
// pack's own width, so the same component works in a card and a tiny table cell.
const PAD: Record<PackSize, string> = {
  sm: "px-[2.1cqw] pb-[2.1cqw] pt-[2.4cqw]",
  md: "px-[2.4cqw] pb-[2.4cqw] pt-[2.8cqw]",
  lg: "px-[2.8cqw] pb-[2.8cqw] pt-[3.2cqw]",
  hero: "px-[3.6cqw] pb-[3.6cqw] pt-[3.6cqw]",
};

const BRAND_TEXT: Record<PackSize, string> = {
  sm: "text-[6px] tracking-[0.14em]",
  md: "text-[7px] tracking-[0.1em] sm:text-[7.5px]",
  lg: "text-[10px] tracking-[0.14em]",
  hero: "text-[10px] tracking-[0.14em]",
};

const NAME_TEXT: Record<PackSize, string> = {
  sm: "text-[6.5px]",
  md: "text-[7.5px] sm:text-[8px]",
  lg: "text-[10.5px]",
  hero: "text-[11px]",
};

const MARK_SIZE: Record<PackSize, string> = {
  sm: "h-5 w-5",
  md: "h-6 w-6 sm:h-8 sm:w-8",
  lg: "h-11 w-11",
  hero: "h-14 w-14",
};

const SPF_TEXT: Record<PackSize, string> = {
  sm: "text-[8px]",
  md: "text-[8px] sm:text-[9px]",
  lg: "text-[12px]",
  hero: "text-[14px]",
};

const PA_TEXT: Record<PackSize, string> = {
  sm: "text-[6px]",
  md: "text-[6px] sm:text-[7px]",
  lg: "text-[9px]",
  hero: "text-[9px]",
};

/**
 * Stylised, illustrated pack art. This is deliberately not a product photo:
 * it gives every sunscreen a recognisable visual identity without pretending
 * to show the real pack, label or claims.
 */
export function ProductPack({
  product,
  size = "md",
  tilt = true,
  showKind = true,
  className,
}: {
  product: PackProduct;
  size?: PackSize;
  tilt?: boolean;
  /** Hide the small filter-kind tag when the surrounding UI already states it. */
  showKind?: boolean;
  className?: string;
}) {
  const accent = getAccent(product.accent);
  const tiltDeg = tilt ? ((hashString(product.slug) % 5) - 2) * 0.9 : 0;
  const kindLabel = product.filterProfile.kindLabel;
  const spfLabel = product.spf ?? "SPF";
  const paLabel = product.pa ?? "";

  return (
    <div
      className={cn(
        "relative isolate overflow-hidden ring-1 ring-inset ring-black/[0.06]",
        SHELL[size],
        className,
      )}
      style={{ background: accent.bg, color: accent.ink }}
      role="img"
      aria-label={`Illustrated pack for ${product.brandName} ${product.shortName}`}
    >
      {/* Decorative lens / sun geometry */}
      <div
        aria-hidden="true"
        className="absolute -right-[16%] -top-[27%] aspect-square w-[68%] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 36% 36%, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.3) 44%, rgba(255,255,255,0.02) 70%)",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute -right-[23%] -top-[34%] aspect-square w-[84%] rounded-full border"
        style={{ borderColor: `${accent.ink}1f` }}
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-[30%] -left-[14%] aspect-square w-[62%] rounded-full border"
        style={{ borderColor: `${accent.ink}1a` }}
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-[21%] -left-[8%] aspect-square w-[46%] rounded-full"
        style={{ borderColor: `${accent.ink}14`, borderWidth: "1px", borderStyle: "solid" }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage: `radial-gradient(${accent.ink} 0.6px, transparent 0.7px)`,
          backgroundSize: "9px 9px",
          maskImage: "linear-gradient(140deg, black 0%, transparent 52%)",
          WebkitMaskImage: "linear-gradient(140deg, black 0%, transparent 52%)",
        }}
      />

      {/* The illustrated tube */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className="flex h-full w-full items-center justify-center [container-type:inline-size]"
          style={{ transform: `rotate(${tiltDeg}deg)` }}
        >
          <div
            className={cn(
              "relative flex aspect-[2/3.45] flex-col items-center overflow-hidden bg-[linear-gradient(180deg,#fffefb_0%,#fbf7ee_100%)] shadow-[0_22px_36px_-16px_rgba(15,30,24,0.6),0_3px_8px_rgba(15,30,24,0.12)] ring-1 ring-black/[0.06]",
              TUBE[size],
              PAD[size],
            )}
          >
          {/* Crimped seal */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[5.5%] border-b border-black/[0.08] bg-white/70"
            style={{
              backgroundImage:
                "repeating-linear-gradient(90deg, transparent 0 4px, rgba(22,37,31,0.09) 4px 5px)",
            }}
          />
          {/* Soft side highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[14%] bg-gradient-to-r from-white/70 to-transparent"
          />
          <p
            className={cn(
              "w-full truncate text-center font-extrabold uppercase leading-none",
              BRAND_TEXT[size],
            )}
            style={{ color: accent.ink }}
          >
            {product.brandName}
          </p>

          <div className="flex min-h-0 flex-1 flex-col items-center justify-center py-[4%]">
            <Sun
              className={cn("shrink-0", MARK_SIZE[size])}
              strokeWidth={1.5}
              style={{ color: accent.ink }}
              aria-hidden="true"
            />
            <p
              className={cn(
                "mt-[5%] line-clamp-2 max-w-full text-center font-bold leading-[1.2]",
                NAME_TEXT[size],
              )}
              style={{ color: accent.ink }}
            >
              {product.shortName}
            </p>
          </div>

          <div
            className={cn(
              "flex aspect-square w-[56%] shrink-0 flex-col items-center justify-center rounded-full text-center leading-none",
              size === "hero" && "w-[58%]",
            )}
            style={{ backgroundColor: accent.ink, color: "#fffdf8" }}
          >
            <span className={cn("font-extrabold tracking-[-0.02em]", SPF_TEXT[size])}>
              {spfLabel}
            </span>
            {paLabel ? (
              <span
                className={cn("mt-[8%] font-bold opacity-85", PA_TEXT[size])}
                style={{ letterSpacing: "0.02em" }}
              >
                {paLabel}
              </span>
            ) : null}
          </div>
          </div>
        </div>
      </div>

      {/* Filter kind tag */}
      {showKind && size !== "sm" ? (
        <span
          className="absolute left-3 top-3 hidden items-center rounded-full bg-white/65 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] backdrop-blur-sm sm:inline-flex"
          style={{ color: accent.ink }}
        >
          {kindLabel}
        </span>
      ) : null}
    </div>
  );
}
