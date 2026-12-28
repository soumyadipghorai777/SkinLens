"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LensLogo } from "./lens-logo";
import { useCompare } from "./compare-context";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/products", label: "Sunscreens" },
  { href: "/ingredients", label: "Ingredients" },
  { href: "/compare", label: "Compare" },
  { href: "/methodology", label: "How we check" },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/products") return pathname === "/products" || pathname.startsWith("/products/");
  if (href === "/ingredients")
    return pathname === "/ingredients" || pathname.startsWith("/ingredients/");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const { slugs } = useCompare();

  return (
    <header className="sticky top-0 z-40 border-b-[1.5px] border-[#0A0A0A] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="SkinLens home"
          className="group flex items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
        >
          <LensLogo />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-1.5 rounded-sm px-3.5 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#EBF5FF] font-bold text-[#0284C7]"
                    : "text-[#0A0A0A] hover:bg-[#EBF5FF]",
                )}
              >
                <span>{link.label}</span>
                {link.href === "/compare" ? (
                  <span className="rounded-full bg-[#0A0A0A] px-1.5 font-mono text-[11px] text-white">
                    {slugs.length}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/products"
            className="btn-3d rounded-full px-4 py-2 text-xs font-medium sm:text-sm"
          >
            Browse sunscreens
          </Link>
        </div>
      </div>

      {/* Mobile Nav Strip */}
      <nav
        aria-label="Mobile"
        className="flex items-center gap-2 overflow-x-auto border-t border-black/10 bg-white px-4 py-2 md:hidden"
      >
        {NAV_LINKS.map((link) => {
          const active = isActive(pathname, link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                active
                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-white"
                  : "border-[#0A0A0A]/30 bg-white text-[#0A0A0A]",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
