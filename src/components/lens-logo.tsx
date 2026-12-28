import { cn } from "@/lib/utils";

export function LensMark({
  className,
}: {
  className?: string;
  variant?: "dark" | "light";
}) {
  return (
    <span
      className={cn(
        "relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[#0A0A0A] bg-[#EBF5FF] transition-transform group-hover:rotate-12",
        className,
      )}
    >
      <svg
        className="h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#0A0A0A"
        strokeWidth="2"
        role="img"
        aria-label="SkinLens"
      >
        <circle cx="11" cy="11" r="6" />
        <line x1="16" y1="16" x2="21" y2="21" />
        <circle cx="11" cy="11" r="2" fill="#0284C7" stroke="none" />
      </svg>
    </span>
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
          "text-xl font-bold tracking-tight text-[#0A0A0A]",
          wordmarkClassName,
        )}
      >
        skinlens
      </span>
    </span>
  );
}
