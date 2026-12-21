import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  FlaskConical,
  Scale,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { ClaimStatusBadge, EvidenceMeter, VerificationPill } from "@/components/badges";
import {
  getCatalogStats,
  getProductSummaries,
  getReferences,
} from "@/lib/repository";
import {
  CLAIM_STATUSES,
  CLAIM_STATUS_META,
  EVIDENCE_LEVELS,
  EVIDENCE_META,
  VERIFICATION_META,
  VERIFICATION_STATUSES,
  type ClaimStatus,
  type VerificationStatus,
} from "@/lib/vocab";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Methodology & limits — how we check sunscreen labels",
  description:
    "How SkinLens sources ingredient lists, cross-checks disagreements, grades evidence and writes Claim Check verdicts — plus what this edition does not do.",
};

const SECTIONS = [
  { id: "labels", label: "Where lists come from" },
  { id: "claim-check", label: "How Claim Check works" },
  { id: "claim-statuses", label: "What each verdict means" },
  { id: "evidence", label: "Ingredient evidence levels" },
  { id: "filters", label: "Filters, flags & words" },
  { id: "limits", label: "What we don't do" },
  { id: "references", label: "References" },
] as const;

const PRINCIPLES = [
  {
    number: "01",
    title: "Start with the brand's own label",
    copy: "Every formula begins with the full INCI from the brand's product page or official listing. The source link and the date we checked it stay on the product page.",
  },
  {
    number: "02",
    title: "Cross-check — and show the seams",
    copy: "Where another source, page or pack version differs, we don't quietly pick a favourite. We keep the declared list, flag the conflict and tell you exactly what didn't match.",
  },
  {
    number: "03",
    title: "No bare “fake” or “real” stamps",
    copy: "We're not an authenticity service or a testing lab. We explain what the formula says, what the brand has published, and where the gaps are — so you can decide.",
  },
] as const;

const CLAIM_STATUS_DETAIL: Record<ClaimStatus, string> = {
  supported:
    "The brand publishes evidence for the claim — for example an in-vivo SPF or UVA test summary, or ingredient data — or the declared INCI is clearly consistent with the promise.",
  partly_supported:
    "Some of the claim holds up: the hero ingredient is present, or a test covers part of the promise. Other parts — concentration, a specific benefit or “all-day” style language — are not shown.",
  unverified:
    "We couldn't confirm the claim from the label, the brand's page or a linked report. That doesn't mean it's false; it means the promise isn't checkable yet.",
  caution:
    "The claim leans on marketing language, or the declared formula carries a detail worth knowing before you buy — fragrance in a sensitive-skin product, a pregnancy-consult flag, or filter names that don't match the published INCI.",
};

const FLAG_NOTES = [
  {
    title: "Fragrance listed",
    tone: "warn" as const,
    body: "Added fragrance or parfum is flagged wherever it appears in the INCI, even near the end. It's not “bad” for everyone — but it matters for reactive or eczema-prone skin, and it's the opposite of what a “fragrance-free” front label implies.",
  },
  {
    title: "Pregnancy: ask a doctor",
    tone: "warn" as const,
    body: "Four filters — oxybenzone, octinoxate, homosalate and octocrylene — carry our prompt to talk to a doctor if you're pregnant or breastfeeding. It's a flag for that conversation, not a ruling that the product is unsafe.",
  },
  {
    title: "Environment note",
    tone: "warn" as const,
    body: "Some filters, including oxybenzone, octinoxate and octocrylene, have environmental safety concerns, particularly for coral reefs. We note them so you can weigh them — we don't call any approved filter “toxic”.",
  },
  {
    title: "Undisclosed blend",
    tone: "neutral" as const,
    body: "Sometimes a label lists a trade-name silicone blend without breaking down what's inside it. We mark the part we can't identify instead of guessing at its components.",
  },
] as const;

