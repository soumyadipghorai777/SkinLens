import { cn } from "@/lib/utils";

export function EvidenceBars({
  level,
  className,
}: {
  level: "strong" | "good" | "limited" | "minimal" | "Strong" | "Good" | "Limited" | "Minimal";
  className?: string;
}) {
  const normalized = level.toLowerCase();
  const filled =
    normalized === "strong"
      ? 4
      : normalized === "good"
        ? 3
        : normalized === "limited"
          ? 2
          : 1;

  return (
    <span
      className={cn("inline-flex items-center gap-1", className)}
      aria-label={`Evidence level: ${normalized} (${filled} of 4)`}
    >
      {[1, 2, 3, 4].map((n) => (
        <span key={n} className={cn("ev-bar", n <= filled && "filled")} />
      ))}
    </span>
  );
}
