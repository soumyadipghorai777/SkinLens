import type { Metadata } from "next";
import Link from "next/link";
import {
  getCatalogStats,
  getProductSummaries,
  getReferences,
} from "@/lib/repository";
import {
  EVIDENCE_LEVELS,
  EVIDENCE_META,
} from "@/lib/vocab";

export const metadata: Metadata = {
  title: "Methodology & limits — how we check sunscreen labels",
  description:
    "How SkinLens sources ingredient lists, cross-checks disagreements, grades evidence and writes Claim Check verdicts — plus what this edition does not do.",
};

export const dynamic = "force-dynamic";

export default async function MethodologyPage() {
  const stats = await getCatalogStats();
  const products = await getProductSummaries();
  const references = await getReferences();

  const officialCount = products.filter(
    (p) => p.verificationStatus === "verified_official",
  ).length;
  const officialNotesCount = products.filter(
    (p) => p.verificationStatus === "official_with_notes",
  ).length;
  const conflictCount = products.filter(
    (p) => p.verificationStatus === "cross_checked_with_conflicts",
  ).length;

  return (
    <div>
      {/* Header Band */}
      <section className="bg-dot-grid border-b-[1.5px] border-[#0A0A0A] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="font-mono text-xs uppercase tracking-widest text-[#0284C7]">
            Methodology &amp; limits · Edition 01 — Updated 19 December 2026
          </span>
          <h1 className="mt-1 text-4xl font-bold tracking-tight text-[#0A0A0A] sm:text-5xl">
            How SkinLens checks a sunscreen.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-700 sm:text-base">
            We start with what the brand itself declares, keep every disagreement visible, and read
            each promise against the formula and the evidence behind it.
          </p>
        </div>
      </section>

      {/* Main Content with Sticky Left TOC */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
        <aside className="hidden border-[1.5px] border-[#0A0A0A] bg-white p-4 lg:sticky lg:top-24 lg:col-span-3 lg:block">
          <div className="mb-3 font-mono text-[10px] uppercase tracking-widest text-neutral-500">
            On this page
          </div>
          <ul className="space-y-2 text-xs font-medium text-[#0A0A0A]">
            <li>
              <a href="#labels" className="hover:text-[#0284C7]">
                01 Where lists come from
              </a>
            </li>
            <li>
              <a href="#claim-check" className="hover:text-[#0284C7]">
                02 How Claim Check works
              </a>
            </li>
            <li>
              <a href="#claim-statuses" className="hover:text-[#0284C7]">
                03 What each verdict means
              </a>
            </li>
            <li>
              <a href="#evidence" className="hover:text-[#0284C7]">
                04 Ingredient evidence levels
              </a>
            </li>
            <li>
              <a href="#filters" className="hover:text-[#0284C7]">
                05 Filters, flags &amp; words
              </a>
            </li>
            <li>
              <a href="#limits" className="hover:text-[#0284C7]">
                06 What we don&apos;t do
              </a>
            </li>
            <li>
              <a href="#references" className="hover:text-[#0284C7]">
                07 References
              </a>
            </li>
          </ul>
        </aside>

        <div className="space-y-12 lg:col-span-9">
          <section id="labels" className="scroll-mt-24 space-y-4">
            <h2 className="text-2xl font-bold tracking-tight text-[#0A0A0A]">
              01 · Where our ingredient lists come from
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="border-[1.5px] border-[#0A0A0A] bg-white p-4">
                <div className="font-mono text-3xl font-bold text-[#0A0A0A]">{officialCount}</div>
                <div className="mt-1 text-sm font-bold text-[#0A0A0A]">Official ingredient list</div>
                <p className="mt-1 text-xs text-neutral-600">
                  Published cleanly with no extra notes.
                </p>
              </div>
              <div className="border-[1.5px] border-[#0A0A0A] bg-[#EBF5FF]/50 p-4">
                <div className="font-mono text-3xl font-bold text-[#0284C7]">
                  {officialNotesCount}
                </div>
                <div className="mt-1 text-sm font-bold text-[#0A0A0A]">
                  Official list — read the notes
                </div>
                <p className="mt-1 text-xs text-neutral-600">
                  Official source, with a version or disclosure note.
                </p>
              </div>
              <div className="border-[1.5px] border-[#0A0A0A] bg-white p-4">
                <div className="font-mono text-3xl font-bold text-[#0A0A0A]">{conflictCount}</div>
                <div className="mt-1 text-sm font-bold text-[#0A0A0A]">Sources disagree</div>
                <p className="mt-1 text-xs text-neutral-600">
                  Listings or pack versions differ. Check your pack.
                </p>
              </div>
            </div>
          </section>

          <section id="claim-check" className="scroll-mt-24 space-y-3">
            <h2 className="text-2xl font-bold tracking-tight text-[#0A0A0A]">
              02 · How Claim Check works
            </h2>
            <ol className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <li className="border border-[#0A0A0A] bg-white p-4">
                <strong>1. Capture the claim:</strong> Quoted in the brand&apos;s own words.
              </li>
              <li className="border border-[#0A0A0A] bg-white p-4">
                <strong>2. Read the declared formula:</strong> Check label order and flags.
              </li>
              <li className="border border-[#0A0A0A] bg-white p-4">
                <strong>3. Look for published evidence:</strong> ISO summaries and references.
              </li>
              <li className="border border-[#0A0A0A] bg-white p-4">
                <strong>4. Assign one of four statuses:</strong> Clear reasoning, no bare scores.
              </li>
            </ol>
          </section>

          <section id="claim-statuses" className="scroll-mt-24 space-y-3">
            <h2 className="text-2xl font-bold tracking-tight text-[#0A0A0A]">
              03 · What each verdict means
            </h2>
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="border-[1.5px] border-[#0A0A0A] bg-white p-4">
                <span className="font-mono text-base font-bold text-[#0284C7]">
                  {stats.claimCounts.supported}
                </span>{" "}
                · <strong>Backed by published evidence</strong>
              </div>
              <div className="border-[1.5px] border-[#0A0A0A] bg-white p-4">
                <span className="font-mono text-base font-bold text-[#0A0A0A]">
                  {stats.claimCounts.partly_supported}
                </span>{" "}
                · <strong>Partly supported</strong>
              </div>
              <div className="border-[1.5px] border-[#0A0A0A] bg-white p-4">
                <span className="font-mono text-base font-bold text-[#0A0A0A]">
                  {stats.claimCounts.unverified}
                </span>{" "}
                · <strong>Can&apos;t be verified from the label</strong>
              </div>
              <div className="border-[1.5px] border-[#0A0A0A] bg-[#EBF5FF] p-4">
                <span className="font-mono text-base font-bold text-[#0A0A0A]">
                  {stats.claimCounts.caution}
                </span>{" "}
                · <strong>Worth a closer look</strong>
              </div>
            </div>
          </section>

          <section id="evidence" className="scroll-mt-24 space-y-3">
            <h2 className="text-2xl font-bold tracking-tight text-[#0A0A0A]">
              04 · Ingredient evidence levels
            </h2>
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              {EVIDENCE_LEVELS.map((level) => (
                <div key={level} className="border border-[#0A0A0A] bg-white p-3.5">
                  <strong>{EVIDENCE_META[level].label}:</strong> {EVIDENCE_META[level].description}
                </div>
              ))}
            </div>
          </section>

          <section id="filters" className="scroll-mt-24 space-y-3">
            <h2 className="text-2xl font-bold tracking-tight text-[#0A0A0A]">
              05 · Filters, flags &amp; words we avoid
            </h2>
            <div className="flex flex-wrap gap-2">
              <span className="border border-[#0A0A0A] bg-[#EBF5FF] px-2.5 py-1 font-mono text-xs">
                FRAGRANCE LISTED
              </span>
              <span className="border border-[#0A0A0A] bg-[#EBF5FF] px-2.5 py-1 font-mono text-xs">
                PREGNANCY: ASK A DOCTOR
              </span>
              <span className="border border-[#0A0A0A] bg-[#EBF5FF] px-2.5 py-1 font-mono text-xs">
                ENVIRONMENT NOTE
              </span>
              <span className="border border-[#0A0A0A] bg-[#EBF5FF] px-2.5 py-1 font-mono text-xs">
                UNDISCLOSED BLEND
              </span>
            </div>
            <p className="text-xs text-neutral-600">
              <strong>Words we avoid:</strong> &ldquo;Fake&rdquo;, &ldquo;toxic&rdquo;,
              &ldquo;chemical-free&rdquo;, &ldquo;miracle&rdquo;.
            </p>
          </section>

          <section id="limits" className="scroll-mt-24 space-y-3">
            <h2 className="text-2xl font-bold tracking-tight text-[#0A0A0A]">
              06 · Limits — What we don&apos;t do
            </h2>
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div className="border border-[#0A0A0A] bg-white p-4">
                <strong>No lab testing.</strong> SPF/PA are as declared.
              </div>
              <div className="border border-[#0A0A0A] bg-white p-4">
                <strong>No medical advice.</strong> Educational only.
              </div>
              <div className="border border-[#0A0A0A] bg-white p-4">
                <strong>No authentication.</strong> Buy from official sellers.
              </div>
            </div>
          </section>

          <section id="references" className="scroll-mt-24 space-y-3">
            <h2 className="text-2xl font-bold tracking-tight text-[#0A0A0A]">07 · References</h2>
            <ul className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              {references.map((ref, idx) => (
                <li key={ref.id} className="border border-[#0A0A0A] bg-white p-3">
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="font-bold text-[#0A0A0A] hover:text-[#0284C7]"
                  >
                    {String(idx + 1).padStart(2, "0")} · {ref.title}
                  </a>
                  {ref.publisher ? <span className="text-neutral-600"> — {ref.publisher}</span> : null}
                </li>
              ))}
            </ul>
          </section>

          <div className="border-t-[1.5px] border-[#0A0A0A] pt-6">
            <Link href="/products" className="btn-3d rounded-sm px-6 py-3 text-sm font-medium">
              Browse all sunscreens ↗
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
