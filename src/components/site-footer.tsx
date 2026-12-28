import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t-[1.5px] border-[#0A0A0A] bg-white">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div>
          <div className="text-xl font-bold tracking-tight text-[#0A0A0A]">skinlens</div>
          <p className="mt-2 text-xs leading-relaxed text-neutral-600">
            Sunscreen ingredient lists and marketing claims, translated into plain English.
            Independent, evidence-first and built for Indian skincare shelves.
          </p>
          <div className="mt-3 inline-block border border-[#0A0A0A] bg-[#EBF5FF] px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-[#0A0A0A]">
            EDITION 01 · SUNSCREENS · DEC 2026
          </div>
        </div>

        <div>
          <div className="mb-3 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">
            EXPLORE
          </div>
          <ul className="space-y-2 text-xs text-neutral-700">
            <li>
              <Link href="/products" className="hover:text-[#0284C7]">
                All sunscreens
              </Link>
            </li>
            <li>
              <Link href="/ingredients" className="hover:text-[#0284C7]">
                Ingredient dictionary
              </Link>
            </li>
            <li>
              <Link href="/compare" className="hover:text-[#0284C7]">
                Compare side by side
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <div className="mb-3 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">
            TRUST
          </div>
          <ul className="space-y-2 text-xs text-neutral-700">
            <li>
              <Link href="/methodology" className="hover:text-[#0284C7]">
                How we check formulas
              </Link>
            </li>
            <li>
              <Link href="/methodology#evidence" className="hover:text-[#0284C7]">
                Evidence levels
              </Link>
            </li>
            <li>
              <Link href="/methodology#references" className="hover:text-[#0284C7]">
                References
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <div className="mb-3 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0A0A0A]">
            A NOTE BEFORE YOU BUY
          </div>
          <p className="text-[11px] leading-relaxed text-neutral-600">
            SkinLens explains labels and claims. It is not medical advice, a lab test, or a
            guarantee that a product will suit your skin. Always patch test and check the pack in
            your hand.
          </p>
          <p className="mt-3 text-[11px] text-neutral-500">
            © {new Date().getFullYear()} SkinLens. Made for careful shoppers.
          </p>
        </div>
      </div>
    </footer>
  );
}
