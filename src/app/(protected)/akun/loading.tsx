export default function AccountLoading() {
  return (
    <div aria-busy="true" aria-label="Memuat akun" className="space-y-5 animate-pulse">
      <div className="space-y-2">
        <div className="h-3 w-28 rounded bg-surface-subtle" />
        <div className="h-9 w-48 rounded-lg bg-surface-subtle" />
      </div>
      <div className="h-24 rounded-[14px] border border-border bg-paper" />
      <div className="space-y-4">
        {[1, 2].map((item) => (
          <div key={item} className="h-44 rounded-[14px] border border-border bg-paper" />
        ))}
      </div>
    </div>
  );
}
