import {
  CheckCircle2,
  CircleDashed,
  CircleHelp,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import {
  CLAIM_STATUS_META,
  EVIDENCE_META,
  INGREDIENT_FLAG_META,
  VERIFICATION_META,
  type ClaimStatus,
  type EvidenceLevel,
  type FlagTone,
  type IngredientFlag,
  type VerificationStatus,
} from "@/lib/vocab";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Evidence meter                                                      */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
 /* Evidence tone map                                                   */
/ * ------------------------------------------------------------------ */
/* Structure: EvidenceLevel → { text, bar, soft }
   Cost: Adding a new evidence level requires updating this map + EVIDENCE_META.
   Upgrade path: Derive from EVIDENCE_META keys automatically (future) or consolidate
   into shared tone definition if a 4th tone is ever needed.
*/
const EVIDENCE_TONE: Record<EvidenceLevel, { text: string; bar: string; soft: string }> = {
  Strong: { text: "text-[#1f5140]", bar: "bg-[#2d6a55]", soft: "bg-moss-soft" },
  Good: { text: "text-[#315c4f]", bar: "bg-[#4d8874]", soft: "bg-[#e8f0eb]" },
  Limited: { text: "text-[#765012]", bar: "bg-[#c28a2d]", soft: "bg-butter-soft" },
  Minimal: { text: "text-ink-soft", bar: "bg-[#9a9d92]", soft: "bg-[#eeeae0]" },
};

export function EvidenceMeter({
  level,
  showLabel = true,
  className,
}: {
  level: EvidenceLevel;
  showLabel?: boolean;
  className?: string;
}) {
  const meta = EVIDENCE_META[level];
  const tone = EVIDENCE_TONE[level];
  return (
    <span
      className={cn("inline-flex items-center gap-2", className)}
      title={meta.description}
      aria-label={meta.label}
    >
      <span className="inline-flex items-end gap-[3px]" aria-hidden="true">
        {[1, 2, 3, 4].map((bar) => (
          <span
            key={bar}
            className={cn(
              "w-[5px] rounded-full",
              bar === 1 && "h-2",
              bar === 2 && "h-2.5",
              bar === 3 && "h-3",
              bar === 4 && "h-3.5",
              bar <= meta.bars ? tone.bar : "bg-line-strong/60",
            )}
          />
        ))}
      </span>
      {showLabel ? (
        <span className={cn("text-[11px] font-extrabold leading-none", tone.text)}>
          {level} evidence
        </span>
      ) : null}
    </span>
  );
}

export function EvidencePill({ level }: { level: EvidenceLevel }) {
  const tone = EVIDENCE_TONE[level];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold leading-none",
        tone.soft,
        tone.text,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", tone.bar)} />
      {level} evidence
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Ingredient flag tone map                                              */
/* ------------------------------------------------------------------ */
/* Structure: FlagTone → className string
   Cost: Adding a new flag tone requires updating this map + INGREDIENT_FLAG_META.
   Shares similar badge structure with EVIDENCE_TONE; a future refactor could
   consolidate into a single ToneDef base type if flag/evidence/claim tones diverge further.
*/

const FLAG_TONE_CLASS: Record<FlagTone, string> = {
  sun: "bg-[#fbf0d5] text-[#7a4d0c] ring-[#ead3a2]",
  good: "bg-moss-soft text-[#245043] ring-[#c5dcd1]",
  warn: "bg-warn-soft text-warn ring-[#eed9b8]",
  neutral: "bg-[#f0ece3] text-ink-soft ring-[#ded7c9]",
};

export function FlagChip({
  flag,
  className,
}: {
  flag: IngredientFlag;
  className?: string;
}) {
  const meta = INGREDIENT_FLAG_META[flag];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-extrabold leading-none ring-1 ring-inset",
        FLAG_TONE_CLASS[meta.tone],
        className,
      )}
    >
      {meta.label}
    </span>
  );
}