const LIMITS = [
  {
    title: "We don't lab-test sunscreen.",
    copy: "SPF and PA ratings are as declared by the brand. We read labels and published evidence; we don't re-measure protection in a lab, so we can't catch a mis-tested batch.",
  },
  {
    title: "We don't give medical advice.",
    copy: "Ingredient notes are general and educational. If you're pregnant, managing a skin condition or reacting badly to a product, speak to a doctor or dermatologist.",
  },
  {
    title: "We don't authenticate stock.",
    copy: "We can't tell whether a bottle in your hand is genuine. Buying from the brand's official store or an authorised seller is the reliable way to avoid counterfeits.",
  },
  {
    title: "We don't track live prices.",
    copy: "MRPs are indicative, checked on 19 December 2026, and change with pack size, platform and sale. A blank price means we didn't capture one, not that the product is free.",
  },
  {
    title: "We can't promise a formula suits you.",
    copy: "Allergies and sensitivities are individual. Patch test first, and check that the pack you receive matches the ingredient list and PA rating shown here.",
  },
  {
    title: "We aren't affiliated with any brand.",
    copy: "No brand paid to be included or to change a status. Brand names and trademarks belong to their owners; the pack visuals on this site are stylised illustrations, not official pack shots.",
  },
] as const;

export const revalidate = 60;

