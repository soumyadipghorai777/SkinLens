import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { HeroXraySlider } from "@/components/HeroXraySlider";
import { getCatalogStats, getFeaturedProducts } from "@/lib/repository";
import type { ClaimStatus } from "@/lib/vocab";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const stats = await getCatalogStats();
  return {
    title: "skinlens — Sunscreen, decoded.",
    description: `Read the full ingredient lists of ${stats.productCount} bestselling Indian sunscreens in plain English, and see how brand claims hold up against the formula.`,
  };
}

const VERDICT_CARDS: Array<{
  status: ClaimStatus;
  title: string;
  desc: string;
  cardClass: string;
  numClass: string;
}> = [
  {
    status: "supported",
    title: "Backed by published evidence",
    desc: "Published brand evidence or a consistent INCI backs the claim.",
    cardClass: "border-[1.5px] border-[#0A0A0A] bg-white p-5 shadow-[4px_4px_0px_#0284C7]",
    numClass: "font-mono text-3xl font-bold text-[#0284C7]",
  },
  {
    status: "partly_supported",
    title: "Partly supported",
    desc: "Part of the promise holds up; part outruns what the brand has shown.",
    cardClass: "border-[1.5px] border-[#0A0A0A] bg-white p-5 shadow-[4px_4px_0px_#3B82F6]",
    numClass: "font-mono text-3xl font-bold text-[#0A0A0A]",
  },
  {
    status: "unverified",
    title: "Can't be verified from the label",
    desc: "Couldn't confirm from the label or linked report. Not false — just uncheckable.",
    cardClass: "border-[1.5px] border-[#0A0A0A] bg-white p-5 shadow-[4px_4px_0px_#0A0A0A]",
    numClass: "font-mono text-3xl font-bold text-[#0A0A0A]",
  },
  {
    status: "caution",
    title: "Worth a closer look",
    desc: "Leans on marketing language, or the formula carries a flag to weigh.",
    cardClass: "border-[1.5px] border-[#0A0A0A] bg-[#EBF5FF] p-5 shadow-[4px_4px_0px_#0A0A0A]",
    numClass: "font-mono text-3xl font-bold text-[#0A0A0A]",
  },
];

