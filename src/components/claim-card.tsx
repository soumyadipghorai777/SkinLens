import { ExternalLink } from "lucide-react";
import type { Claim } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ClaimStatusBadge, claimToneClasses } from "./badges";

export function ClaimCard({ claim, index }: { claim: Claim; index: number }) {
  const tone = claimToneClasses(claim.status);
  return (
    <article
      className={cn(
        "flex h-full flex-col rounded-[1.6rem] border border-l-[5px] border-line bg-paper p-5 sm:p-6",
        tone.border,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <ClaimStatusBadge status={claim.status} long />
        <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted">
          Claim {String(index).padStart(2, "0")}
        </span>
      </div>

      <p className="mt-5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-muted">
        What the brand says
      </p>
      <blockquote className="mt-2 font-display text-[1.32rem] font-medium italic leading-[1.32] text-ink">
        “{claim.claimText}”
      </blockquote>

      <div className="mt-4 rounded-2xl bg-cream/70 px-4 py-4">
        <p className="text-[14px] font-extrabold leading-[1.45] text-ink">{claim.headline}</p>
        <p className="mt-1.5 text-[13.5px] leading-[1.65] text-ink-soft">{claim.detail}</p>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
        {claim.sourceUrl ? (
          <a
            href={claim.sourceUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 rounded-full text-[12px] font-extrabold text-ink transition-colors hover:text-sun"
          >
            See where this claim appears
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : (
          <span className="text-[11px] font-bold text-muted">Source: product listing</span>
        )}
      </div>
    </article>
  );
}
