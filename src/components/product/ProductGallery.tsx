"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MAX_PRODUCT_IMAGES } from "@/lib/domain/orders";
import type { ProductImage, ProductType } from "@/types/database";
import { InvitationPreviewCard } from "@/components/catalog/InvitationPreviewCard";

interface ProductGalleryProps {
  productName: string;
  productSlug: string;
  productType: ProductType;
  coverImage: string;
  images: ProductImage[];
}

export function ProductGallery({
  productName,
  productSlug,
  productType,
  coverImage,
  images,
}: ProductGalleryProps) {
  const baseSlides = (
    images.length > 0
      ? images
      : coverImage
        ? [{ id: "cover", product_id: "", image_url: coverImage, alt_text: productName, sort_order: 0 }]
        : []
  ).slice(0, MAX_PRODUCT_IMAGES);

  const [activeIndex, setActiveIndex] = useState(0);
  const startXRef = useRef<number | null>(null);

  const useInvitationMockup =
    productType === "undangan_digital" &&
    (baseSlides.length === 0 ||
      (baseSlides.length === 1 && baseSlides[0].image_url === "/images/cat-undangan.jpg"));

  if (useInvitationMockup) {
    return (
      <div className="overflow-hidden rounded-[10px] border border-border bg-surface-subtle">
        <div className="aspect-[4/5] w-full max-h-[560px]">
          <InvitationPreviewCard slug={productSlug} title={productName} />
        </div>
        <p className="border-t border-border bg-paper px-4 py-3 text-xs text-muted">
          Nama, tanggal, dan lokasi acara disesuaikan setelah pesanan dikonfirmasi.
        </p>
      </div>
    );
  }

  const slides =
    baseSlides.length > 0
      ? baseSlides
      : [
          {
            id: "fallback",
            product_id: "",
            image_url: "/images/prod-seserahan-acrylic.jpg",
            alt_text: productName,
            sort_order: 0,
          },
        ];

  const count = slides.length;
  const active = Math.min(activeIndex, count - 1);

  function prev() {
    setActiveIndex((i) => (i - 1 + count) % count);
  }

  function next() {
    setActiveIndex((i) => (i + 1) % count);
  }

  function handleTouchStart(e: React.TouchEvent) {
    startXRef.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (startXRef.current == null || count <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? startXRef.current;
    const delta = endX - startXRef.current;
    startXRef.current = null;
    if (Math.abs(delta) < 35) return;
    if (delta < 0) next();
    else prev();
  }

  return (
    <div className="space-y-3">
      <div
        tabIndex={count > 1 ? 0 : undefined}
        onKeyDown={(e) => {
          if (count <= 1) return;
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            prev();
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            next();
          }
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        aria-label={`Galeri foto ${productName}`}
        className="relative aspect-[4/5] w-full overflow-hidden rounded-[10px] border border-border bg-surface-subtle focus-visible:outline-2 focus-visible:outline-deep-sage"
      >
        <div
          className="flex h-full w-full transition-transform duration-300 ease-[var(--ease-atelier)] motion-reduce:transition-none"
          style={{ transform: `translateX(-${active * 100}%)` }}
        >
          {slides.map((slide, index) => (
            <div key={slide.id} className="relative h-full w-full shrink-0">
              <Image
                src={slide.image_url}
                alt={slide.alt_text || `${productName} - Foto ${index + 1}`}
                fill
                priority={index === 0}
                unoptimized={slide.image_url.startsWith("http")}
                sizes="(max-width: 1023px) 100vw, 55vw"
                className="object-cover"
              />
            </div>
          ))}
        </div>

        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Foto sebelumnya"
              className="absolute top-1/2 left-3 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-paper/90 text-charcoal shadow-sm transition-colors hover:bg-paper"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Foto berikutnya"
              className="absolute top-1/2 right-3 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-paper/90 text-charcoal shadow-sm transition-colors hover:bg-paper"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="absolute right-3 bottom-3 rounded-full bg-paper/90 px-3 py-1 text-xs font-medium text-charcoal shadow-sm">
              {active + 1} / {count}
            </span>
          </>
        ) : null}
      </div>

      {count > 1 ? (
        <div className="flex flex-wrap gap-2.5">
          {slides.map((slide, index) => {
            const isActive = index === active;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Tampilkan foto ${index + 1}`}
                aria-pressed={isActive}
                className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-[8px] border-2 transition-colors ${
                  isActive ? "border-deep-sage" : "border-border hover:border-sage"
                }`}
              >
                <Image
                  src={slide.image_url}
                  alt=""
                  fill
                  unoptimized={slide.image_url.startsWith("http")}
                  sizes="64px"
                  className="object-cover"
                />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
