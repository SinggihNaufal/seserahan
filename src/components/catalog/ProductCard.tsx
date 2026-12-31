import Link from "next/link";
import {
  formatRupiah,
  getInvitationPreviewHref,
  MAX_PRODUCT_IMAGES,
  normalizeProductImages,
} from "@/lib/domain/orders";
import type { ProductWithRelations } from "@/types/database";
import { InvitationPreviewCard } from "./InvitationPreviewCard";
import { ProductImageSlider } from "./ProductImageSlider";

export function ProductCard({ product }: { product: ProductWithRelations }) {
  const href = `/produk/${product.slug}`;
  const isInvitation = product.product_type === "undangan_digital";
  const categoryTag = isInvitation ? "Undangan Digital" : "Hias dan Sewa Seserahan";
  const microLabel = isInvitation ? "Hosting maks. 1 tahun" : "Khusus sewa";
  const previewLink = getInvitationPreviewHref(product);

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
      <Link
        href={href}
        aria-label={`Lihat detail ${product.name}`}
        className="relative block aspect-[4/5] w-full overflow-hidden bg-[#e5e1d7]"
      >
        {useInvitationMockup ? (
          <div className="h-full w-full transition-transform duration-500 ease-[var(--ease-atelier)] group-hover:scale-[1.04]">
            <InvitationPreviewCard slug={product.slug} title={product.name} />
          </div>
        ) : (
          <ProductImageSlider slides={slides} />
        )}
        <span className="absolute top-2 left-2 z-10 bg-paper/95 px-1.5 py-1 text-[8px] font-medium tracking-[0.08em] text-charcoal uppercase sm:top-3 sm:left-3 sm:px-2.5 sm:py-1.5 sm:text-[10px] sm:tracking-[0.1em]">
          {categoryTag}
        </span>
        {product.is_featured ? (
          <span className="absolute top-2 right-2 z-10 bg-deep-sage px-1.5 py-1 text-[8px] font-medium tracking-[0.08em] text-paper uppercase sm:top-3 sm:right-3 sm:px-2.5 sm:py-1.5 sm:text-[10px] sm:tracking-[0.1em]">
            Favorit
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col pt-3 sm:pt-3.5">
        <p className="text-[9px] font-semibold tracking-[0.14em] text-clay uppercase sm:text-[10px] sm:tracking-[0.16em]">
          {microLabel}
        </p>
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
            {previewLink ? (
              previewLink.isExternal ? (
                <a
                  href={previewLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="editorial-underline min-h-[36px] text-deep-sage sm:min-h-[40px]"
                >
                  Tautan Undangan ↗
                </a>
              ) : (
                <Link
                  href={previewLink.href}
                  className="editorial-underline min-h-[36px] text-deep-sage sm:min-h-[40px]"
                >
                  Tautan Undangan ↗
                </Link>
              )
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
