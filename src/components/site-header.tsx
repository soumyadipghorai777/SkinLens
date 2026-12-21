"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { LensLogo } from "./lens-logo";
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
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/95 backdrop-blur-xl">
      <div className="page-container flex h-[72px] items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="SkinLens home"
          className="rounded-full"
          onClick={() => setOpen(false)}
        >
          <LensLogo />
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 rounded-full border border-line/90 bg-paper/80 p-1.5 shadow-[0_1px_0_rgba(22,37,31,0.03)] lg:flex"
        >
          {NAV_LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-4 py-2 text-[13px] font-bold transition-colors",
                  active
                    ? "bg-ink text-paper shadow-sm"
                    : "text-ink-soft hover:bg-white hover:text-ink",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Link href="/products" className="btn-primary !px-5 !py-2.5 text-[13px]">
            Browse sunscreens
            <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-paper text-ink transition-colors hover:border-ink lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open ? (
        <div
          id="mobile-nav"
          className="animate-fade-in border-t border-line bg-paper/95 px-5 pb-6 pt-4 backdrop-blur-xl lg:hidden"
        >
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between rounded-2xl px-4 py-3.5 text-base font-bold transition-colors",
                    active ? "bg-ink text-paper" : "text-ink-soft hover:bg-cream",
                  )}
                >
                  {link.label}
                  <ArrowUpRight className="h-4 w-4 opacity-60" />
                </Link>
              );
            })}
          </nav>
          <Link
            href="/products"
            onClick={() => setOpen(false)}
            className="btn-sun mt-4 w-full"
          >
            Browse all sunscreens
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      ) : null}
    </header>
  );
}
