import Link from "next/link";
import {
  buildFilteredCatalogHref,
  CATALOG_FILTERS,
  getMatchingCatalogFilters,
  type CatalogFilterOption,
} from "@/lib/domain/catalogFilters";
import {
  formatRupiah,
  MAX_PRODUCT_IMAGES,
  normalizeProductImages,
} from "@/lib/domain/orders";
import type { ProductWithRelations } from "@/types/database";
import { InvitationPreviewCard } from "./InvitationPreviewCard";
import { ProductImageSlider } from "./ProductImageSlider";

export function ProductCard({
  product,
  catalogFilters = CATALOG_FILTERS,
}: {
  product: ProductWithRelations;
  catalogFilters?: readonly CatalogFilterOption[];
}) {
  const href = `/produk/${product.slug}`;
  const isInvitation = product.product_type === "undangan_digital";
  const categoryTag = isInvitation ? "Undangan Digital" : "Hias dan Sewa Seserahan";
  const microLabel = isInvitation ? "Hosting maks. 1 tahun" : "Khusus sewa";
  const matchedFilters = getMatchingCatalogFilters(product, catalogFilters).slice(0, 2);

  const imageUrls = normalizeProductImages(
    Array.isArray(product.images) && product.images.length > 0
      ? product.images.map((img) => img.image_url)
      : product.cover_image
        ? [product.cover_image]
        : [],
    MAX_PRODUCT_IMAGES
  );

  const slides =
    imageUrls.length > 0
      ? imageUrls.map((url, idx) => ({
          url,
          alt: `${product.name} - Foto ${idx + 1}`,
        }))
      : [{ url: "/images/prod-seserahan-acrylic.jpg", alt: product.name }];

  const useInvitationMockup =
    isInvitation &&
    (imageUrls.length === 0 ||
      (imageUrls.length === 1 && imageUrls[0] === "/images/cat-undangan.jpg"));

  return (
    <article className="product-card group flex h-full flex-col">
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#e5e1d7]">
        {useInvitationMockup ? (
          <div
            aria-hidden="true"
            className="h-full w-full transition-transform duration-500 ease-[var(--ease-atelier)] group-hover:scale-[1.04]"
          >
            <InvitationPreviewCard slug={product.slug} title={product.name} />
          </div>
        ) : (
          <ProductImageSlider
            slides={slides}
            sizes="(max-width: 639px) 50vw, (max-width: 1023px) 50vw, 33vw"
          />
        )}
        <Link
          href={href}
          aria-label={product.name}
          className="absolute inset-0 z-[5] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-deep-sage"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 top-2 z-10 flex flex-wrap items-start justify-between gap-1 sm:inset-x-3 sm:top-3"
        >
          <span className="bg-paper/95 px-1.5 py-1 text-[8px] font-medium tracking-[0.08em] text-charcoal uppercase sm:px-2.5 sm:py-1.5 sm:text-[10px] sm:tracking-[0.1em]">
            {categoryTag}
          </span>
          {product.is_featured ? (
            <span className="shrink-0 bg-deep-sage px-1.5 py-1 text-[8px] font-medium tracking-[0.08em] text-paper uppercase sm:px-2.5 sm:py-1.5 sm:text-[10px] sm:tracking-[0.1em]">
              Favorit
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-3 sm:pt-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {matchedFilters.map((opt) => (
            <Link
              key={opt.key}
              href={buildFilteredCatalogHref(product.product_type, opt.key, catalogFilters)}
              className="inline-flex min-h-[28px] items-center rounded-full border border-border bg-ivory px-2.5 py-1 text-[10px] font-medium text-deep-sage transition-colors hover:border-deep-sage"
            >
              {opt.label}
            </Link>
          ))}
          <p className="text-[9px] font-semibold tracking-[0.14em] text-clay uppercase sm:text-[10px] sm:tracking-[0.16em]">
            {microLabel}
          </p>
        </div>
        <h3 className="mt-1 line-clamp-2 font-serif text-[17px] leading-snug font-medium text-charcoal sm:text-[25px]">
          <Link href={href} className="transition-colors hover:text-deep-sage">
            {product.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted sm:text-[12px]">
          {product.short_description}
        </p>

        <div className="mt-auto pt-2.5 sm:pt-3">
          <p className="text-[12px] font-bold text-deep-sage sm:text-[13px]">
            Mulai {formatRupiah(product.base_price)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:mt-2.5 sm:gap-x-5 sm:gap-y-2">
            <Link
              href={href}
              className="editorial-underline min-h-[36px] text-charcoal hover:text-deep-sage sm:min-h-[40px]"
            >
              Lihat Detail ↗
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
