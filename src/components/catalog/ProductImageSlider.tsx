"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface SlideItem {
  url: string;
  alt: string;
}

export function ProductImageSlider({
  slides,
  aspectClassName = "aspect-[4/5]",
  sizes = "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw",
}: {
  slides: SlideItem[];
  aspectClassName?: string;
  sizes?: string;
}) {
  const [index, setIndex] = useState(0);
  const startXRef = useRef<number | null>(null);

  const count = slides.length;
  const active = count > 0 ? Math.min(index, count - 1) : 0;

  function goPrev(e?: React.MouseEvent) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIndex((prev) => (prev - 1 + count) % count);
  }

  function goNext(e?: React.MouseEvent) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIndex((prev) => (prev + 1) % count);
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
    if (delta < 0) {
      setIndex((prev) => (prev + 1) % count);
    } else {
      setIndex((prev) => (prev - 1 + count) % count);
    }
  }

  if (count === 0) return null;

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#e5e1d7] ${aspectClassName}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className="flex h-full w-full transition-transform duration-300 ease-[var(--ease-atelier)] motion-reduce:transition-none"
        style={{ transform: `translateX(-${active * 100}%)` }}
      >
        {slides.map((slide, idx) => (
          <div key={`${slide.url}-${idx}`} className="relative h-full w-full shrink-0">
            <Image
              src={slide.url}
              alt={slide.alt}
              fill
              sizes={sizes}
              unoptimized={slide.url.startsWith("http")}
              className="object-cover saturate-[0.82] transition-transform duration-500 ease-[var(--ease-atelier)] group-hover:scale-[1.03]"
            />
          </div>
        ))}
      </div>

      {count > 1 ? (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Foto sebelumnya"
            className="absolute top-1/2 left-2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-paper/90 text-charcoal shadow-sm transition-opacity hover:bg-paper sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Foto berikutnya"
            className="absolute top-1/2 right-2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-paper/90 text-charcoal shadow-sm transition-opacity hover:bg-paper sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <div
            aria-label={`Foto ${active + 1} dari ${count}`}
            className="absolute right-0 bottom-2.5 left-0 z-10 flex items-center justify-center gap-1.5"
          >
            {slides.map((_, dotIdx) => (
              <button
                key={dotIdx}
                type="button"
                aria-label={`Tampilkan foto ${dotIdx + 1}`}
                aria-current={dotIdx === active ? "true" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIndex(dotIdx);
                }}
                className={`h-2 rounded-full transition-all ${
                  dotIdx === active
                    ? "w-4 bg-paper shadow-sm"
                    : "w-2 bg-paper/60 hover:bg-paper/90"
                }`}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
