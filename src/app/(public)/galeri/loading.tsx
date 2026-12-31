export default function GaleriLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat galeri"
      className="page-container py-10 lg:py-16 animate-pulse"
    >
      <div className="h-4 w-32 rounded bg-surface-subtle" />
      <div className="mt-6 max-w-xl space-y-3">
        <div className="h-3 w-28 rounded bg-surface-subtle" />
        <div className="h-12 w-3/4 rounded-lg bg-surface-subtle" />
        <div className="h-4 w-full rounded bg-surface-subtle" />
      </div>
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[1.08fr_0.92fr]">
        <div className="aspect-[4/5] w-full bg-surface-subtle" />
        <div className="flex flex-col gap-6">
          <div className="aspect-[16/10] w-full bg-surface-subtle" />
          <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
            <div className="aspect-[4/3] w-full bg-surface-subtle" />
            <div className="aspect-[4/3] w-full bg-surface-subtle" />
          </div>
        </div>
      </div>
    </div>
  );
}