export default async function HomePage() {
  const stats = await getCatalogStats();
  const featured = await getFeaturedProducts(6);

  return (
    <div>
      {/* HERO SECTION WITH PEEL-BACK LABEL X-RAY SLIDER */}
      <section className="bg-dot-grid border-b-[1.5px] border-[#0A0A0A]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Hero Left Copy */}
            <div className="space-y-6 lg:col-span-5">
              <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#0A0A0A] bg-[#EBF5FF] px-3 py-1 font-mono text-xs uppercase tracking-wider text-[#0A0A0A]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#0284C7]" />
                Edition 01 · The Sunscreen Edit
              </div>

              <h1 className="text-5xl font-bold leading-[1.01] tracking-tight text-[#0A0A0A] sm:text-6xl lg:text-7xl">
                Ever actually
                <br />
                read{" "}
                <span className="relative inline-block">
                  the back?
                  <span className="absolute bottom-1 left-0 -z-10 h-3 w-full bg-[#DBEAFE]" />
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-neutral-700 sm:text-lg">
                We read the back of Indian sunscreens so you don&apos;t have to.
                Every declared ingredient in plain English — and every brand promise checked
                against what the formula actually contains.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/products"
                  className="btn-3d rounded-sm px-6 py-3.5 text-sm font-medium"
                >
                  Explore the sunscreens ↗
                </Link>
                <Link
                  href="/compare"
                  className="btn-3d-light rounded-sm px-6 py-3.5 text-sm font-medium"
                >
                  Compare formulas
                </Link>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-black/15 pt-3 text-xs font-medium text-neutral-700">
                <span>✓ No sponsored placements</span>
                <span>✓ Official labels first</span>
                <span>✓ Plain English, no fear-mongering</span>
              </div>
            </div>

            {/* Hero Right: Peel-Back Label X-Ray Slider */}
            <div className="lg:col-span-7">
              <HeroXraySlider />
            </div>
          </div>
        </div>
      </section>

      {/* 4-COLUMN STATS BAR */}
      <section aria-label="SkinLens in numbers" className="border-b-[1.5px] border-[#0A0A0A] bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-y divide-black/15 px-4 sm:px-6 lg:grid-cols-4 lg:divide-y-0 lg:px-8">
          <div className="px-4 py-7 text-center">
            <div className="font-mono text-3xl font-bold text-[#0A0A0A] sm:text-4xl">
              {stats.productCount}
            </div>
            <div className="mt-1 text-xs text-neutral-600">
              bestselling sunscreens across {stats.brandCount} brands
            </div>
          </div>
          <div className="px-4 py-7 text-center">
            <div className="font-mono text-3xl font-bold text-[#0284C7] sm:text-4xl">
              {stats.ingredientCount}
            </div>
            <div className="mt-1 text-xs text-neutral-600">
              ingredients explained in plain English
            </div>
          </div>
          <div className="px-4 py-7 text-center">
            <div className="font-mono text-3xl font-bold text-[#0A0A0A] sm:text-4xl">
              {stats.claimCount}
            </div>
            <div className="mt-1 text-xs text-neutral-600">
              brand claims checked against the formula
            </div>
          </div>
          <div className="bg-[#EBF5FF]/50 px-4 py-7 text-center">
            <div className="font-mono text-3xl font-bold text-[#0A0A0A] sm:text-4xl">0</div>
            <div className="mt-1 text-xs text-neutral-600">
              sponsored placements nobody pays for a spot
            </div>
          </div>
        </div>
      </section>

      {/* 3-COLUMN VALUE CARDS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-[#0284C7]">
              Three ways in
            </span>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-[#0A0A0A] sm:text-4xl">
              Everything on the label, nothing behind a paywall.
            </h2>
          </div>
          <p className="max-w-sm text-sm text-neutral-600">
            Start with a sunscreen that sounds like your skin, or go straight to an ingredient you
            keep seeing on posters.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <Link href="/products" className="card-3d flex flex-col justify-between p-6">
            <div>
              <div className="mb-4 font-mono text-xs font-bold text-[#0284C7]">01</div>
              <h3 className="mb-2 text-xl font-bold tracking-tight text-[#0A0A0A]">
                The full INCI, translated
              </h3>
              <p className="text-sm leading-relaxed text-neutral-600">
                Every declared ingredient in label order, with a plain-English note on what it is,
                what it does and what to watch for. Tap any name to look closer.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-black/10 pt-4 text-sm font-bold text-[#0A0A0A]">
              <span>Browse the formulas</span>
              <span>→</span>
            </div>
          </Link>

          <Link
            href="/methodology#claim-statuses"
            className="card-3d flex flex-col justify-between bg-[#EBF5FF]/35 p-6"
          >
            <div>
              <div className="mb-4 font-mono text-xs font-bold text-[#0284C7]">02</div>
              <h3 className="mb-2 text-xl font-bold tracking-tight text-[#0A0A0A]">
                Claim Check, with context
              </h3>
              <p className="text-sm leading-relaxed text-neutral-600">
                Each brand promise is set beside the formula and the brand&apos;s own published
                evidence, then given one of four honest statuses. No bare &ldquo;fake&rdquo; or
                &ldquo;real&rdquo; stamps.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-black/10 pt-4 text-sm font-bold text-[#0A0A0A]">
              <span>See how the verdicts work</span>
              <span>→</span>
            </div>
          </Link>

          <Link href="/compare" className="card-3d flex flex-col justify-between p-6">
            <div>
              <div className="mb-4 font-mono text-xs font-bold text-[#0284C7]">03</div>
              <h3 className="mb-2 text-xl font-bold tracking-tight text-[#0A0A0A]">
                Compare like a formulator
              </h3>
              <p className="text-sm leading-relaxed text-neutral-600">
                Put two or three sunscreens side by side on UV filters, fragrance, pregnancy flags,
                shared ingredients and claim checks — before you spend.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-black/10 pt-4 text-sm font-bold text-[#0A0A0A]">
              <span>Open the compare table</span>
              <span>→</span>
            </div>
          </Link>
        </div>
      </section>

      {/* CLAIM CHECK VERDICTS OVERVIEW */}
      <section className="bg-line-grid border-y-[1.5px] border-[#0A0A0A] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl">
            <span className="font-mono text-xs uppercase tracking-widest text-[#0284C7]">
              A Claim Check
            </span>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-[#0A0A0A] sm:text-4xl">
              Brand promises, read against the formula.
            </h2>
            <p className="mt-2 text-sm text-neutral-600">
              Every claim gets one of four statuses — no scores, no scare tactics, no bare
              &ldquo;fake&rdquo; or &ldquo;real&rdquo; stamp.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VERDICT_CARDS.map((card) => (
              <div key={card.status} className={card.cardClass}>
                <div className={card.numClass}>{stats.claimCounts[card.status]}</div>
                <div className="mt-2 text-sm font-bold text-[#0A0A0A]">{card.title}</div>
                <p className="mt-1 text-xs text-neutral-600">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BESTSELLING SHELF */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-[#0284C7]">
              The Class of 2026
            </span>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-[#0A0A0A] sm:text-4xl">
              Start with the bestselling shelf.
            </h2>
          </div>
          <Link
            href="/products"
            className="btn-3d-light rounded-sm px-4 py-2 text-sm font-medium"
          >
            View all {stats.productCount} →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      </section>

      {/* METHODOLOGY TEASER */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="card-3d flex flex-col items-start justify-between gap-6 bg-[#EBF5FF]/35 p-8 sm:p-10 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="font-mono text-xs uppercase tracking-widest text-[#0284C7]">
              How we check
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0A0A0A] sm:text-3xl">
              A recipe for reading any label, not just these fifteen.
            </h2>
            <p className="mt-2 text-sm text-neutral-600">
              Official label first. Cross-check anything that doesn&apos;t match and say so. Read
              every claim against the formula. Then check the pack in your hand.
            </p>
          </div>
          <Link
            href="/methodology"
            className="btn-3d whitespace-nowrap rounded-sm px-6 py-3 text-sm font-medium"
          >
            Read the methodology →
          </Link>
        </div>
      </section>
    </div>
  );
}
