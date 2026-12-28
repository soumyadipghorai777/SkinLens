import {
  SimpleUVFilterIcon,
  UVFilterVisualizer,
} from "@/components/uv-filter-visualizer";

export default function UVVisualizerPage() {
  const sampleFilters: Array<{
    commonName: string;
    type: "chemical" | "mineral" | "new-gen";
  }> = [
    { commonName: "Uvinul T 150", type: "new-gen" },
    { commonName: "Avobenzone", type: "chemical" },
    { commonName: "Octocrylene", type: "chemical" },
    { commonName: "Titanium Dioxide", type: "mineral" },
  ];

  const filterCounts = {
    filterCount: sampleFilters.length,
    mineralCount: 1,
    chemicalCount: 2,
    newGenCount: 1,
  };

  return (
    <div>
      <section className="bg-dot-grid border-b-[1.5px] border-[#0A0A0A] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="font-mono text-xs uppercase tracking-widest text-[#0284C7]">
            UV Filter Diagram · Example Formula
          </span>
          <h1 className="mt-1 text-4xl font-bold tracking-tight text-[#0A0A0A] sm:text-5xl">
            UV Filter Visualization
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-600 sm:text-base">
            A clean breakdown of chemical, mineral, and new-generation UV filters in a typical
            sunscreen formula.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
        <div className="card-3d overflow-hidden">
          <UVFilterVisualizer filters={sampleFilters} width={600} height={400} />
        </div>

        <div className="flex items-center justify-center border-[1.5px] border-[#0A0A0A] bg-white p-6">
          <SimpleUVFilterIcon {...filterCounts} />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="border-[1.5px] border-[#0A0A0A] bg-white p-5">
            <h2 className="text-sm font-bold text-[#0A0A0A]">Chemical filters</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
              Absorb UV radiation and convert it to heat (e.g., Avobenzone, Octocrylene).
            </p>
          </div>
          <div className="border-[1.5px] border-[#0A0A0A] bg-[#EBF5FF]/50 p-5">
            <h2 className="text-sm font-bold text-[#0A0A0A]">Mineral filters</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
              Reflect and scatter UV radiation physically (e.g., Titanium Dioxide, Zinc Oxide).
            </p>
          </div>
          <div className="border-[1.5px] border-[#0A0A0A] bg-white p-5">
            <h2 className="text-sm font-bold text-[#0A0A0A]">New-generation filters</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
              Offer higher photostability and broader protection (e.g., Uvinul T 150, Tinosorb).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