export function FlagChips({
  flags,
  only,
  exclude,
  max,
  className,
}: {
  flags: IngredientFlag[];
  only?: IngredientFlag[];
  exclude?: IngredientFlag[];
  max?: number;
  className?: string;
}) {
  let visible = flags;
  if (only) visible = visible.filter((flag) => only.includes(flag));
  if (exclude) visible = visible.filter((flag) => !exclude.includes(flag));
  const shown = typeof max === "number" ? visible.slice(0, max) : visible;
  const hiddenCount = visible.length - shown.length;
  if (visible.length === 0) return null;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1.5", className)}>
      {shown.map((flag) => (
        <FlagChip key={flag} flag={flag} />
      ))}
      {hiddenCount > 0 ? (
        <span className="text-[10px] font-bold text-muted">+{hiddenCount}</span>
      ) : null}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Claim status tone map                                                 */
/* ------------------------------------------------------------------ */
/* Structure: ClaimStatus → { badge, icon, border, bar }
/   Cost: Adding a new claim status requires updating this map + CLAIM_STATUS_META.
   Shares "bg-..." color pattern with EVIDENCE_TONE and FLAG_TONE_CLASS; a future
   consolidation could extract a shared color palette or base tone definition.
*/

const CLAIM_TONE: Record<
  ClaimStatus,
  { badge: string; icon: typeof CheckCircle2; border: string; bar: string }
> = {
  supported: {
    badge: "bg-moss-soft text-[#1f4f3f] ring-[#bfd9cc]",
    icon: CheckCircle2,
    border: "border-l-[#4c8a73]",
    bar: "bg-[#4c8a73]",
  },
  partly_supported: {
    badge: "bg-[#fbf0d5] text-[#7a4d0c] ring-[#ead3a2]",
    icon: CircleDashed,
    border: "border-l-[#d2a03e]",
    bar: "bg-[#d2a03e]",
  },
  unverified: {
    badge: "bg-[#eeeae1] text-ink-soft ring-[#dad3c5]",
    icon: CircleHelp,
    border: "border-l-[#a4a59c]",
    bar: "bg-[#a4a59c]",
  },
  caution: {
    badge: "bg-[#fbe5da] text-[#93401f] ring-[#efc7b2]",
    icon: TriangleAlert,
    border: "border-l-[#d76d43]",
    bar: "bg-[#d76d43]",
  },
};

export function ClaimStatusBadge({
  status,
  long = false,
  className,
}: {
  status: ClaimStatus;
  long?: boolean;
  className?: string;
}) {
  const tone = CLAIM_TONE[status];
  const meta = CLAIM_STATUS_META[status];
  const Icon = tone.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-extrabold leading-none ring-1 ring-inset",
        tone.badge,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
      {long ? meta.label : meta.short}
    </span>
  );
}

export function claimToneClasses(status: ClaimStatus) {
  return CLAIM_TONE[status];
}

/* ------------------------------------------------------------------ */
/* Verification status                                                 */
/* ------------------------------------------------------------------ */

const VERIFICATION_TONE: Record<
  VerificationStatus,
  { badge: string; icon: typeof ShieldCheck; banner: string; iconWrap: string }
> = {
  verified_official: {
    badge: "bg-moss-soft/95 text-[#1f4f3f] ring-[#bfd9cc]",
    icon: ShieldCheck,
    banner: "border-[#c5dccf] bg-[#edf5f0]",
    iconWrap: "bg-[#d8eadf] text-[#245043]",
  },
  official_with_notes: {
    badge: "bg-butter-soft/95 text-[#6e470b] ring-[#e7cf9c]",
    icon: ShieldCheck,
    banner: "border-[#ead7ab] bg-[#fdf6e5]",
    iconWrap: "bg-[#f7e5bc] text-[#765012]",
  },
  cross_checked_with_conflicts: {
    badge: "bg-[#fbe5da]/95 text-[#8f3c1e] ring-[#eec2ab]",
    icon: TriangleAlert,
    banner: "border-[#efc8b4] bg-[#fdf0e8]",
    iconWrap: "bg-[#f8d7c5] text-[#93401f]",
  },
};

export function VerificationPill({
  status,
  className,
  short = false,
}: {
  status: VerificationStatus;
  className?: string;
  short?: boolean;
}) {
  const tone = VERIFICATION_TONE[status];
  const Icon = tone.icon;
  const fullLabel = VERIFICATION_META[status].label;
  const label = short
    ? status === "cross_checked_with_conflicts"
      ? "Sources disagree"
      : status === "official_with_notes"
        ? "Official list · notes"
        : "Official list"
    : fullLabel;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-extrabold leading-none ring-1 ring-inset backdrop-blur-sm",
        tone.badge,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
      {label}
    </span>
  );
}

export function VerificationBanner({
  status,
  notes,
  className,
}: {
  status: VerificationStatus;
  notes?: React.ReactNode;
  className?: string;
}) {
  const tone = VERIFICATION_TONE[status];
  const meta = VERIFICATION_META[status];
  const Icon = tone.icon;
  return (
    <div className={cn("flex gap-3.5 rounded-3xl border p-4 sm:p-5", tone.banner, className)}>
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
          tone.iconWrap,
        )}
      >
        <Icon className="h-5 w-5" strokeWidth={2.2} />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-extrabold text-ink">{meta.label}</p>
        <div className="mt-1 text-[13px] leading-6 text-ink-soft">
          {notes ?? meta.description}
        </div>
      </div>
    </div>
  );
}
