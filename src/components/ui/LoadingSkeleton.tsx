export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Memuat katalog produk...</span>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-[18px] border border-border bg-paper"
          >
            <div className="aspect-[4/5] w-full animate-pulse bg-surface-subtle" />
            <div className="space-y-3 p-5">
              <div className="h-3 w-20 animate-pulse rounded bg-surface-subtle" />
              <div className="h-5 w-3/4 animate-pulse rounded bg-surface-subtle" />
              <div className="h-4 w-full animate-pulse rounded bg-surface-subtle" />
              <div className="h-10 w-full animate-pulse rounded-full bg-surface-subtle" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="space-y-3 rounded-[18px] border border-border bg-paper p-5"
    >
      <span className="sr-only">Memuat data tabel...</span>
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="h-12 w-full animate-pulse rounded-lg bg-surface-subtle"
        />
      ))}
    </div>
  );
}