export default async function MethodologyPage() {
  const stats = await getCatalogStats();
  const products = await getProductSummaries();
  const references = await getReferences();

  const verificationCounts: Record<VerificationStatus, number> = {
    verified_official: 0,
    official_with_notes: 0,
    cross_checked_with_conflicts: 0,
  };
  for (const product of products) {
    verificationCounts[product.verificationStatus] += 1;
  }

  return (
    <div className="page-container pb-12 pt-10 sm:pt-14">
      {/* Header */}
      <header className="relative max-w-3xl">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="pill bg-ink px-3.5 py-1.5 text-paper">
            <BookOpen className="h-3.5 w-3.5 text-butter" />
            Methodology &amp; limits
          </span>
          <span className="text-[12px] font-bold text-muted">
            Edition 01 · Updated 19 December 2026
          </span>
        </div>
        <h1 className="display-title mt-5 text-[2.7rem] leading-[1.02] text-ink sm:text-6xl">
          How SkinLens checks{" "}
          <span className="italic text-sun">a sunscreen.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-[15px] leading-7 text-ink-soft sm:text-base">
          The short version: we start with what the brand itself declares, keep every disagreement
          visible, and read each promise against the formula and the evidence behind it. Here is
          the longer version — along with what this edition can&apos;t tell you.
        </p>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[228px_minmax(0,1fr)] lg:gap-16">
        {/* Side nav */}
        <aside className="hidden lg:block">
          <nav
            aria-label="On this page"
            className="sticky top-24 rounded-[1.6rem] border border-line bg-paper p-5"
          >
            <p className="eyebrow">On this page</p>
            <ul className="mt-4 space-y-1">
              {SECTIONS.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="flex items-baseline gap-2.5 rounded-xl px-2.5 py-2 text-[12.5px] font-bold text-ink-soft transition-colors hover:bg-cream hover:text-ink"
                  >
                    <span className="text-[10px] font-extrabold tabular-nums text-muted">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {section.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-2xl bg-ink p-4 text-paper">
              <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-butter">
                <Sparkles className="h-3.5 w-3.5" />
                Independent by design
              </p>
              <p className="mt-2 text-[11.5px] leading-5 text-paper/70">
                No sponsored products, no affiliate links, no brand approval over verdicts.
              </p>
            </div>
          </nav>
        </aside>

        {/* Main column */}
        <div className="min-w-0 space-y-16">
          {/* Short version */}
          <section aria-labelledby="short-heading">
            <p className="eyebrow">The short version</p>
            <h2
              id="short-heading"
              className="display-title mt-2.5 text-[2rem] leading-[1.1] text-ink sm:text-[2.4rem]"
            >
              Official label first. Claims get context. Doubts stay visible.
            </h2>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {PRINCIPLES.map((principle) => (
                <article
                  key={principle.number}
                  className="flex flex-col rounded-[1.65rem] border border-line bg-paper p-5"
                >
                  <span className="font-display text-[1.9rem] font-medium italic leading-none text-line-strong">
                    {principle.number}
                  </span>
                  <h3 className="mt-4 font-display text-[1.3rem] font-semibold leading-[1.2] text-ink">
                    {principle.title}
                  </h3>
                  <p className="mt-2.5 text-[13px] leading-[1.7] text-ink-soft">{principle.copy}</p>
                </article>
              ))}
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
              {[
                { value: stats.productCount, label: "sunscreens decoded" },
                { value: stats.brandCount, label: "brands covered" },
                { value: stats.ingredientCount, label: "ingredients explained" },
                { value: stats.claimCount, label: "claims checked" },
              ].map((item) => (
                <div key={item.label} className="bg-paper px-4 py-4">
                  <dt className="sr-only">{item.label}</dt>
                  <dd>
                    <span className="block font-display text-[1.9rem] font-semibold leading-none text-ink">
                      {item.value}
                    </span>
                    <span className="mt-1.5 block text-[11px] font-bold text-muted">
                      {item.label}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Where lists come from */}
          <section id="labels" aria-labelledby="labels-heading" className="scroll-mt-24">
            <p className="eyebrow">01 · Ingredient lists</p>
            <h2
              id="labels-heading"
              className="display-title mt-2.5 text-[2rem] leading-[1.1] text-ink sm:text-[2.4rem]"
            >
              Where our ingredient lists come from
            </h2>
            <div className="prose-copy mt-4 max-w-3xl">
              <p>
                For every product we start with the <strong className="font-bold text-ink">full INCI
                as the brand publishes it</strong> — on the product page, an official listing, or a
                legible pack photo where that&apos;s all that exists. We archive the raw list
                together with its source link and the date checked.
              </p>
              <p>
                We then cross-check the formula against a second source where one is available: a
                brand test page, a retailer listing or a label photo. If those agree, the list is
                marked as an official list. If something differs — a filter mentioned in marketing
                copy but missing from the INCI, a newer pack with a different formula, a rating
                change — we don&apos;t silently pick one. We keep the official or most current
                declared list, flag the conflict and tell you what we saw.
              </p>
              <p>
                No formula here is copied from a skincare blog. Secondary sources such as CosIng,
                INCIDecoder and the US FDA are used to explain what ingredients do — never to invent
                a list.
              </p>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {VERIFICATION_STATUSES.map((status) => (
                <article
                  key={status}
                  className="flex flex-col rounded-[1.65rem] border border-line bg-paper p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <VerificationPill status={status} />
                    <span className="text-right">
                      <span className="block font-display text-[1.9rem] font-semibold leading-none text-ink">
                        {verificationCounts[status]}
                      </span>
                      <span className="mt-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted">
                        in this edition
                      </span>
                    </span>
                  </div>
                  <p className="mt-3.5 text-[13px] leading-[1.7] text-ink-soft">
                    {VERIFICATION_META[status].description}
                  </p>
                  {status === "cross_checked_with_conflicts" && verificationCounts[status] > 0 ? (
                    <Link
                      href="/products?source=conflicts"
                      className="mt-auto inline-flex items-center gap-1.5 self-start pt-4 text-[12.5px] font-extrabold text-ink transition-colors hover:text-sun"
                    >
                      See the flagged lists
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : null}
                </article>
              ))}
            </div>

            <p className="mt-4 max-w-3xl text-[12.5px] leading-6 text-muted">
              This edition uses the two right-hand statuses: every official list had at least one
              version, rating or disclosure note attached, and six lists were cross-checked with
              conflicts. The clean “official list found” status is kept for formulas with nothing
              extra to flag.
            </p>
          </section>

          {/* How Claim Check works */}
          <section id="claim-check" aria-labelledby="claim-check-heading" className="scroll-mt-24">
            <p className="eyebrow">02 · Claim Check</p>
            <h2
              id="claim-check-heading"
              className="display-title mt-2.5 text-[2rem] leading-[1.1] text-ink sm:text-[2.4rem]"
            >
              How Claim Check works
            </h2>
            <p className="mt-4 max-w-3xl text-[15px] leading-7 text-ink-soft">
              Sunscreen marketing loves a hero ingredient and a big promise. Claim Check slows that
              down into four repeatable steps.
            </p>

            <ol className="mt-6 space-y-3">
              {[
                {
                  title: "Capture the claim in the brand's own words",
                  copy: "The pack copy, product page or listing — quoted so you can see exactly what is being promised, without paraphrase.",
                },
                {
                  title: "Read the declared formula",
                  copy: "Does the ingredient the claim leans on actually appear in the INCI, and roughly where in the order? Is there any supporting cast — or a flag worth knowing?",
                },
                {
                  title: "Look for evidence the brand itself publishes",
                  copy: "In-vivo SPF or UVA test summaries, ingredient studies, clinical results. For some claims we also look at independent label analyses and regulatory references.",
                },
                {
                  title: "Give the claim one of four statuses",
                  copy: "Where evidence is thin or absent, we say so instead of guessing. Each verdict comes with a one-line headline and the reasoning.",
                },
              ].map((step, index) => (
                <li
                  key={step.title}
                  className="flex gap-4 rounded-[1.5rem] border border-line bg-paper p-5"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-[12px] font-extrabold text-butter">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-[14px] font-extrabold leading-6 text-ink">{step.title}</h3>
                    <p className="mt-1 text-[13px] leading-[1.7] text-ink-soft">{step.copy}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-5 flex gap-4 rounded-[1.6rem] bg-ink p-5 text-paper sm:p-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper/10 text-butter">
                <FlaskConical className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[13.5px] font-extrabold text-paper">
                  What “Supported” does not mean
                </p>
                <p className="mt-1.5 max-w-2xl text-[13px] leading-6 text-paper/70">
                  It doesn&apos;t mean SkinLens tested the product or guarantees the result.
                  It means the brand publishes evidence for the claim, or the declared INCI is
                  clearly consistent with it. We don&apos;t run lab tests and we don&apos;t score
                  products out of ten.
                </p>
              </div>
            </div>
          </section>

          {/* Claim statuses */}
          <section
            id="claim-statuses"
            aria-labelledby="claim-statuses-heading"
            className="scroll-mt-24"
          >
            <p className="eyebrow">03 · Verdicts</p>
            <h2
              id="claim-statuses-heading"
              className="display-title mt-2.5 text-[2rem] leading-[1.1] text-ink sm:text-[2.4rem]"
            >
              What each verdict means
            </h2>
            <p className="mt-4 max-w-3xl text-[15px] leading-7 text-ink-soft">
              Every claim gets exactly one of four statuses. The counts below show how the{" "}
              {stats.claimCount} claims in this edition landed.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {CLAIM_STATUSES.map((status) => (
                <article
                  key={status}
                  className="flex flex-col rounded-[1.7rem] border border-line bg-paper p-5 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <ClaimStatusBadge status={status} long />
                    <span className="text-right">
                      <span className="block font-display text-[2.2rem] font-semibold leading-none text-ink">
                        {stats.claimCounts[status]}
                      </span>
                      <span className="mt-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted">
                        claims
                      </span>
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-[1.35rem] font-semibold leading-tight text-ink">
                    {CLAIM_STATUS_META[status].label}
                  </h3>
                  <p className="mt-2.5 text-[13px] leading-[1.7] text-ink-soft">
                    {CLAIM_STATUS_DETAIL[status]}
                  </p>
                </article>
              ))}
            </div>

            <p className="mt-4 text-[12.5px] leading-6 text-muted">
              A status describes the claim, not the whole product. A “caution” claim can sit on an
              otherwise solid sunscreen, and a “supported” claim doesn&apos;t cancel out a flag
              elsewhere in the formula.
            </p>
          </section>

          {/* Evidence levels */}
          <section id="evidence" aria-labelledby="evidence-heading" className="scroll-mt-24">
            <p className="eyebrow">04 · Ingredient evidence</p>
            <h2
              id="evidence-heading"
              className="display-title mt-2.5 text-[2rem] leading-[1.1] text-ink sm:text-[2.4rem]"
            >
              How strongly is an ingredient backed?
            </h2>
            <p className="mt-4 max-w-3xl text-[15px] leading-7 text-ink-soft">
              Each ingredient note carries one of four evidence levels. It&apos;s a general read on
              the ingredient&apos;s main use in skincare — not a prediction of what this particular
              product will do for you.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {EVIDENCE_LEVELS.map((level) => (
                <article
                  key={level}
                  className="rounded-[1.65rem] border border-line bg-paper p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <EvidenceMeter level={level} showLabel={false} />
                    <h3 className="font-display text-[1.4rem] font-semibold leading-none text-ink">
                      {EVIDENCE_META[level].label}
                    </h3>
                  </div>
                  <p className="mt-3 text-[13px] leading-[1.7] text-ink-soft">
                    {EVIDENCE_META[level].description}
                  </p>
                </article>
              ))}
            </div>

            <p className="mt-4 max-w-3xl text-[12.5px] leading-6 text-muted">
              A well-studied ingredient can sit near the end of a label, in a formula that was
              never tested for that specific benefit. Evidence level tells you what the ingredient
              can do — not how much of it is in the tube.
            </p>
          </section>

          {/* Filters, flags & words */}
          <section id="filters" aria-labelledby="filters-heading" className="scroll-mt-24">
            <p className="eyebrow">05 · Filters, flags &amp; words</p>
            <h2
              id="filters-heading"
              className="display-title mt-2.5 text-[2rem] leading-[1.1] text-ink sm:text-[2.4rem]"
            >
              How we talk about UV filters and flags
            </h2>
            <div className="prose-copy mt-4 max-w-3xl">
              <p>
                Mineral filters (zinc oxide, titanium dioxide) sit on the surface and scatter UV;
                chemical filters absorb UV and turn it into heat. Many modern sunscreens are
                hybrids. “New-generation” and “older-generation” are rough guides to when a filter
                came into wide use — <strong className="font-bold text-ink">not safety
                scores</strong>. Every UV filter in these {stats.productCount} products is approved
                for cosmetic use in India; what differs is how the complete formula is built, tested
                and worn.
              </p>
              <p>
                A flag is a prompt to read the note, never a verdict on the whole product. These are
                the four we attach most often:
              </p>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {FLAG_NOTES.map((flag) => (
                <article
                  key={flag.title}
                  className={cn(
                    "rounded-[1.65rem] border p-5",
                    flag.tone === "warn"
                      ? "border-[#ead9c0] bg-[#fbf4e9]"
                      : "border-line bg-paper",
                  )}
                >
                  <p
                    className={cn(
                      "flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.15em]",
                      flag.tone === "warn" ? "text-[#7a4d0c]" : "text-ink-soft",
                    )}
                  >
                    {flag.tone === "warn" ? (
                      <TriangleAlert className="h-3.5 w-3.5" />
                    ) : (
                      <Scale className="h-3.5 w-3.5" />
                    )}
                    {flag.title}
                  </p>
                  <p className="mt-2.5 text-[13px] leading-[1.7] text-ink-soft">{flag.body}</p>
                </article>
              ))}
            </div>

            <div className="mt-5 rounded-[1.6rem] border border-line bg-paper p-5 sm:p-6">
              <p className="flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.15em] text-muted">
                <ShieldAlert className="h-4 w-4" />
                Words we avoid
              </p>
              <p className="mt-2.5 text-[13.5px] leading-7 text-ink-soft">
                “Fake”, “toxic”, “chemical-free”, “miracle”. A sunscreen either has a declared
                formula and published evidence or it doesn&apos;t. Fear words don&apos;t help anyone
                choose better; specific, checkable statements do.
              </p>
            </div>
          </section>

          {/* Limits */}
          <section id="limits" aria-labelledby="limits-heading" className="scroll-mt-24">
            <p className="eyebrow">06 · Limits</p>
            <h2
              id="limits-heading"
              className="display-title mt-2.5 text-[2rem] leading-[1.1] text-ink sm:text-[2.4rem]"
            >
              What this edition doesn&apos;t do
            </h2>
            <p className="mt-4 max-w-3xl text-[15px] leading-7 text-ink-soft">
              Being clear about the limits is part of being useful. Here&apos;s what to keep in
              mind before you rely on anything here.
            </p>

            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {LIMITS.map((limit) => (
                <li
                  key={limit.title}
                  className="rounded-[1.65rem] border border-line bg-paper p-5"
                >
                  <h3 className="text-[13.5px] font-extrabold leading-6 text-ink">{limit.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-[1.7] text-ink-soft">{limit.copy}</p>
                </li>
              ))}
            </ul>
          </section>

          {/* References */}
          <section id="references" aria-labelledby="references-heading" className="scroll-mt-24">
            <p className="eyebrow">07 · References</p>
            <h2
              id="references-heading"
              className="display-title mt-2.5 text-[2rem] leading-[1.1] text-ink sm:text-[2.4rem]"
            >
              References &amp; further reading
            </h2>
            <p className="mt-4 max-w-3xl text-[15px] leading-7 text-ink-soft">
              The background sources we lean on for SPF standards, ingredient naming and sun-safety
              guidance. Every product page also lists the brand pages and listings we checked for
              that specific formula.
            </p>

            <ul className="mt-6 space-y-3">
              {references.map((reference, index) => (
                <li
                  key={reference.id}
                  className="rounded-[1.6rem] border border-line bg-paper p-5 sm:p-6"
                >
                  <div className="flex items-start gap-4">
                    <span
                      className="font-display text-[1.7rem] font-medium italic leading-none text-line-strong"
                      aria-hidden="true"
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      {reference.publisher ? (
                        <span className="pill bg-cream px-2.5 py-1 text-ink-soft">
                          {reference.publisher}
                        </span>
                      ) : null}
                      <h3 className="mt-2">
                        <a
                          href={reference.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-start gap-1.5 font-display text-[1.28rem] font-semibold leading-snug text-ink transition-colors hover:text-sun"
                        >
                          {reference.title}
                          <ArrowUpRight className="mt-1 h-4 w-4 shrink-0" />
                        </a>
                      </h3>
                      {reference.note ? (
                        <p className="mt-1.5 text-[13px] leading-6 text-ink-soft">{reference.note}</p>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-col gap-4 rounded-[1.8rem] bg-ink p-6 text-paper sm:flex-row sm:items-center sm:justify-between sm:p-7">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-butter">
                  Edition 01 · Sunscreens · {formatDate("2026-12-19")}
                </p>
                <p className="mt-2 max-w-xl text-[13px] leading-6 text-paper/75">
                  Ingredient lists and indicative MRPs were checked on 19 December 2026. Formulas
                  and prices change — always compare the pack in your hand with what you read here.
                </p>
              </div>
              <Link href="/products" className="btn-sun shrink-0">
                Browse the {stats.productCount} sunscreens
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </section>

          {/* Mobile section jump links */}
          <nav aria-label="Jump to a section" className="flex flex-wrap gap-2 lg:hidden">
            {SECTIONS.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="rounded-full border border-line bg-paper px-3.5 py-2 text-[11.5px] font-bold text-ink-soft transition-colors hover:border-ink hover:text-ink"
              >
                {section.label}
              </a>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
