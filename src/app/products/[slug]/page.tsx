import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowDown,
  ArrowUpRight,
  ChevronRight,
  CircleMinus,
  ExternalLink,
  FlaskConical,
  GitCompareArrows,
  HeartHandshake,
  Layers,
  Leaf,
  Sun,
  TriangleAlert,
} from "lucide-react";
import {
  ClaimStatusBadge,
  FlagChips,
  VerificationBanner,
  VerificationPill,
} from "@/components/badges";
import { ClaimCard } from "@/components/claim-card";
import { ProductCard, ClaimDots } from "@/components/product-card";
import { ProductIngredientList } from "@/components/ingredient-sheet";
import { ProductImage } from "@/components/product-image";
import { toPackProduct } from "@/components/product-pack";
import { SectionHeading } from "@/components/section-heading";
import {
  getCatalogStats,
  getProductDetail,
  getProductSlugs,
  getProductSummaries,
} from "@/lib/repository";
import { formatDate, formatInr, formatSize } from "@/lib/format";
import { CLAIM_STATUSES, SKIN_CONCERN_LABELS, SKIN_TYPE_LABELS, SOURCE_TYPE_LABELS } from "@/lib/vocab";
import type { ProductSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

export const dynamicParams = true;
export const revalidate = 60;

export async function generateStaticParams() {
  return (await getProductSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductDetail(slug);
  if (!product) return { title: "Sunscreen not found" };
  return {
    title: `${product.brandName} ${product.shortName} — ingredients & claim check`,
    description: `${product.spf} ${product.pa} sunscreen with ${product.ingredientCount} declared ingredients. Read the full INCI list, ingredient explanations and claim check.`,
  };
}

async function getRelatedProducts(product: ProductSummary): Promise<ProductSummary[]> {
  return (await getProductSummaries())
    .filter((item) => item.slug !== product.slug)
    .map((item) => {
      const concernOverlap = item.concerns.filter((concern) =>
        product.concerns.includes(concern),
      ).length;
      const skinOverlap = item.skinTypes.filter((skin) => product.skinTypes.includes(skin)).length;
      const score =
        concernOverlap * 3 +
        skinOverlap +
        (item.filterProfile.kind === product.filterProfile.kind ? 2 : 0) +
        (item.brandSlug === product.brandSlug ? 5 : 0);
      return { item, score };
    })
    .sort((a, b) => b.score - a.score || a.item.sortOrder - b.item.sortOrder)
    .slice(0, 3)
    .map(({ item }) => item);
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductDetail(slug);
  if (!product) notFound();

  const related = await getRelatedProducts(product);
  const { productCount } = await getCatalogStats();
  const { filterProfile, evidence, claimCounts } = product;
  const activeClaimCount = claimCounts.total;

  const filterNote =
    filterProfile.total === 0
      ? "No UV filters were found on this label."
      : `${filterProfile.mineral} mineral · ${filterProfile.chemical} chemical`;

  const generationNote = `${filterProfile.newGen} new-generation · ${filterProfile.oldGen} older-generation`;

  const flagNote = evidence.hasPregnancyNote
    ? `Pregnancy flag: ${evidence.pregnancyIngredients.join(", ")}`
    : "No pregnancy-flag filters listed";

  return (
    <div className="pb-6">
      {/* Breadcrumb */}
      <div className="page-container pt-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12px] font-bold text-muted">
          <Link href="/" className="rounded-full px-1 transition-colors hover:text-ink">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <Link href="/products" className="rounded-full px-1 transition-colors hover:text-ink">
            Sunscreens
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate px-1 text-ink-soft" aria-current="page">
            {product.shortName}
          </span>
        </nav>
      </div>

      {/* Hero */}
      <div className="page-container mt-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:items-start lg:gap-12">
          <div>
            <div className="lg:sticky lg:top-24 lg:left-0">
              <ProductImage
                src={product.imageUrl}
                alt={`${product.shortName} — ${product.brandName} sunscreen pack`}
                pack={toPackProduct(product)}
                packSize="lg"
                className="rounded-[1.75rem] h-[320px] w-full object-contain"
                packClassName="w-full"
                loading="eager"
                fetchPriority="high"
              />
              {product.imageUrl ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-bold text-muted">
                  <span>{product.imageCredit ? `Image: ${product.imageCredit}` : "Product image from brand product page."}</span>
                  <span>Source checked {formatDate(product.ingredientsCheckedOn)}</span>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-bold text-muted">
                  <span>Stylised pack illustration, not a product photo.</span>
                  <span>Source checked {formatDate(product.ingredientsCheckedOn)}</span>
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="pill bg-ink px-3.5 py-1.5 text-paper">{product.brandName}</span>
              <VerificationPill status={product.verificationStatus} short />
              {product.format ? (
                <span className="pill bg-paper px-3.5 py-1.5 text-ink-soft ring-1 ring-inset ring-line">
                  {product.format}
                </span>
              ) : null}
              {product.finish ? (
                <span className="pill bg-paper px-3.5 py-1.5 text-ink-soft ring-1 ring-inset ring-line">
                  {product.finish}
                </span>
              ) : null}
            </div>

            <h1 className="display-title mt-4 text-[2.5rem] leading-[1.04] text-ink sm:text-[3.1rem]">
              {product.name}
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-7 text-ink-soft sm:text-base">
              {product.description}
            </p>

            <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
              <MetaCell label="SPF" value={product.spf ?? "—"} />
              <MetaCell label="UVA rating" value={product.pa ?? "—"} />
              <MetaCell label="Pack size" value={formatSize(product.sizeValue, product.sizeUnit)} />
              <MetaCell
                label="Indicative MRP"
                value={formatInr(product.mrpInr)}
                hint={product.priceCheckedOn ? `checked ${formatDate(product.priceCheckedOn)}` : undefined}
              />
            </dl>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link href={`/compare?products=${product.slug}`} className="btn-primary">
                <GitCompareArrows className="h-4 w-4" />
                Add to compare
              </Link>
              <a href="#ingredients" className="btn-secondary">
                Jump to ingredients
                <ArrowDown className="h-4 w-4" />
              </a>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#c9dfd2] bg-moss-soft/65 p-4">
                <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#1f5140]">
                  <HeartHandshake className="h-4 w-4" />
                  Best for
                </p>
                <p className="mt-2 text-[13.5px] leading-6 text-ink-soft">{product.bestFor}</p>
              </div>
              <div className="rounded-2xl border border-[#ead9c0] bg-[#fbf4e9] p-4">
                <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#7a4d0c]">
                  <CircleMinus className="h-4 w-4" />
                  Think twice if
                </p>
                <p className="mt-2 text-[13.5px] leading-6 text-ink-soft">{product.notIdealFor}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px]">
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span className="font-extrabold text-muted">Skin types:</span>
                {product.skinTypes.map((skin) => (
                  <span key={skin} className="pill bg-paper px-2.5 py-1 text-ink-soft ring-1 ring-inset ring-line">
                    {SKIN_TYPE_LABELS[skin]}
                  </span>
                ))}
              </span>
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span className="font-extrabold text-muted">Concerns:</span>
                {product.concerns.map((concern) => (
                  <span key={concern} className="pill bg-paper px-2.5 py-1 text-ink-soft ring-1 ring-inset ring-line">
                    {SKIN_CONCERN_LABELS[concern]}
                  </span>
                ))}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Verification status */}
      <div className="page-container mt-9">
        <VerificationBanner
          status={product.verificationStatus}
          notes={
            product.verificationStatus === "cross_checked_with_conflicts"
              ? "Official pages, test pages or pack versions show different details for this product. Read the source notes before relying on this list, and check the pack in your hand."
              : product.verificationStatus === "official_with_notes"
                ? "The declared INCI comes from the brand's own product page. Read the source notes for version, disclosure or rating details that affect how you read it."
                : undefined
          }
        />
      </div>

      {/* Formula snapshot */}
      <section className="page-container mt-14" aria-labelledby="snapshot-heading">
        <SectionHeading
          eyebrow="At a glance"
          title={<span id="snapshot-heading">Formula snapshot</span>}
          description="The numbers that matter before you read the full list — counted from the declared INCI, not from marketing copy."
        />

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={<Sun className="h-5 w-5" />}
            iconClass="bg-butter-soft text-[#7a4d0c]"
            label="UV filters"
            value={String(filterProfile.total)}
            note={filterNote}
          />
          <StatCard
            icon={<Layers className="h-5 w-5" />}
            iconClass="bg-moss-soft text-[#245043]"
            label="Filter mix"
            value={filterProfile.kindLabel}
            note={generationNote}
          />
          <StatCard
            icon={<FlaskConical className="h-5 w-5" />}
            iconClass="bg-sun-soft text-[#93401f]"
            label="Claim check"
            value={`${activeClaimCount} claims`}
            note={
              activeClaimCount > 0
                ? `${claimCounts.supported} supported · ${claimCounts.partly_supported} partly · ${claimCounts.unverified} need proof · ${claimCounts.caution} caution`
                : "No claims captured yet"
            }
            footer={<ClaimDots counts={claimCounts} />}
          />
          <StatCard
            icon={<Leaf className="h-5 w-5" />}
            iconClass="bg-[#e9f1ea] text-[#245043]"
            label="Flags to know"
            value={evidence.hasFragrance ? "Fragrance listed" : "No fragrance listed"}
            note={flagNote}
          />
        </div>

        <div className="mt-5 rounded-[1.75rem] border border-line bg-paper p-5 sm:p-6">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">The UV filter team</p>
              <h3 className="mt-1.5 font-display text-[1.65rem] font-semibold leading-tight text-ink">
                What is actually blocking the sun
              </h3>
            </div>
            <p className="text-[12px] font-bold text-muted">Ordered as they appear on the label</p>
          </div>

          {product.filters.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2.5">
              {product.filters.map((filter) => (
                <Link
                  key={filter.slug}
                  href={`/ingredients/${filter.slug}`}
                  className="group inline-flex items-center gap-3 rounded-2xl border border-line bg-cream/55 py-2.5 pl-3.5 pr-3 transition-all hover:border-ink hover:bg-white"
                >
                  <span>
                    <span className="block text-[13px] font-extrabold leading-tight text-ink group-hover:text-moss">
                      {filter.commonName}
                    </span>
                    <FlagChips
                      flags={filter.flags}
                      only={["uv_mineral", "uv_new_gen", "uv_old_gen", "uv_broad_spectrum"]}
                      max={3}
                      className="mt-1.5"
                    />
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink-soft">No UV filters were identified on this label.</p>
          )}

          <p className="mt-4 max-w-4xl text-[12.5px] leading-[1.65] text-muted">
            “New-generation” and “older-generation” are rough guides to when a filter came into
            wide use — not safety scores. Every filter listed here is approved for cosmetic use in
            India; what matters is the complete formula and how it is tested. Tap any filter to
            read its plain-English note.
          </p>
        </div>
      </section>

      {/* Claim check */}
      <section className="page-container mt-16" aria-labelledby="claims-heading">
        <SectionHeading
          eyebrow="Claim Check"
          title={<span id="claims-heading">What the brand promises, checked against the formula</span>}
          description="Each claim is placed next to the declared ingredients and the brand's own published evidence. We never give a bare “fake” or “real” stamp — context matters."
        />

        {product.claims.length > 0 ? (
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {product.claims.map((claim, index) => (
              <ClaimCard key={claim.id} claim={claim} index={index + 1} />
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-2xl border border-line bg-paper p-5 text-sm text-ink-soft">
            No claims have been captured for this product yet.
          </p>
        )}

        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-line bg-paper/70 px-4 py-4 text-[12px] leading-5 text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-3xl">
            <span className="font-extrabold text-ink">How to read this:</span> “Supported” means
            the brand publishes evidence or the INCI is consistent with the claim — not that
            SkinLens independently lab-tested the product. “Needs proof” means we could not verify
            it from the label or a linked report.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {CLAIM_STATUSES.map((status) => (
              <ClaimStatusBadge key={status} status={status} />
            ))}
          </div>
        </div>
      </section>

      {/* Full ingredient list */}
      <section id="ingredients" className="page-container mt-16 scroll-mt-24" aria-labelledby="ingredients-heading">
        <SectionHeading
          eyebrow="Full INCI list"
          title={<span id="ingredients-heading">Every ingredient, in label order</span>}
          description="Tap any ingredient to open a plain-English note: what it is, what it does, and what to watch for. Numbers follow the label order, not percentages."
          action={
            <div className="flex flex-wrap gap-2">
              <span className="pill bg-ink px-3.5 py-1.5 text-paper">
                {product.ingredientCount} unique ingredients
              </span>
              <span className="pill bg-paper px-3.5 py-1.5 text-ink-soft ring-1 ring-inset ring-line">
                {product.labelPositionCount} label positions
              </span>
            </div>
          }
        />

        <div className="mt-5 flex flex-col gap-2 rounded-2xl border border-line bg-paper/70 px-4 py-3.5 text-[12px] leading-5 text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <span>
            Declared list from{" "}
            <a
              href={product.ingredientSourceUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="font-extrabold text-ink underline decoration-line-strong underline-offset-2 transition-colors hover:text-sun"
            >
              {product.ingredientSourceTitle}
            </a>
            , checked {formatDate(product.ingredientsCheckedOn)}.
          </span>
          <span className="shrink-0 text-muted">
            Blends are split into tappable parts · label numbers stay the same
          </span>
        </div>

        <div className="mt-4">
          <ProductIngredientList product={product} groups={product.groups} />
        </div>
      </section>

      {/* Source notes and paper trail */}
      <section className="page-container mt-16" aria-labelledby="sources-heading">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[1.75rem] border border-line bg-paper p-6 sm:p-7">
            <p className="eyebrow">Source notes & version watch</p>
            <h2
              id="sources-heading"
              className="mt-2.5 font-display text-[2rem] font-semibold leading-[1.1] text-ink"
            >
              Why another website may show a different list
            </h2>
            <p className="mt-4 text-[14px] leading-7 text-ink-soft">{product.sourceNotes}</p>

            <div className="mt-5 rounded-2xl border border-[#ead9c0] bg-[#fbf4e9] p-4">
              <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#7a4d0c]">
                <TriangleAlert className="h-3.5 w-3.5" />
                Before you buy
              </p>
              <p className="mt-2 text-[13px] leading-6 text-ink-soft">
                Match the ingredient list and PA rating on the pack you receive with the ones shown
                here. Brands reformulate without changing the product name, and retailers can hold
                old stock.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] font-bold text-muted">
              <a
                href={product.ingredientSourceUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 text-ink transition-colors hover:text-sun"
              >
                Open primary source
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <span>Prices checked {formatDate(product.priceCheckedOn)}</span>
              <span>Ingredients checked {formatDate(product.ingredientsCheckedOn)}</span>
            </div>
          </div>

          <div className="rounded-[1.75rem] border border-line bg-paper p-6 sm:p-7">
            <p className="eyebrow">Paper trail</p>
            <h2 className="mt-2.5 font-display text-[2rem] font-semibold leading-[1.1] text-ink">
              Sources we looked at
            </h2>
            <ul className="mt-5 space-y-5">
              {product.sources.map((source) => (
                <li key={source.id} className="border-b border-line/80 pb-5 last:border-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="pill bg-cream px-2.5 py-1 text-ink-soft">
                      {SOURCE_TYPE_LABELS[source.sourceType]}
                    </span>
                    <span className="text-[11px] font-bold text-muted">
                      Accessed {formatDate(source.accessedOn)}
                    </span>
                  </div>
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="group mt-2 inline-flex items-start gap-1.5 text-[14.5px] font-extrabold leading-5 text-ink transition-colors hover:text-sun"
                  >
                    {source.title}
                    <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  </a>
                  {source.publisher ? (
                    <p className="text-[12px] font-semibold text-muted">{source.publisher}</p>
                  ) : null}
                  {source.notes ? (
                    <p className="mt-1.5 text-[13px] leading-6 text-ink-soft">{source.notes}</p>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[12px] leading-5 text-muted">
              Ingredient functions are also cross-checked against CosIng, the FDA sunscreen guide
              and INCIDecoder. See the full{" "}
              <Link href="/methodology" className="font-bold text-ink underline decoration-line-strong underline-offset-2 hover:text-sun">
                methodology
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      {/* Related */}
      <section className="page-container mt-16">
        <SectionHeading
          eyebrow="Keep exploring"
          title="Similar sunscreens"
          description="Chosen for similar skin types, concerns or filter style — not because they are better or worse."
          action={
            <Link href="/products" className="btn-secondary !px-5 !py-2.5 text-[13px]">
              View all {productCount}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          }
        />
        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {related.map((item) => (
            <ProductCard key={item.slug} product={item} />
          ))}
        </div>
      </section>
    </div>
  );
}

function MetaCell({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="bg-paper px-4 py-3.5">
      <dt className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">{label}</dt>
      <dd className="mt-1.5 font-display text-[1.35rem] font-semibold leading-none text-ink">
        {value}
      </dd>
      {hint ? <p className="mt-1.5 text-[10px] font-bold text-muted">{hint}</p> : null}
    </div>
  );
}

function StatCard({
  icon,
  iconClass,
  label,
  value,
  note,
  footer,
}: {
  icon: React.ReactNode;
  iconClass: string;
  label: string;
  value: string;
  note: string;
  footer?: React.ReactNode;
}) {
  return (
    <div className="flex h-full flex-col rounded-[1.6rem] border border-line bg-paper p-5">
      <div className="flex items-center gap-3">
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", iconClass)}>
          {icon}
        </span>
        <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-muted">{label}</p>
      </div>
      <p className="mt-4 font-display text-[1.55rem] font-semibold leading-[1.12] tracking-[-0.015em] text-ink">
        {value}
      </p>
      <p className="mt-2 text-[12.5px] leading-5 text-ink-soft">{note}</p>
      {footer ? <div className="mt-auto pt-3">{footer}</div> : null}
    </div>
  );
}
