import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminCatalogFilters } from "@/lib/data/filters";
import { buildProductsSummaryMetrics } from "@/lib/domain/analytics";
import { createClient } from "@/lib/supabase/server";
import {
  getCatalogFiltersForCategory,
  getMatchingCatalogFilters,
  matchesCatalogFilter,
  parseProductDescription,
  resolveCatalogFilter,
  type CatalogFilterOption,
} from "@/lib/domain/catalogFilters";
import {
  formatRupiah,
  getInvitationPreviewHref,
  isUnoptimizedImageUrl,
} from "@/lib/domain/orders";
import { InvitationPreviewCard } from "@/components/catalog/InvitationPreviewCard";
import { AdminFilterControls } from "@/components/admin/AdminFilterControls";
import { CatalogFilterManager } from "@/components/admin/CatalogFilterManager";
import { ProductDeleteButton } from "@/components/admin/ProductDeleteButton";
import { ProductFeaturedToggle } from "@/components/admin/ProductFeaturedToggle";
import { ProductStatusToggle } from "@/components/admin/ProductStatusToggle";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ProductWithRelations } from "@/types/database";

export const metadata: Metadata = {
  title: "Kelola Produk",
};

export const dynamic = "force-dynamic";

function AdminProductCard({
  product,
  catalogFilters,
  priority = false,
}: {
  product: Pick<
    ProductWithRelations,
    | "id"
    | "name"
    | "slug"
    | "short_description"
    | "description"
    | "base_price"
    | "cover_image"
    | "product_type"
    | "preview_url"
    | "is_active"
    | "is_featured"
    | "variants"
    | "images"
  >;
  catalogFilters: readonly CatalogFilterOption[];
  priority?: boolean;
}) {
  const isInvitation = product.product_type === "undangan_digital";
  const variantCount = Array.isArray(product.variants) ? product.variants.length : 0;
  const imageCount =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images.length
      : product.cover_image
        ? 1
        : 0;
  const previewLink = getInvitationPreviewHref(product);

  const useInvitationMockup =
    isInvitation &&
    (!product.cover_image || product.cover_image === "/images/cat-undangan.jpg");
  const matchedFilters = getMatchingCatalogFilters(product, catalogFilters);

  return (
    <article className="flex flex-col overflow-hidden rounded-[10px] border border-border bg-paper">
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface-subtle">
        {useInvitationMockup ? (
          <InvitationPreviewCard slug={product.slug} title={product.name} />
        ) : (
          <Image
            src={product.cover_image || "/images/prod-seserahan-acrylic.jpg"}
            alt={product.name}
            fill
            quality={75}
            priority={priority}
            fetchPriority={priority ? "high" : undefined}
            sizes="(max-width: 639px) 100vw, (max-width: 1279px) 50vw, 33vw"
            unoptimized={isUnoptimizedImageUrl(
              product.cover_image || "/images/prod-seserahan-acrylic.jpg"
            )}
            className="object-cover"
          />
        )}
        <div className="absolute top-3 right-3 left-3 flex flex-wrap items-center justify-between gap-1.5">
          <span className="status-badge bg-paper/95 text-charcoal">
            {isInvitation ? "Undangan Digital" : "Hias dan Sewa Seserahan"}
          </span>
          <span
            className={`status-badge ${
              product.is_active
                ? "bg-success-bg text-success-ink"
                : "bg-surface-subtle text-muted"
            }`}
          >
            {product.is_active ? "Aktif" : "Nonaktif"}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {matchedFilters.map((opt) => (
            <span
              key={opt.key}
              className="rounded-full border border-border bg-ivory px-2 py-0.5 text-[10px] font-medium text-deep-sage"
            >
              {opt.label}
            </span>
          ))}
          <span className="text-[11px] font-medium text-muted">
            {variantCount} varian · {imageCount} foto
          </span>
        </div>
        <h3 className="editorial-heading mt-1.5 line-clamp-2 text-2xl">{product.name}</h3>
        <p className="mt-1 line-clamp-2 text-xs text-muted">{product.short_description}</p>
        <p className="mt-3 text-base font-semibold text-charcoal">
          {formatRupiah(Number(product.base_price))}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
          <Link
            href={`/admin/produk/${product.id}/edit`}
            className="inline-flex min-h-[44px] items-center rounded-full border border-deep-sage bg-deep-sage px-3.5 text-xs font-medium text-paper hover:bg-deep-sage-hover sm:min-h-[36px]"
          >
            Edit
          </Link>
          <Link
            href={`/produk/${product.slug}`}
            target="_blank"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-button-secondary-border bg-button-secondary px-3 text-xs font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover sm:min-h-[36px]"
          >
            <span>Lihat</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
          {previewLink ? (
            previewLink.isExternal ? (
              <a
                href={previewLink.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-button-secondary-border bg-button-secondary px-3 text-xs font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover sm:min-h-[36px]"
              >
                <span>Tautan</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : (
              <Link
                href={previewLink.href}
                target="_blank"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-button-secondary-border bg-button-secondary px-3 text-xs font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover sm:min-h-[36px]"
              >
                <span>Tautan</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            )
          ) : null}
          <ProductFeaturedToggle
            productId={product.id}
            isFeatured={Boolean(product.is_featured)}
          />
          <ProductStatusToggle
            productId={product.id}
            productName={product.name}
            isActive={product.is_active}
          />
          <ProductDeleteButton productId={product.id} productName={product.name} />
        </div>
      </div>
    </article>
  );
}

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    tipe?: string;
    filter?: string;
    status?: string;
    q?: string;
    saved?: string;
  }>;
}) {
  await requireAdmin("/admin/produk");
  const params = await searchParams;
  const activeFilter =
    params.tipe === "seserahan" || params.tipe === "undangan_digital" ? params.tipe : "semua";
  const statusFilter =
    params.status === "aktif" || params.status === "nonaktif" ? params.status : "";
  const q = params.q?.trim().toLowerCase() || "";
  const filterScope =
    activeFilter === "undangan_digital"
      ? "undangan_digital"
      : activeFilter === "seserahan"
        ? "seserahan"
        : "semua";
  const supabase = await createClient();
  const [{ data: products, error: productsError }, catalogFilters] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, name, slug, short_description, description, base_price, cover_image, product_type, preview_url, is_active, is_featured, created_at, variants:product_variants(id), images:product_images(id)"
      )
      .order("created_at", { ascending: false }),
    getAdminCatalogFilters(),
  ]);

  const filterOptions = getCatalogFiltersForCategory(filterScope, catalogFilters);
  const dedupedFilterOptions =
    filterScope === "semua"
      ? Array.from(new Map(filterOptions.map((opt) => [opt.key, opt])).values())
      : filterOptions;
  const subFilter = resolveCatalogFilter(filterScope, params.filter, catalogFilters);

  const rawAll = (products ?? []) as ProductWithRelations[];
  const all = rawAll.filter((p) => {
    if (statusFilter === "aktif" && !p.is_active) return false;
    if (statusFilter === "nonaktif" && p.is_active) return false;
    if (subFilter && !matchesCatalogFilter(p, subFilter.key, catalogFilters)) return false;
    if (q) {
      const cleanDesc = parseProductDescription(p.description).cleanDescription;
      return (
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.short_description || "").toLowerCase().includes(q) ||
        cleanDesc.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const seserahanList = all.filter((p) => p.product_type === "seserahan");
  const undanganList = all.filter((p) => p.product_type === "undangan_digital");
  const visibleProducts =
    activeFilter === "seserahan"
      ? seserahanList
      : activeFilter === "undangan_digital"
        ? undanganList
        : all;
  const summary = buildProductsSummaryMetrics(visibleProducts);

  function buildTabHref(tipe: string) {
    const p = new URLSearchParams();
    if (tipe !== "semua") p.set("tipe", tipe);
    if (subFilter) {
      const nextScope =
        tipe === "undangan_digital"
          ? "undangan_digital"
          : tipe === "seserahan"
            ? "seserahan"
            : "semua";
      if (resolveCatalogFilter(nextScope, subFilter.key, catalogFilters)) {
        p.set("filter", subFilter.key);
      }
    }
    if (statusFilter) p.set("status", statusFilter);
    if (params.q?.trim()) p.set("q", params.q.trim());
    const qs = p.toString();
    return qs ? `/admin/produk?${qs}` : "/admin/produk";
  }

  const tabs = [
    { key: "semua", label: `Semua (${all.length})`, href: buildTabHref("semua") },
    {
      key: "seserahan",
      label: `Hias dan Sewa Seserahan (${seserahanList.length})`,
      href: buildTabHref("seserahan"),
    },
    {
      key: "undangan_digital",
      label: `Undangan Digital (${undanganList.length})`,
      href: buildTabHref("undangan_digital"),
    },
  ];

  const savedBanner =
    params.saved === "created"
      ? "Produk baru berhasil ditambahkan dan langsung tampil di katalog user."
      : params.saved === "updated"
        ? "Perubahan produk berhasil disimpan dan disinkronkan ke katalog user."
        : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="editorial-heading text-3xl sm:text-4xl">Produk</h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <CatalogFilterManager
            filters={catalogFilters}
            defaultCategory={
              activeFilter === "undangan_digital" ? "undangan_digital" : "seserahan"
            }
          />
          <Link
            href={
              activeFilter === "semua"
                ? "/admin/produk/baru"
                : `/admin/produk/baru?tipe=${activeFilter}`
            }
            className="button-primary shrink-0 text-sm"
          >
            + Tambah Produk
          </Link>
        </div>
      </header>

      <section
        aria-label="Ringkasan produk"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Total Produk</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
            {summary.totalProducts}
          </p>
          <p className="mt-1 text-xs tabular-nums text-muted">
            {summary.activeCount} aktif · {summary.inactiveCount} nonaktif
          </p>
        </div>

        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Favorit Beranda</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
            {summary.featuredCount}
          </p>
          <p className="mt-1 text-xs tabular-nums text-muted">
            {summary.digitalCount} undangan · {summary.seserahanCount} hias &amp; sewa
          </p>
        </div>

        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Varian &amp; Foto</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
            {summary.totalVariants} varian
          </p>
          <p className="mt-1 text-xs tabular-nums text-muted">
            {summary.totalImages} foto katalog
          </p>
        </div>

        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Rentang Harga</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
            {summary.minPrice !== null ? formatRupiah(summary.minPrice) : "-"}
          </p>
          <p className="mt-1 text-xs tabular-nums text-muted">
            {summary.minPrice !== null &&
            summary.maxPrice !== null &&
            summary.maxPrice > summary.minPrice
              ? `Tertinggi ${formatRupiah(summary.maxPrice)}`
              : summary.minPrice !== null
                ? "Harga seragam"
                : "Belum ada produk"}
          </p>
        </div>
      </section>

      {savedBanner ? (
        <div
          role="status"
          className="rounded-[10px] border border-success bg-success-bg px-4 py-3 text-sm text-success-ink"
        >
          {savedBanner}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border">
        <nav aria-label="Pemisah kategori produk" className="flex flex-wrap items-center gap-x-6 gap-y-1">
          {tabs.map((tab) => {
            const active = activeFilter === tab.key;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center border-b-2 text-[11px] font-medium tracking-[0.14em] whitespace-nowrap uppercase transition-colors ${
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
      </div>

      <div className="space-y-2.5">
        <AdminFilterControls
          action="/admin/produk"
          hiddenFields={
            activeFilter !== "semua" ? [{ name: "tipe", value: activeFilter }] : []
          }
          searchLabel="Cari nama atau slug produk"
          searchPlaceholder="Cari produk..."
          searchValue={params.q || ""}
          popoverLabel="Filter produk"
          activeCount={(subFilter ? 1 : 0) + (statusFilter ? 1 : 0)}
          resetHref={
            activeFilter !== "semua" ? `/admin/produk?tipe=${activeFilter}` : "/admin/produk"
          }
          fields={[
            {
              name: "filter",
              label: "Filter bahan / tema",
              type: "select",
              defaultValue: subFilter?.key || "",
              options: [
                { value: "", label: "Semua bahan / tema" },
                ...dedupedFilterOptions.map((opt) => ({ value: opt.key, label: opt.label })),
              ],
            },
            {
              name: "status",
              label: "Status tampil",
              type: "select",
              defaultValue: statusFilter,
              options: [
                { value: "", label: "Semua status" },
                { value: "aktif", label: "Aktif" },
                { value: "nonaktif", label: "Nonaktif" },
              ],
            },
          ]}
        />

        {subFilter || statusFilter ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-ivory px-4 py-2 text-xs">
            <p className="text-charcoal">
              Filter aktif:
              {subFilter ? (
                <strong className="ml-1 text-deep-sage">{subFilter.label}</strong>
              ) : null}
              {statusFilter ? (
                <strong className="ml-1 text-deep-sage">
                  {subFilter ? "· " : ""}
                  {statusFilter === "aktif" ? "Aktif" : "Nonaktif"}
                </strong>
              ) : null}
            </p>
            <Link
              href={
                activeFilter !== "semua" ? `/admin/produk?tipe=${activeFilter}` : "/admin/produk"
              }
              className="font-medium text-muted underline underline-offset-4 hover:text-charcoal"
            >
              Hapus filter
            </Link>
          </div>
        ) : null}
      </div>

      {productsError ? (
        <div
          role="alert"
          className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
        >
          Gagal memuat daftar produk dari database. Silakan muat ulang halaman.
        </div>
      ) : null}

      {all.length === 0 ? (
        <EmptyState
          title={rawAll.length === 0 ? "Belum ada produk" : "Tidak ada produk yang cocok"}
          description={
            rawAll.length === 0
              ? "Tambahkan paket hias dan sewa seserahan atau tema undangan digital pertama Anda."
              : "Ubah kata kunci pencarian atau filter status untuk melihat produk lain."
          }
          actionLabel={rawAll.length === 0 ? "Tambah Produk" : "Reset Filter"}
          actionHref={rawAll.length === 0 ? "/admin/produk/baru" : "/admin/produk"}
        />
      ) : (
        <div className="space-y-12">
          {activeFilter !== "undangan_digital" ? (
            <section className="space-y-4">
              {activeFilter === "semua" ? (
                <h2 className="editorial-heading border-b border-champagne pb-2.5 text-2xl">
                  Hias dan Sewa Seserahan
                </h2>
              ) : (
                <h2 className="sr-only">Hias dan Sewa Seserahan</h2>
              )}
              {seserahanList.length === 0 ? (
                <p className="rounded-[10px] border border-border bg-paper p-5 text-sm text-muted">
                  Belum ada produk pada filter Hias dan Sewa Seserahan ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {seserahanList.map((product, idx) => (
                    <AdminProductCard
                      key={product.id}
                      product={product}
                      catalogFilters={catalogFilters}
                      priority={idx === 0}
                    />
                  ))}
                </div>
              )}
            </section>
          ) : null}

          {activeFilter !== "seserahan" ? (
            <section className="space-y-4">
              {activeFilter === "semua" ? (
                <h2 className="editorial-heading border-b border-champagne pb-2.5 text-2xl">
                  Undangan Digital
                </h2>
              ) : (
                <h2 className="sr-only">Undangan Digital</h2>
              )}
              {undanganList.length === 0 ? (
                <p className="rounded-[10px] border border-border bg-paper p-5 text-sm text-muted">
                  Belum ada tema pada filter Undangan Digital ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {undanganList.map((product, idx) => (
                    <AdminProductCard
                      key={product.id}
                      product={product}
                      catalogFilters={catalogFilters}
                      priority={
                        idx === 0 &&
                        (activeFilter === "undangan_digital" || seserahanList.length === 0)
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
