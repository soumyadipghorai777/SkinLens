import { cn } from "@/lib/utils";

export function LensMark({
  className,
  variant = "dark",
}: {
  className?: string;
  variant?: "dark" | "light";
}) {
  const disc = variant === "light" ? "#fffdf8" : "#16251f";
  const line = variant === "light" ? "#16251f" : "#f4d57f";
  return (
    <svg
      viewBox="0 0 40 40"
      role="img"
      aria-label="SkinLens"
      className={cn("h-9 w-9 shrink-0", className)}
    >
      <circle cx="20" cy="20" r="20" fill={disc} />
      <circle cx="20" cy="20" r="13.5" fill="none" stroke={line} strokeWidth="1.4" opacity="0.9" />
      <circle cx="20" cy="17.5" r="5.2" fill="#e56a3d" />
      <path d="M10.5 23.2H29.5" stroke={line} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M11.8 26.2H22" stroke={line} strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
      <path d="M27.7 9.3L30.7 12.3" stroke={line} strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

export function LensLogo({
  className,
  variant = "dark",
  wordmarkClassName,
}: {
  className?: string;
  variant?: "dark" | "light";
  wordmarkClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LensMark variant={variant} />
      <span
        className={cn(
          "font-display text-[1.6rem] font-semibold leading-none tracking-[-0.04em]",
          variant === "light" ? "text-paper" : "text-ink",
          wordmarkClassName,
        )}
      >
        skinlens
      </span>
    </span>
  );
}
