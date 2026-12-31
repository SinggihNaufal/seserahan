import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CatalogControls } from "@/components/catalog/CatalogControls";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { EmptyState } from "@/components/ui/EmptyState";
import { getActiveCatalogSuggestions, getUnifiedCatalogProducts } from "@/lib/data/catalog";
import { getBusinessConfig } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Produk | Hias dan Sewa Seserahan & Undangan Digital",
  description:
    "Katalog terpadu hias dan sewa seserahan pernikahan dan layanan undangan digital website dalam satu halaman.",
};

export const dynamic = "force-dynamic";

export default async function UnifiedProdukCatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string; q?: string; sort?: string; page?: string }>;
}) {
  const params = await searchParams;
  const rawFilter = params.kategori || "semua";
  const filter: "semua" | "seserahan" | "undangan-digital" =
    rawFilter === "seserahan" || rawFilter === "undangan-digital" ? rawFilter : "semua";
  const q = params.q?.trim() || "";
  const sort = params.sort || "newest";
  const page = Number(params.page || "1");

  const [result, suggestions] = await Promise.all([
    getUnifiedCatalogProducts({
      categoryFilter: filter,
      q,
      sort,
      page,
      pageSize: 9,
    }),
    getActiveCatalogSuggestions(filter),
  ]);

  const { name, whatsappNumber } = getBusinessConfig();
  const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Halo ${name}, saya ingin menanyakan paket hias dan sewa seserahan atau undangan digital.`
  )}`;

  const categoryMeta =
    filter === "seserahan"
      ? {
          breadcrumb: "Hias dan Sewa Seserahan",
          eyebrow: "Koleksi Seserahan",
          title: "Hias dan Sewa Seserahan",
          description: "Seluruh box dan nampan seserahan hanya tersedia untuk sewa.",
        }
      : filter === "undangan-digital"
        ? {
            breadcrumb: "Undangan Digital",
            eyebrow: "Koleksi Undangan Digital",
            title: "Undangan Digital",
            description: "Masa aktif hosting website maksimal 1 tahun sejak publikasi.",
          }
        : {
            breadcrumb: null,
            eyebrow: "Katalog Terpadu",
            title: "Hias dan Sewa Seserahan & Undangan Digital",
            description: "Seserahan khusus sewa. Undangan digital aktif maksimal 1 tahun.",
          };

  function buildPageHref(targetPage: number) {
    const p = new URLSearchParams();
    if (filter !== "semua") p.set("kategori", filter);
    if (q) p.set("q", q);
    if (sort !== "newest") p.set("sort", sort);
    if (targetPage > 1) p.set("page", String(targetPage));
    const qs = p.toString();
    return qs ? `/produk?${qs}` : "/produk";
  }

  return (
    <div className="page-container py-10 lg:py-16">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="hover:text-deep-sage">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        {categoryMeta.breadcrumb ? (
          <>
            <Link href="/produk" className="hover:text-deep-sage">
              Produk
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span aria-current="page" className="font-medium text-charcoal">
              {categoryMeta.breadcrumb}
            </span>
          </>
        ) : (
          <span aria-current="page" className="font-medium text-charcoal">
            Produk
          </span>
        )}
      </nav>

      <header className="mt-6 max-w-2xl">
        <p className="eyebrow">{categoryMeta.eyebrow}</p>
        <h1 className="editorial-heading mt-3 text-[clamp(2.25rem,4.4vw,3.5rem)] leading-[1.08]">
          {categoryMeta.title}
        </h1>
        <p className="mt-3 text-sm text-muted">{categoryMeta.description}</p>
      </header>

      <div className="mt-7">
        <CatalogControls
          basePath="/produk"
          categoryParam={filter === "semua" ? undefined : filter}
          initialQuery={q}
          initialSort={sort}
          totalCount={result.totalCount}
          suggestions={suggestions}
        />
      </div>

      <div className="mt-8">
        {!result.configured ? (
          <EmptyState
            title="Database katalog belum terhubung"
            description="Lengkapi konfigurasi Supabase di file .env.local lalu jalankan migrasi SQL."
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
            title={q ? "Tidak ada hasil yang cocok" : "Belum ada produk pada filter ini"}
            description={
              q
                ? `Pencarian "${q}" tidak menemukan produk aktif. Coba kata kunci lain atau hapus filter.`
                : "Admin belum menambahkan produk aktif pada kategori ini."
            }
            actionLabel="Reset Filter Produk"
            actionHref="/produk"
          />
        ) : (
          <>
            <h2 className="sr-only">Daftar Produk</h2>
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
          <h2 className="editorial-heading text-2xl sm:text-3xl">Perlu rekomendasi paket?</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Tanyakan jadwal ketersediaan box sewa atau detail revisi undangan digital sebelum
            checkout.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/ketentuan" className="button-secondary">
            Baca Ketentuan
          </Link>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="button-primary"
          >
            Tanya via WhatsApp
          </a>
        </div>
      </section>
    </div>
  );
}
