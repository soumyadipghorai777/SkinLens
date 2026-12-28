"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const FRONT_CLAIMS = [
  { id: "01", text: '"24hr protection"' },
  { id: "02", text: '"No irritation"' },
  { id: "03", text: '"Fragrance-free"' },
  { id: "04", text: '"All-day matte"' },
  { id: "05", text: '"New-gen filters"' },
] as const;

const INCI_REALITY = [
  { id: "01", text: "Reapplication needed every 2 hrs (ISO 24444)" },
  { id: "02", text: "Octocrylene + Retinol flagged; patch test advised" },
  { id: "03", text: "Checked full INCI: no parfum listed" },
  { id: "04", text: "Silica + Isododecane base; oil-control depends on skin" },
  { id: "05", text: "3 older-gen / 1 new-gen UV filter detected" },
] as const;

export function HeroXraySlider() {
  const [value, setValue] = useState(50);
  const decodedPct = 100 - value;
  const showActive = decodedPct >= 52;

  return (
    <div className="card-3d bg-white p-4 sm:p-5">
      {/* Dual Headings Above Slider */}
      <div className="mb-3 grid grid-cols-2 items-center gap-3">
        <div
          className={cn(
            "border-[1.5px] px-3 py-2 transition-colors duration-200",
            !showActive
              ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
              : "border-[#0A0A0A] bg-white text-[#0A0A0A]",
          )}
        >
          <div className="font-mono text-[9px] uppercase tracking-widest opacity-80">
            Front of Pack
          </div>
          <div className="text-xs font-bold sm:text-sm">What you generally see</div>
        </div>
        <div
          className={cn(
            "border-[1.5px] px-3 py-2 text-right transition-colors duration-200",
            showActive
              ? "border-[#0284C7] bg-[#0284C7] text-white"
              : "border-[#0A0A0A] bg-white text-[#0A0A0A]",
          )}
        >
          <div
            className={cn(
              "font-mono text-[9px] uppercase tracking-widest",
              showActive ? "opacity-85" : "text-[#0284C7]",
            )}
          >
            Declared INCI
          </div>
          <div className="text-xs font-bold sm:text-sm">What we want to show you</div>
        </div>
      </div>

      {/* Interactive X-Ray Slider */}
      <div className="xray-wrap">
        {/* Underneath Layer: What we want to show you (INCI reality) */}
        <div className="xray-layer xray-right">
          {INCI_REALITY.map((item) => (
            <div key={item.id} className="xray-row">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#0284C7]">
                Label Reality · {item.id}
              </span>
              <span className="text-xs font-bold text-[#0A0A0A] sm:text-sm">{item.text}</span>
            </div>
          ))}
        </div>

        {/* Clipped Top Layer: What you generally see (Front claims) */}
        <div
          className="xray-layer xray-left"
          style={{ clipPath: `inset(0 ${100 - value}% 0 0)` }}
        >
          {FRONT_CLAIMS.map((item) => (
            <div key={item.id} className="xray-row">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-neutral-500">
                Front Claim · {item.id}
              </span>
              <span className="text-sm font-bold text-[#0A0A0A] sm:text-base">{item.text}</span>
            </div>
          ))}
        </div>

        {/* Vertical Light-Blue Handle */}
        <div className="xray-divider" style={{ left: `${value}%` }}>
          <div className="xray-handle">↔</div>
        </div>

        {/* Range Input for smooth Mouse, Touch & Keyboard drag */}
        <input
          type="range"
          min={4}
          max={96}
          value={value}
          onChange={(e) => setValue(Number(e.target.value))}
          className="xray-range focus-visible:outline-none"
          aria-label="Drag to peel back the label"
        />
      </div>

      {/* Instruction Cue */}
      <div className="mt-3 flex items-center justify-between font-mono text-[11px] text-neutral-600">
        <span>↔ Drag to peel back the label</span>
        <span className="border border-[#0A0A0A] bg-[#EBF5FF] px-2 py-0.5 font-bold text-[#0A0A0A]">
          {decodedPct}% decoded
        </span>
      </div>
    </div>
  );
}
