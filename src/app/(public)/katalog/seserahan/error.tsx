"use client";

export default function CatalogError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="page-container py-14">
      <div
        role="alert"
        className="mx-auto max-w-lg rounded-[18px] border border-danger bg-danger-bg p-6 text-center"
      >
        <h2 className="editorial-heading text-2xl text-danger-ink">
          Katalog gagal dimuat
        </h2>
        <p className="mt-2 text-sm text-danger-ink">
          Terjadi kendala saat mengambil daftar produk. Silakan coba muat ulang.
        </p>
        <button type="button" onClick={reset} className="button-primary mt-5">
          Coba Lagi
        </button>
      </div>
    </div>
  );
}
