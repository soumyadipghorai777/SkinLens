import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LensLogo } from "./lens-logo";

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-ink text-paper">
      <div className="page-container py-14 sm:py-16">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_0.8fr_0.8fr_1fr]">
          <div>
            <Link href="/" aria-label="SkinLens home" className="inline-flex rounded-full">
              <LensLogo variant="light" />
            </Link>
            <p className="mt-5 max-w-sm text-sm leading-6 text-paper/70">
              Sunscreen ingredient lists and marketing claims, translated into plain English.
              Independent, evidence-first and built for Indian skincare shelves.
            </p>
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-paper/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-butter">
              Edition 01 · Sunscreens · Dec 2026
            </p>
          </div>

          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-paper/45">
              Explore
            </p>
            <ul className="mt-5 space-y-3 text-sm font-semibold text-paper/80">
              <li>
                <Link href="/products" className="transition-colors hover:text-butter">
                  All sunscreens
                </Link>
              </li>
              <li>
                <Link href="/ingredients" className="transition-colors hover:text-butter">
                  Ingredient dictionary
                </Link>
              </li>
              <li>
                <Link href="/compare" className="transition-colors hover:text-butter">
                  Compare side by side
                </Link>
              </li>
              <li>
                <Link href="/products?source=conflicts" className="transition-colors hover:text-butter">
                  Lists with conflicting sources
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-paper/45">
              Trust
            </p>
            <ul className="mt-5 space-y-3 text-sm font-semibold text-paper/80">
              <li>
                <Link href="/methodology" className="transition-colors hover:text-butter">
                  How we check formulas
                </Link>
              </li>
              <li>
                <Link href="/methodology#claim-statuses" className="transition-colors hover:text-butter">
                  What each verdict means
                </Link>
              </li>
              <li>
                <Link href="/methodology#evidence" className="transition-colors hover:text-butter">
                  Evidence levels
                </Link>
              </li>
              <li>
                <Link href="/methodology#references" className="transition-colors hover:text-butter">
                  References
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-paper/45">
              A note before you buy
            </p>
            <p className="mt-5 text-sm leading-6 text-paper/70">
              SkinLens explains labels and claims. It is not medical advice, a lab test, or a
              guarantee that a product will suit your skin. Always patch test and check the pack
              in your hand — formulas and labels change.
            </p>
            <p className="mt-4 text-xs leading-5 text-paper/45">
              Brand names and trademarks belong to their owners. SkinLens is independent and earns
              nothing from brand links. Illustrations are stylised, not product photos.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-paper/10 pt-6 text-xs text-paper/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} SkinLens. Made for careful shoppers.</p>
          <a
            href="https://www.aad.org/public/everyday-care/sun-protection/shade-clothing-sunscreen/how-to-apply-sunscreen"
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 font-semibold text-paper/70 transition-colors hover:text-butter"
          >
            Sunscreen basics from the AAD
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </footer>
  );
}
