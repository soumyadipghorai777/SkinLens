import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  FlaskConical,
  GitCompareArrows,
  ScanSearch,
  Sparkles,
  Sun,
  TriangleAlert,
} from "lucide-react";
import { ClaimStatusBadge } from "@/components/badges";
import { ProductCard } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { toPackProduct } from "@/components/product-pack";
import { SectionHeading } from "@/components/section-heading";
import { getCatalogHighlights, getCatalogStats, getFeaturedProducts } from "@/lib/repository";
import { CLAIM_STATUSES, CLAIM_STATUS_META, type ClaimStatus } from "@/lib/vocab";
import { cn } from "@/lib/utils";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const stats = await getCatalogStats();
  return {
    title: "SkinLens — Sunscreen labels, decoded",
    description: `Read the full ingredient lists of ${stats.productCount} bestselling Indian sunscreens in plain English, and see how brand claims hold up against the formula.`,
  };
}

const CLAIM_EXPLAINER: Record<ClaimStatus, string> = {
  supported:
    "Published brand evidence or a consistent INCI backs the claim. It is not a SkinLens lab test.",
  partly_supported:
    "Part of the promise holds up against the formula or evidence. Part of it outruns what the brand has shown.",
  unverified:
    "We couldn't confirm this from the label, the brand's page or a linked report. Not false — just not checkable yet.",
  caution:
    "The claim is worth a closer look: it leans on marketing language, or the formula carries a flag to weigh.",
};

const STATUS_DOT: Record<ClaimStatus, string> = {
  supported: "bg-[#4c8a73]",
  partly_supported: "bg-[#d2a03e]",
  unverified: "bg-[#a4a59c]",
  caution: "bg-[#d76d43]",
};

const PILLARS = [
  {
    number: "01",
    icon: ScanSearch,
    iconClass: "bg-butter-soft text-[#7a4d0c]",
    title: "The full INCI, translated",
    copy: "Every declared ingredient in label order, with a plain-English note on what it is, what it does and what to watch for. Tap any name to look closer.",
    href: "/products",
    cta: "Browse the formulas",
  },
  {
    number: "02",
    icon: FlaskConical,
    iconClass: "bg-sun-soft text-[#93401f]",
    title: "Claim Check, with context",
    copy: "Each brand promise is set beside the formula and the brand's own published evidence, then given one of four honest statuses. No bare “fake” or “real” stamps.",
    href: "/methodology#claim-statuses",
    cta: "See how the verdicts work",
  },
  {
    number: "03",
    icon: GitCompareArrows,
    iconClass: "bg-moss-soft text-[#245043]",
    title: "Compare like a formulator",
    copy: "Put two or three sunscreens side by side on UV filters, fragrance, pregnancy flags, shared ingredients and claim checks — before you spend.",
    href: "/compare",
    cta: "Open the compare table",
  },
] as const;

const TRUST_POINTS = [
  "No sponsored placements",
  "Official labels first",
  "Plain English, no fear-mongering",
] as const;

