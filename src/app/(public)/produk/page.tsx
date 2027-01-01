import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CatalogControls } from "@/components/catalog/CatalogControls";
import {
  FilterPopoverMenu,
  type FilterLinkGroup,
} from "@/components/catalog/FilterPopoverMenu";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { EmptyState } from "@/components/ui/EmptyState";
import { getActiveCatalogSuggestions, getUnifiedCatalogProducts } from "@/lib/data/catalog";
import { getPublicCatalogFilters } from "@/lib/data/filters";
import {
  getCatalogFiltersForCategory,
  productTypeToCategoryParam,
  resolveCatalogFilter,
} from "@/lib/domain/catalogFilters";
import { getBusinessConfig } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Produk | Hias dan Sewa Seserahan & Undangan Digital",
  description:
    "Katalog terpadu hias dan sewa seserahan pernikahan dan layanan undangan digital website dalam satu halaman.",
};

export const dynamic = "force-dynamic";

const CATEGORY_TABS: { key: "semua" | "seserahan" | "undangan-digital"; label: string }[] = [
  { key: "semua", label: "Semua" },
  { key: "seserahan", label: "Hias dan Sewa Seserahan" },
  { key: "undangan-digital", label: "Undangan Digital" },
];

export default async function UnifiedProdukCatalogPage({
  searchParams,
}: {
  searchParams: Promise<{
    kategori?: string;
    filter?: string;
    q?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const rawFilter = params.kategori || "semua";
  const initialCategory: "semua" | "seserahan" | "undangan-digital" =
    rawFilter === "seserahan" || rawFilter === "undangan-digital" ? rawFilter : "semua";
  const catalogFilters = await getPublicCatalogFilters();
  const activeSubFilter = resolveCatalogFilter(initialCategory, params.filter, catalogFilters);
  const filter: "semua" | "seserahan" | "undangan-digital" =
    initialCategory === "semua" && activeSubFilter
      ? productTypeToCategoryParam(activeSubFilter.category)
      : initialCategory;
  const subFilterOptions = getCatalogFiltersForCategory(filter, catalogFilters);

  const q = params.q?.trim() || "";
  const sort =
    params.sort === "price_asc" || params.sort === "price_desc" ? params.sort : "newest";
  const page = Number(params.page || "1");

  const [result, suggestions] = await Promise.all([
    getUnifiedCatalogProducts({
      categoryFilter: filter,
      subFilter: activeSubFilter?.key,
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

  function buildCatalogHref(opts: {
    kategori?: "semua" | "seserahan" | "undangan-digital";
    filterKey?: string | null;
    sortValue?: string;
    targetPage?: number;
  }) {
    const nextCat = opts.kategori ?? filter;
    const nextFilter = opts.filterKey === undefined ? activeSubFilter?.key : opts.filterKey;
    const nextSort = opts.sortValue ?? sort;
    const nextPage = opts.targetPage ?? 1;

    const p = new URLSearchParams();
    if (nextCat !== "semua") p.set("kategori", nextCat);
    if (nextFilter && resolveCatalogFilter(nextCat, nextFilter, catalogFilters)) {
      p.set("filter", nextFilter);
    }
    if (q) p.set("q", q);
    if (nextSort !== "newest") p.set("sort", nextSort);
    if (nextPage > 1) p.set("page", String(nextPage));
    const qs = p.toString();
    return qs ? `/produk?${qs}` : "/produk";
  }

  const activePopoverCount =
    (activeSubFilter ? 1 : 0) + (sort !== "newest" ? 1 : 0);

  const filterGroups: FilterLinkGroup[] =
    filter === "semua"
      ? [
          {
            heading: "Hias dan Sewa Seserahan",
            options: getCatalogFiltersForCategory("seserahan", catalogFilters).map((opt) => ({
              key: opt.key,
              label: opt.label,
              href: buildCatalogHref({ kategori: "seserahan", filterKey: opt.key }),
              active: activeSubFilter?.key === opt.key,
            })),
          },
          {
            heading: "Undangan Digital",
            options: getCatalogFiltersForCategory("undangan-digital", catalogFilters).map((opt) => ({
              key: opt.key,
              label: opt.label,
              href: buildCatalogHref({ kategori: "undangan-digital", filterKey: opt.key }),
              active: activeSubFilter?.key === opt.key,
            })),
          },
        ]
      : [
          {
            heading:
              filter === "undangan-digital"
                ? "Tema Undangan Digital"
                : "Bahan & Jenis Seserahan",
            options: subFilterOptions.map((opt) => ({
              key: opt.key,
              label: opt.label,
              href: buildCatalogHref({ filterKey: opt.key }),
              active: activeSubFilter?.key === opt.key,
            })),
          },
        ];

  const sortLabels: Record<string, string> = {
    newest: "Terbaru",
    price_asc: "Termurah",
    price_desc: "Termahal",
  };

  return (
    <div className="page-container py-10 lg:py-16">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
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
            <span aria-current={activeSubFilter ? undefined : "page"} className={activeSubFilter ? "hover:text-deep-sage" : "font-medium text-charcoal"}>
              {activeSubFilter ? (
                <Link href={buildCatalogHref({ kategori: filter, filterKey: null })}>
                  {categoryMeta.breadcrumb}
                </Link>
              ) : (
                categoryMeta.breadcrumb
              )}
            </span>
            {activeSubFilter ? (
              <>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span aria-current="page" className="font-medium text-charcoal">
                  {activeSubFilter.label}
                </span>
              </>
            ) : null}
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

      <div className="mt-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border">
          <nav aria-label="Filter kategori produk" className="flex flex-wrap items-center gap-x-6 gap-y-1">
            {CATEGORY_TABS.map((tab) => {
              const active = filter === tab.key;
              return (
                <Link
                  key={tab.key}
                  href={buildCatalogHref({ kategori: tab.key, filterKey: null })}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-[44px] items-center border-b-2 text-[11px] font-medium tracking-[0.15em] whitespace-nowrap uppercase transition-colors ${
                    active
                      ? "border-deep-sage text-deep-sage"
                      : "border-transparent text-muted hover:text-charcoal"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          <p className="py-2 text-xs text-muted">{result.totalCount} produk</p>
        </div>

        <div className="flex items-center gap-2.5 rounded-[14px] border border-border bg-paper p-3">
          <CatalogControls
            basePath="/produk"
            categoryParam={filter === "semua" ? undefined : filter}
            filterParam={activeSubFilter?.key}
            initialQuery={q}
            initialSort={sort}
            suggestions={suggestions}
          />
          <FilterPopoverMenu
            label="Filter produk"
            title="Filter & Urutkan"
            activeCount={activePopoverCount}
            allOption={{
              label: filter === "semua" ? "Semua Produk" : "Semua",
              href: buildCatalogHref({ filterKey: null }),
              active: !activeSubFilter,
            }}
            groups={filterGroups}
            sortOptions={[
              {
                key: "newest",
                label: "Terbaru",
                href: buildCatalogHref({ sortValue: "newest" }),
                active: sort === "newest",
              },
              {
                key: "price_asc",
                label: "Termurah",
                href: buildCatalogHref({ sortValue: "price_asc" }),
                active: sort === "price_asc",
              },
              {
                key: "price_desc",
                label: "Termahal",
                href: buildCatalogHref({ sortValue: "price_desc" }),
                active: sort === "price_desc",
              },
            ]}
            resetHref={buildCatalogHref({ filterKey: null, sortValue: "newest" })}
          />
        </div>

        {activeSubFilter || sort !== "newest" ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-ivory px-4 py-2.5 text-xs">
            <p className="text-charcoal">
              Menampilkan <strong>{result.totalCount} produk</strong>
              {activeSubFilter ? (
                <>
                  {" "}
                  untuk filter:{" "}
                  <strong className="text-deep-sage">{activeSubFilter.label}</strong>
                </>
              ) : null}
              {sort !== "newest" ? (
                <>
                  {" "}
                  · urutkan: <strong className="text-deep-sage">{sortLabels[sort]}</strong>
                </>
              ) : null}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {activeSubFilter ? (
                <Link
                  href={`/galeri?kategori=${filter}&filter=${encodeURIComponent(activeSubFilter.key)}`}
                  className="font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
                >
                  Lihat bahan &amp; alat di galeri
                </Link>
              ) : null}
              <Link
                href={buildCatalogHref({ filterKey: null, sortValue: "newest" })}
                className="font-medium text-muted underline underline-offset-4 hover:text-charcoal"
              >
                Hapus filter
              </Link>
            </div>
          </div>
        ) : null}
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
            title={q || activeSubFilter ? "Tidak ada hasil yang cocok" : "Belum ada produk pada filter ini"}
            description={
              activeSubFilter
                ? `Belum ada produk aktif yang cocok dengan filter "${activeSubFilter.label}".`
                : q
                  ? `Pencarian "${q}" tidak menemukan produk aktif. Coba kata kunci lain atau hapus filter.`
                  : "Admin belum menambahkan produk aktif pada kategori ini."
            }
            actionLabel="Reset Filter Produk"
            actionHref="/produk"
          />
        ) : (
          <>
            <h2 className="sr-only">Daftar Produk</h2>
            <ProductGrid products={result.products} catalogFilters={catalogFilters} />
            {result.totalPages > 1 ? (
              <nav
                aria-label="Halaman katalog"
                className="mt-10 flex items-center justify-center gap-2"
              >
                {result.page > 1 ? (
                  <Link
                    href={buildCatalogHref({ targetPage: result.page - 1 })}
                    className="button-secondary text-sm"
                  >
                    Sebelumnya
                  </Link>
                ) : null}
                <span className="px-4 text-sm text-muted">
                  Halaman {result.page} dari {result.totalPages}
                </span>
                {result.page < result.totalPages ? (
                  <Link
                    href={buildCatalogHref({ targetPage: result.page + 1 })}
                    className="button-secondary text-sm"
                  >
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
