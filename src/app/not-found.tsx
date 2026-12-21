import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen, GitCompareArrows, Sun } from "lucide-react";
import { LensMark } from "@/components/lens-logo";

export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you were looking for isn't on SkinLens.",
};

export default function NotFound() {
  return (
    <div className="page-container flex flex-col items-center py-20 text-center sm:py-28">
      <div className="relative">
        <div
          aria-hidden="true"
          className="absolute inset-0 -m-6 rounded-full bg-butter/45 blur-2xl"
        />
        <LensMark className="relative h-20 w-20" />
      </div>

      <p className="eyebrow mt-8">404 · Off the shelf</p>
      <h1 className="display-title mt-3 max-w-2xl text-[2.8rem] leading-[1.02] text-ink sm:text-6xl">
        This page slipped <span className="italic text-sun">off the shelf.</span>
      </h1>
      <p className="mt-5 max-w-lg text-[15px] leading-7 text-ink-soft">
        The sunscreen, ingredient or page you were looking for isn&apos;t here. It may have been
        renamed, or the link might have a typo. Try one of these instead:
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/products" className="btn-primary">
          <Sun className="h-4 w-4" />
          Browse sunscreens
        </Link>
        <Link href="/ingredients" className="btn-secondary">
          <BookOpen className="h-4 w-4" />
          Ingredient dictionary
        </Link>
        <Link href="/compare" className="btn-secondary">
          <GitCompareArrows className="h-4 w-4" />
          Compare formulas
        </Link>
      </div>

      <Link
        href="/"
        className="mt-8 inline-flex items-center gap-1.5 rounded-full text-[13px] font-extrabold text-ink-soft transition-colors hover:text-sun"
      >
        Back to home
        <ArrowUpRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
