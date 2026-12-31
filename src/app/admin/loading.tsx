export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Memuat halaman admin" className="space-y-6 animate-pulse">
      <div className="h-9 w-48 rounded-lg bg-surface-subtle" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="h-28 rounded-[14px] border border-border bg-paper" />
        ))}
      </div>
      <div className="h-64 rounded-[14px] border border-border bg-paper" />
    </div>
  );
}
