import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  formatRupiah,
  getInvitationPreviewHref,
  isUnoptimizedImageUrl,
} from "@/lib/domain/orders";
import { InvitationPreviewCard } from "@/components/catalog/InvitationPreviewCard";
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
  priority = false,
}: {
  product: Pick<
    ProductWithRelations,
    | "id"
    | "name"
    | "slug"
    | "short_description"
    | "base_price"
    | "cover_image"
    | "product_type"
    | "preview_url"
    | "is_active"
    | "is_featured"
    | "variants"
    | "images"
  >;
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
        <p className="text-xs font-medium text-deep-sage">
          {variantCount} varian · {imageCount} foto
        </p>
        <h3 className="editorial-heading mt-1 line-clamp-2 text-2xl">{product.name}</h3>
        <p className="mt-1 line-clamp-2 text-xs text-muted">{product.short_description}</p>
        <p className="mt-3 text-base font-semibold text-charcoal">
          {formatRupiah(Number(product.base_price))}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
          <Link
            href={`/admin/produk/${product.id}/edit`}
            className="inline-flex min-h-[36px] items-center rounded-full border border-deep-sage bg-deep-sage px-3.5 text-xs font-medium text-paper hover:bg-deep-sage-hover"
          >
            Edit
          </Link>
          <Link
            href={`/produk/${product.slug}`}
            target="_blank"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-border-strong bg-paper px-3 text-xs font-medium text-charcoal hover:bg-surface-subtle"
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
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-border bg-ivory px-3 text-xs font-medium text-deep-sage hover:underline"
              >
                <span>Tautan</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : (
              <Link
                href={previewLink.href}
                target="_blank"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-border bg-ivory px-3 text-xs font-medium text-deep-sage hover:underline"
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
  searchParams: Promise<{ tipe?: string; status?: string; q?: string; saved?: string }>;
}) {
  await requireAdmin("/admin/produk");
  const params = await searchParams;
  const activeFilter =
    params.tipe === "seserahan" || params.tipe === "undangan_digital" ? params.tipe : "semua";
  const statusFilter =
    params.status === "aktif" || params.status === "nonaktif" ? params.status : "";
  const q = params.q?.trim().toLowerCase() || "";

  const supabase = await createClient();
  const { data: products } = await supabase
    .from("products")
    .select(
      "id, name, slug, short_description, base_price, cover_image, product_type, preview_url, is_active, is_featured, created_at, variants:product_variants(id), images:product_images(id)"
    )
    .order("created_at", { ascending: false });

  const rawAll = (products ?? []) as ProductWithRelations[];
  const all = rawAll.filter((p) => {
    if (statusFilter === "aktif" && !p.is_active) return false;
    if (statusFilter === "nonaktif" && p.is_active) return false;
    if (q) {
      return (
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.short_description || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const seserahanList = all.filter((p) => p.product_type === "seserahan");
  const undanganList = all.filter((p) => p.product_type === "undangan_digital");

  function buildTabHref(tipe: string) {
    const p = new URLSearchParams();
    if (tipe !== "semua") p.set("tipe", tipe);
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
      </header>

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

      <form
        method="get"
        action="/admin/produk"
        className="grid grid-cols-1 gap-3 rounded-[10px] border border-border bg-paper p-4 sm:grid-cols-[1.5fr_0.8fr_auto] sm:items-end"
      >
        {activeFilter !== "semua" ? (
          <input type="hidden" name="tipe" value={activeFilter} />
        ) : null}
        <div>
          <label htmlFor="admin-prod-q" className="mb-1 block text-xs font-medium text-charcoal">
            Cari nama atau slug produk
          </label>
          <input
            id="admin-prod-q"
            name="q"
            type="text"
            defaultValue={params.q || ""}
            placeholder="Ketik nama paket atau tema..."
            className="form-field"
          />
        </div>
        <div>
          <label htmlFor="admin-prod-status" className="mb-1 block text-xs font-medium text-charcoal">
            Status tampil
          </label>
          <select
            id="admin-prod-status"
            name="status"
            defaultValue={statusFilter}
            className="form-field"
          >
            <option value="">Semua status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
        </div>
        <button type="submit" className="button-primary">
          Filter
        </button>
      </form>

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
              ) : null}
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
              ) : null}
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