export default async function HomePage() {
  const stats = await getCatalogStats();
  const highlights = await getCatalogHighlights();
  const featured = await getFeaturedProducts(6);
  const cover = featured[0];

  const strip = [
    {
      value: String(stats.productCount),
      label: "bestselling sunscreens",
      note: `across ${stats.brandCount} brands`,
    },
    {
      value: String(stats.ingredientCount),
      label: "ingredients explained",
      note: "in plain English",
    },
    {
      value: String(stats.claimCount),
      label: "brand claims checked",
      note: "against the formula",
    },
    {
      value: "0",
      label: "sponsored placements",
      note: "nobody pays for a spot",
    },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-28 top-8 h-80 w-80 rounded-full bg-sun-soft/70 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-40 h-96 w-96 rounded-full bg-butter/45 blur-3xl"
        />

        <div className="page-container relative grid gap-12 pb-16 pt-12 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-12 lg:pb-24 lg:pt-20">
          <div className="animate-rise">
            <span className="pill bg-paper px-3.5 py-1.5 text-ink ring-1 ring-inset ring-line">
              <Sparkles className="h-3.5 w-3.5 text-sun" />
              Edition 01 · The Sunscreen Edit
            </span>

            <h1 className="display-title mt-6 text-[3.4rem] leading-[0.95] text-ink sm:text-[4.4rem] lg:text-[5.1rem]">
              Sunscreen,
              <br />
              <span className="italic text-sun">decoded.</span>
            </h1>

            <p className="mt-6 max-w-xl text-[16px] leading-[1.75] text-ink-soft sm:text-[17px]">
              We read the back of {stats.productCount} bestselling Indian sunscreens so you don&apos;t
              have to. Every declared ingredient in plain English — and every brand promise checked
              against what the formula actually contains.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/products" className="btn-primary">
                Explore the {stats.productCount} sunscreens
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link href="/compare" className="btn-secondary">
                <GitCompareArrows className="h-4 w-4" />
                Compare formulas
              </Link>
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2.5">
              {TRUST_POINTS.map((point) => (
                <li
                  key={point}
                  className="inline-flex items-center gap-2 text-[12.5px] font-bold text-ink-soft"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-moss-soft text-[#245043]">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>

          {/* Cover formula panel */}
          <div className="relative mx-auto w-full max-w-[540px] lg:mx-0 lg:justify-self-end">
            <div
              aria-hidden="true"
              className="absolute -right-5 -top-6 h-28 w-28 rounded-full border border-sun/25 sm:-right-8 sm:-top-8 sm:h-36 sm:w-36"
            />
            <div
              aria-hidden="true"
              className="absolute -right-5 -top-6 h-28 w-28 rounded-full bg-butter/35 blur-xl sm:-right-8 sm:-top-8 sm:h-36 sm:w-36"
            />

            <div className="relative rounded-[2.5rem] border border-line bg-paper p-4 shadow-[0_38px_80px_-50px_rgba(22,37,31,0.55)] sm:p-5">
              <div className="flex items-center justify-between gap-3 px-1.5 pb-4">
                <span className="eyebrow">Cover formula</span>
                <span className="pill bg-butter-soft text-[#6e470b]">
                  <Sun className="h-3 w-3" strokeWidth={2.4} />
                  {cover.spf} · {cover.pa}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-[0.92fr_1.08fr] sm:gap-4">
                <div className="order-2 flex flex-col gap-3 sm:order-1">
                  <div className="rounded-[1.4rem] border border-line bg-cream/65 p-4">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
                      Claim check
                    </p>
                    <p className="mt-2 font-display text-[2.1rem] font-semibold leading-none text-ink">
                      {cover.claimCounts.total}
                    </p>
                    <p className="mt-1 text-[11.5px] font-bold text-muted">
                      claims checked against the INCI
                    </p>
                    <div className="mt-3.5 space-y-2">
                      {CLAIM_STATUSES.map((status) => (
                        <div
                          key={status}
                          className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-ink-soft"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[status])}
                              aria-hidden="true"
                            />
                            {CLAIM_STATUS_META[status].short}
                          </span>
                          <span className="text-ink">{cover.claimCounts[status]}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[1.4rem] border border-line bg-cream/65 p-4">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
                      Declared UV filters
                    </p>
                    <div className="mt-2 flex items-end justify-between gap-2">
                      <p className="font-display text-[2.1rem] font-semibold leading-none text-ink">
                        {cover.filterProfile.total}
                      </p>
                      <span className="pill mb-0.5 bg-paper text-ink-soft ring-1 ring-inset ring-line">
                        {cover.filterProfile.kindLabel}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {cover.filters.map((filter) => (
                        <span
                          key={filter.slug}
                          className="rounded-full bg-paper px-2.5 py-1 text-[10.5px] font-bold leading-none text-ink-soft ring-1 ring-inset ring-line"
                        >
                          {filter.commonName}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="order-1 flex justify-center sm:order-2">
                  <ProductImage
                    src={cover.imageUrl}
                    alt={`${cover.shortName} — ${cover.brandName} sunscreen`}
                    pack={toPackProduct(cover)}
                    packSize="hero"
                    className="rounded-[2.5rem] w-full max-w-[540px] max-h-[560px] object-contain shadow-[0_30px_50px_-32px_rgba(22,37,31,0.65)]"
                    packClassName="w-full max-w-[540px] shadow-[0_30px_50px_-32px_rgba(22,37,31,0.65)]"
                    loading="eager"
                    fetchPriority="high"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 rounded-[1.4rem] bg-ink px-4 py-4 text-paper sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-butter">
                    {cover.brandName}
                  </p>
                  <p className="mt-0.5 truncate font-display text-[1.2rem] font-semibold leading-tight">
                    {cover.shortName}
                  </p>
                </div>
                <Link
                  href={`/products/${cover.slug}`}
                  className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full text-[12.5px] font-extrabold text-paper transition-colors hover:text-butter sm:self-auto"
                >
                  Open the breakdown
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <section aria-label="SkinLens in numbers" className="border-y border-line bg-paper/65">
        <div className="page-container grid grid-cols-2 gap-x-6 gap-y-8 py-9 lg:grid-cols-4">
          {strip.map((item) => (
            <div key={item.label} className="flex flex-col">
              <p className="font-display text-[2.6rem] font-semibold leading-none tracking-[-0.03em] text-ink sm:text-[3.1rem]">
                {item.value}
              </p>
              <p className="mt-2 text-[13px] font-extrabold text-ink">{item.label}</p>
              <p className="mt-0.5 text-[12px] font-semibold text-muted">{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Three ways in */}
      <section className="page-container mt-20 sm:mt-24">
        <SectionHeading
          eyebrow="Three ways in"
          title={
            <>
              Everything on the label,{" "}
              <span className="italic text-sun">nothing behind a paywall.</span>
            </>
          }
          description="Start with a sunscreen that sounds like your skin, or go straight to an ingredient you keep seeing on posters."
        />

        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.number}
                className="group relative flex flex-col rounded-[2rem] border border-line bg-paper p-6 transition duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-[0_28px_55px_-38px_rgba(22,37,31,0.45)] sm:p-7"
              >
                <div className="flex items-start justify-between gap-4">
                  <span
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-2xl",
                      pillar.iconClass,
                    )}
                  >
                    <Icon className="h-5 w-5" strokeWidth={2.1} />
                  </span>
                  <span
                    className="font-display text-[2rem] font-medium italic leading-none text-line-strong"
                    aria-hidden="true"
                  >
                    {pillar.number}
                  </span>
                </div>

                <h3 className="mt-6 font-display text-[1.65rem] font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
                  {pillar.title}
                </h3>
                <p className="mt-3 text-[14px] leading-[1.7] text-ink-soft">{pillar.copy}</p>

                <Link
                  href={pillar.href}
                  className="mt-auto inline-flex items-center gap-1.5 self-start pt-6 text-[13px] font-extrabold text-ink transition-colors after:absolute after:inset-0 after:rounded-[2rem] group-hover:text-sun"
                >
                  {pillar.cta}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      {/* Claim Check */}
      <section className="page-container mt-20 sm:mt-24">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-ink px-6 py-10 text-paper sm:px-10 sm:py-12 lg:px-14 lg:py-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border border-paper/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-sun/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full border border-paper/10"
          />

          <div className="relative grid gap-10 lg:grid-cols-[0.86fr_1.14fr] lg:gap-12">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-butter">
                <FlaskConical className="h-3.5 w-3.5" />
                Claim Check
              </p>
              <h2 className="display-title mt-4 text-[2.35rem] leading-[1.04] sm:text-[3rem]">
                Brand promises,
                <br />
                <span className="italic text-butter">read against the formula.</span>
              </h2>
              <p className="mt-5 max-w-md text-[14.5px] leading-7 text-paper/70">
                We quote each claim, then check it against the declared ingredients and whatever
                evidence the brand itself publishes. Every claim gets one of four statuses — no
                scores, no scare tactics, no bare “fake” or “real” stamp.
              </p>
              <Link
                href="/methodology#claim-statuses"
                className="mt-7 inline-flex items-center gap-1.5 rounded-full text-[13px] font-extrabold text-butter transition-colors hover:text-paper"
              >
                Read the verdict definitions
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="mt-6 max-w-sm text-[11.5px] leading-5 text-paper/45">
                SkinLens does not lab-test products. “Supported” means the brand publishes evidence
                or the INCI is consistent with the claim.
              </p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {CLAIM_STATUSES.map((status) => (
                <article
                  key={status}
                  className="flex flex-col rounded-[1.6rem] border border-paper/10 bg-paper/[0.06] p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <ClaimStatusBadge status={status} long />
                    <span className="font-display text-[2rem] font-semibold leading-none text-paper">
                      {stats.claimCounts[status]}
                    </span>
                  </div>
                  <p className="mt-4 text-[13px] leading-[1.65] text-paper/70">
                    {CLAIM_EXPLAINER[status]}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Featured */}
      <section className="page-container mt-20 sm:mt-24">
        <SectionHeading
          eyebrow="The class of 2026"
          title={
            <>
              Start with the{" "}
              <span className="italic text-sun">bestselling shelf.</span>
            </>
          }
          description="Six of the most-bought daily sunscreens on Indian marketplaces, fully decoded. Open any card for the ingredient list and claim check."
          action={
            <Link href="/products" className="btn-secondary !px-5 !py-2.5 text-[13px]">
              View all {stats.productCount}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          }
        />

        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {featured.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      </section>

      {/* What the labels revealed */}
      <section className="mt-20 border-y border-line bg-paper/60 py-16 sm:mt-24 sm:py-20">
        <div className="page-container">
          <SectionHeading
            eyebrow="What the labels revealed"
            title={
              <>
                Two things worth knowing{" "}
                <span className="italic text-sun">before you add to cart.</span>
              </>
            }
            description="The patterns we found by reading every declared INCI in this edition — not by guessing from the front of the pack."
          />

          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <article className="flex flex-col rounded-[2rem] border border-[#efc8b4] bg-[#fdf0e8] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="pill bg-white/70 text-[#8f3c1e] ring-1 ring-inset ring-[#efc8b4]">
                  <TriangleAlert className="h-3.5 w-3.5" />
                  Worth a second look
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#a0644a]">
                  Source check
                </span>
              </div>

              <div className="mt-6 flex items-end gap-3">
                <span className="font-display text-[4.2rem] font-semibold leading-[0.8] tracking-[-0.04em] text-[#8f3c1e]">
                  {highlights.conflictCount}
                </span>
                <p className="pb-1 font-display text-[1.3rem] font-semibold leading-tight text-ink">
                  formulas where the
                  <br />
                  sources disagree
                </p>
              </div>

              <p className="mt-5 max-w-xl text-[14px] leading-[1.7] text-ink-soft">
                For these, official pages, pack versions or retailer listings don&apos;t line up on
                the details. We show the declared list and flag the conflict instead of pretending
                there&apos;s one tidy answer — and we tell you to check the pack in your hand.
              </p>

              <div className="mt-5 flex flex-wrap gap-1.5">
                {highlights.conflictNames.map((name) => (
                  <span
                    key={name}
                    className="rounded-full bg-white/70 px-3 py-1.5 text-[11px] font-bold leading-none text-[#7b3a20] ring-1 ring-inset ring-[#efc8b4]"
                  >
                    {name}
                  </span>
                ))}
              </div>

              <Link
                href="/products?source=conflicts"
                className="mt-auto inline-flex items-center gap-1.5 self-start pt-7 text-[13px] font-extrabold text-[#8f3c1e] transition-colors hover:text-ink"
              >
                See the flagged formulas
                <ArrowRight className="h-4 w-4" />
              </Link>
            </article>

            <article className="flex flex-col rounded-[2rem] border border-line bg-paper p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="pill bg-warn-soft text-warn ring-1 ring-inset ring-[#eed9b8]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Read the INCI, not the front
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted">
                  Fragrance check
                </span>
              </div>

              <div className="mt-6 flex items-end gap-3">
                <span className="font-display text-[4.2rem] font-semibold leading-[0.8] tracking-[-0.04em] text-warn">
                  {highlights.fragranceCount}
                </span>
                <p className="pb-1 font-display text-[1.3rem] font-semibold leading-tight text-ink">
                  of {stats.productCount} sunscreens still
                  <br />
                  list added fragrance
                </p>
              </div>

              <p className="mt-5 max-w-xl text-[14px] leading-[1.7] text-ink-soft">
                &ldquo;Fragrance-free&rdquo; on the front and fragrance-free on the back are two
                different things. We flag any declared fragrance or parfum — even when it appears
                near the end of a long ingredient list.
              </p>

              <div className="mt-5 flex flex-wrap gap-1.5">
                {highlights.fragranceNames.map((name) => (
                  <span
                    key={name}
                    className="rounded-full bg-warn-soft px-3 py-1.5 text-[11px] font-bold leading-none text-warn ring-1 ring-inset ring-[#eed9b8]"
                  >
                    {name}
                  </span>
                ))}
              </div>

              <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-2 pt-7">
                <Link
                  href="/products?fragrance=free"
                  className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-ink transition-colors hover:text-sun"
                >
                  Browse fragrance-free lists
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/ingredients?group=uv_filters"
                  className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-ink-soft transition-colors hover:text-sun"
                >
                  Meet all 16 UV filters
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Method CTA */}
      <section className="page-container mt-20 sm:mt-24">
        <div className="relative grid gap-7 overflow-hidden rounded-[2.5rem] border border-line bg-paper p-7 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-butter/30 blur-2xl"
          />
          <div className="relative">
            <p className="eyebrow">How we check</p>
            <h2 className="display-title mt-3 text-[2.1rem] leading-[1.08] text-ink sm:text-[2.65rem]">
              A recipe for reading any label,
              <br className="hidden sm:block" /> not just these fifteen.
            </h2>
            <p className="mt-4 max-w-2xl text-[14.5px] leading-7 text-ink-soft">
              Official label first. Cross-check anything that doesn&apos;t match and say so. Read
              every claim against the formula. Then check the pack in your hand, because brands
              change formulas without changing the name.
            </p>
          </div>
          <Link href="/methodology" className="btn-primary relative shrink-0 justify-self-start">
            Read the methodology
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
