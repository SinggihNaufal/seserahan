import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CatalogControls } from "./CatalogControls";
import { ProductGrid } from "./ProductGrid";
import { EmptyState } from "@/components/ui/EmptyState";
import type { CatalogQueryResult } from "@/lib/data/catalog";
import { getBusinessConfig } from "@/lib/supabase/env";

interface CatalogPageViewProps {
  basePath: string;
  breadcrumbLabel: string;
  eyebrow: string;
  title: string;
  intro: string;
  initialQuery: string;
  initialSort: string;
  result: CatalogQueryResult;
}

export function CatalogPageView({
  basePath,
  breadcrumbLabel,
  eyebrow,
  title,
  intro,
  initialQuery,
  initialSort,
  result,
}: CatalogPageViewProps) {
  const { name, whatsappNumber } = getBusinessConfig();
  const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Halo ${name}, saya ingin menanyakan ketersediaan untuk ${breadcrumbLabel}.`
  )}`;

  function buildPageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (initialQuery) params.set("q", initialQuery);
    if (initialSort && initialSort !== "newest") params.set("sort", initialSort);
    if (targetPage > 1) params.set("page", String(targetPage));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  return (
    <div className="page-container py-10 lg:py-16">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="hover:text-deep-sage">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span aria-current="page" className="font-medium text-charcoal">
          {breadcrumbLabel}
        </span>
      </nav>

      <header className="mt-6 max-w-2xl">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="editorial-heading mt-3 text-[clamp(2.25rem,4.4vw,3.5rem)] leading-[1.08]">
          {title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted">{intro}</p>
        <p className="mt-3 text-sm text-deep-sage">
          Pengunjung bebas menelusuri katalog. Untuk membuka detail dan memesan, Anda akan
          diarahkan masuk terlebih dahulu.
        </p>
      </header>

      <div className="mt-8">
        <CatalogControls
          basePath={basePath}
          initialQuery={initialQuery}
          initialSort={initialSort}
          totalCount={result.totalCount}
        />
      </div>

      <div className="mt-8">
        {!result.configured ? (
          <EmptyState
            title="Database katalog belum terhubung"
            description="Tambahkan kredensial Supabase pada file .env.local dan jalankan migrasi SQL di folder supabase/migrations/ untuk memuat daftar produk."
            actionLabel="Kembali ke Beranda"
            actionHref="/"
          />
        ) : result.error ? (
          <div
            role="alert"
            className="rounded-[18px] border border-danger bg-danger-bg p-6 text-sm text-danger-ink"
          >
            {result.error}
          </div>
        ) : result.products.length === 0 ? (
          <EmptyState
            title={initialQuery ? "Tidak ada hasil yang cocok" : "Belum ada produk di kategori ini"}
            description={
              initialQuery
                ? `Pencarian "${initialQuery}" tidak menemukan produk aktif. Coba kata kunci lain atau hapus filter.`
                : "Admin belum menambahkan produk aktif pada kategori ini."
            }
            actionLabel={initialQuery ? "Reset Pencarian" : "Kembali ke Beranda"}
            actionHref={initialQuery ? basePath : "/"}
          />
        ) : (
          <>
            <ProductGrid products={result.products} />

            {result.totalPages > 1 ? (
              <nav
                aria-label="Halaman katalog"
                className="mt-10 flex items-center justify-center gap-2"
              >
                {result.page > 1 ? (
                  <Link href={buildPageHref(result.page - 1)} className="button-secondary text-sm">
                    Sebelumnya
                  </Link>
                ) : null}
                <span className="px-4 text-sm text-muted">
                  Halaman {result.page} dari {result.totalPages}
                </span>
                {result.page < result.totalPages ? (
                  <Link href={buildPageHref(result.page + 1)} className="button-secondary text-sm">
                    Berikutnya
                  </Link>
                ) : null}
              </nav>
            ) : null}
          </>
        )}
      </div>

      <section className="mt-16 flex flex-col items-start justify-between gap-5 rounded-[18px] border border-border bg-paper p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="max-w-lg">
          <h2 className="editorial-heading text-2xl sm:text-3xl">Perlu paket custom?</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Jika kombinasi jumlah atau tema yang Anda cari belum tersedia di katalog, sampaikan
            kebutuhan acara Anda melalui WhatsApp.
          </p>
        </div>
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="button-primary shrink-0"
        >
          Tanya via WhatsApp
        </a>
      </section>
    </div>
  );
}
