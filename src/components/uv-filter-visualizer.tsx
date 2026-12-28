"use client";

import { cn } from "@/lib/utils";

type FilterItem = {
  commonName: string;
  type: "chemical" | "mineral" | "new-gen";
};

const TYPE_STYLES: Record<FilterItem["type"], { label: string; dot: string; badge: string }> = {
  chemical: {
    label: "Chemical",
    dot: "bg-[#0A0A0A]",
    badge: "border-[#0A0A0A] bg-white text-[#0A0A0A]",
  },
  mineral: {
    label: "Mineral",
    dot: "bg-[#0284C7]",
    badge: "border-[#0284C7] bg-[#EBF5FF] text-[#0284C7]",
  },
  "new-gen": {
    label: "New-gen",
    dot: "bg-[#3B82F6]",
    badge: "border-[#0A0A0A] bg-[#0A0A0A] text-white",
  },
};

export function UVFilterVisualizer({
  filters,
  width = 600,
  height = 400,
}: {
  filters: FilterItem[];
  width?: number;
  height?: number;
}) {
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.34;

  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#F8FAFC] p-6">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-full max-h-[360px] w-full max-w-[560px]"
        role="img"
        aria-label="UV filter composition diagram"
      >
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="#EBF5FF"
          stroke="#0A0A0A"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />
        <circle
          cx={cx}
          cy={cy}
          r={radius * 0.42}
          fill="#FFFFFF"
          stroke="#0A0A0A"
          strokeWidth="1.5"
        />
        <text
          x={cx}
          y={cy - 4}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="#0284C7"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
        >
          UV MIX
        </text>
        <text
          x={cx}
          y={cy + 14}
          textAnchor="middle"
          fontSize="16"
          fontWeight="700"
          fill="#0A0A0A"
        >
          {filters.length} filters
        </text>

        {filters.map((filter, index) => {
          const angle = (index / Math.max(filters.length, 1)) * Math.PI * 2 - Math.PI / 2;
          const x = cx + Math.cos(angle) * radius;
          const y = cy + Math.sin(angle) * radius;
          const fill =
            filter.type === "mineral"
              ? "#0284C7"
              : filter.type === "new-gen"
                ? "#3B82F6"
                : "#0A0A0A";

          return (
            <g key={filter.commonName}>
              <line
                x1={cx}
                y1={cy}
                x2={x}
                y2={y}
                stroke="#0A0A0A"
                strokeWidth="1"
                strokeOpacity="0.2"
              />
              <circle cx={x} cy={y} r="10" fill={fill} stroke="#FFFFFF" strokeWidth="2" />
              <text
                x={x}
                y={y + (Math.sin(angle) >= 0 ? 26 : -18)}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="#0A0A0A"
              >
                {filter.commonName}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {filters.map((filter) => {
          const style = TYPE_STYLES[filter.type];
          return (
            <span
              key={filter.commonName}
              className={cn(
                "inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider",
                style.badge,
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", style.dot)} />
              {filter.commonName} · {style.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function SimpleUVFilterIcon({
  filterCount,
  mineralCount,
  chemicalCount,
  newGenCount,
}: {
  filterCount: number;
  mineralCount: number;
  chemicalCount: number;
  newGenCount: number;
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-2 border-[1.5px] border-[#0A0A0A] bg-[#EBF5FF] px-4 py-2 font-mono text-xs font-bold text-[#0A0A0A]">
      <span>{filterCount} filters</span>
      {mineralCount > 0 ? <span>· {mineralCount} mineral</span> : null}
      {chemicalCount > 0 ? <span>· {chemicalCount} chemical</span> : null}
      {newGenCount > 0 ? <span>· {newGenCount} new-gen</span> : null}
    </div>
  );
}
