import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { WeddingRingsMark } from "@/components/ui/BotanicalAccent";
import { EmptyState } from "@/components/ui/EmptyState";
import { getPublicGalleryItems } from "@/lib/data/gallery";
import {
  filterGalleryItems,
  type GalleryCategory,
  type StudioGalleryItem,
} from "@/lib/data/studioContent";
import { isUnoptimizedImageUrl } from "@/lib/domain/orders";
import { getBusinessConfig } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Galeri Studio",
  description:
    "Lookbook detail material box seserahan akrilik, nampan kayu, serta pratinjau suasana undangan digital Serah.in.",
};

const FILTER_TABS: { key: GalleryCategory; label: string; href: string }[] = [
  { key: "semua", label: "Semua", href: "/galeri" },
  { key: "seserahan", label: "Hias dan Sewa Seserahan", href: "/galeri?kategori=seserahan" },
  { key: "undangan-digital", label: "Undangan Digital", href: "/galeri?kategori=undangan-digital" },
];

type EditorialSpread =
  | {
      kind: "quad";
      feature: StudioGalleryItem;
      wide: StudioGalleryItem;
      pair: [StudioGalleryItem, StudioGalleryItem];
    }
  | {
      kind: "triple";
      feature: StudioGalleryItem;
      stacked: [StudioGalleryItem, StudioGalleryItem];
    }
  | {
      kind: "duo";
      feature: StudioGalleryItem;
      wide: StudioGalleryItem;
    }
  | {
      kind: "solo";
      item: StudioGalleryItem;
    };

function buildEditorialSpreads(items: StudioGalleryItem[]): EditorialSpread[] {
  const pool = [...items];
  const spreads: EditorialSpread[] = [];

  while (pool.length > 0) {
    if (pool.length >= 4) {
      const feature = pool.shift()!;
      const digitalIdx = pool.findIndex((it) => it.category === "undangan_digital");
      const wide = pool.splice(digitalIdx >= 0 ? digitalIdx : 0, 1)[0];
      const pair: [StudioGalleryItem, StudioGalleryItem] = [pool.shift()!, pool.shift()!];
      spreads.push({ kind: "quad", feature, wide, pair });
    } else if (pool.length === 3) {
      const feature = pool.shift()!;
      const stacked: [StudioGalleryItem, StudioGalleryItem] = [pool.shift()!, pool.shift()!];
      spreads.push({ kind: "triple", feature, stacked });
    } else if (pool.length === 2) {
      const feature = pool.shift()!;
      const wide = pool.shift()!;
      spreads.push({ kind: "duo", feature, wide });
    } else {
      spreads.push({ kind: "solo", item: pool.shift()! });
    }
  }

  return spreads;
}

function GalleryFigure({
  item,
  variant,
  isLcp = false,
}: {
  item: StudioGalleryItem;
  variant: "feature" | "wide" | "pair";
  isLcp?: boolean;
}) {
  const aspectClass =
    variant === "feature"
      ? "aspect-[4/5]"
      : variant === "wide"
        ? "aspect-[16/10]"
        : "aspect-[4/3]";

  const sizes =
    variant === "feature"
      ? "(max-width: 1023px) 100vw, 500px"
      : variant === "wide"
        ? "(max-width: 1023px) 100vw, 480px"
        : "(max-width: 639px) 50vw, 360px";

  const titleClass =
    variant === "feature"
      ? "mt-1 font-serif text-2xl leading-snug font-medium text-charcoal sm:text-[28px]"
      : variant === "wide"
        ? "mt-1 font-serif text-[22px] leading-snug font-medium text-charcoal"
        : "mt-1 font-serif text-lg leading-snug font-medium text-charcoal sm:text-xl";

  return (
    <figure className="group flex flex-col">
      <div className={`relative w-full overflow-hidden bg-[#e5e1d7] ${aspectClass}`}>
        <Image
          src={item.image}
          alt={item.alt}
          fill
          quality={75}
          priority={isLcp}
          fetchPriority={isLcp ? "high" : undefined}
          sizes={sizes}
          unoptimized={isUnoptimizedImageUrl(item.image)}
          className="object-cover saturate-[0.82] transition-transform duration-500 ease-[var(--ease-atelier)] group-hover:scale-[1.03]"
        />
        <span className="absolute top-2.5 left-2.5 bg-paper/95 px-2 py-1 text-[9px] font-medium tracking-[0.08em] text-charcoal uppercase sm:top-3 sm:left-3 sm:px-2.5 sm:py-1.5 sm:text-[10px] sm:tracking-[0.1em]">
          {item.category === "undangan_digital" ? "Undangan Digital" : "Hias dan Sewa Seserahan"}
        </span>
      </div>

      <figcaption className="mt-3 flex flex-1 flex-col">
        <p className="text-[9px] font-semibold tracking-[0.14em] text-clay uppercase sm:text-[10px] sm:tracking-[0.16em]">
          {item.palette}
        </p>
        <h2 className={titleClass}>{item.title}</h2>
        {item.materialNote ? (
          <p
            className={`mt-1 text-xs leading-relaxed text-muted ${
              variant === "pair" ? "line-clamp-2" : "max-w-md sm:text-sm"
            }`}
          >
            {item.materialNote}
          </p>
        ) : null}
        <Link
          href={item.ctaHref}
          className="editorial-underline mt-auto pt-2.5 self-start text-deep-sage sm:pt-3"
        >
          {item.ctaLabel} ↗
        </Link>
      </figcaption>
    </figure>
  );
}

export default async function GaleriPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string }>;
}) {
  const params = await searchParams;
  const activeFilter: GalleryCategory =
    params.kategori === "seserahan" || params.kategori === "undangan-digital"
      ? params.kategori
      : "semua";

  const { items: allGalleryItems } = await getPublicGalleryItems();
  const items = filterGalleryItems(activeFilter, allGalleryItems);
  const spreads = buildEditorialSpreads(items);
  const { name, whatsappNumber } = getBusinessConfig();
  const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Halo ${name}, saya melihat galeri studio dan ingin berkonsultasi mengenai paket acara saya.`
  )}`;

  return (
    <div className="page-container py-10 lg:py-16">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="hover:text-deep-sage">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span aria-current="page" className="font-medium text-charcoal">
          Galeri
        </span>
      </nav>

      <header className="mt-6 max-w-2xl">
        <div className="flex items-center gap-2.5">
          <WeddingRingsMark className="h-4 w-6 text-clay/80" />
          <p className="eyebrow">Lookbook Studio</p>
        </div>
        <h1 className="mt-3 font-serif text-[clamp(2.35rem,4.6vw,3.6rem)] leading-[1.02] font-medium text-charcoal">
          Detail Material &amp; Suasana
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-[15px]">
          Kumpulan potret referensi hias dan sewa seserahan dan nuansa tema undangan digital untuk
          membantu Anda menentukan palet warna hari acara.
        </p>
      </header>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-border">
        <nav aria-label="Filter galeri" className="flex flex-wrap items-center gap-x-6 gap-y-1">
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.key;
            return (
              <Link
                key={tab.key}
                href={tab.href}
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
        <p className="py-2 text-xs text-muted">{items.length} foto</p>
      </div>

      {spreads.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title="Belum ada foto pada kategori ini"
            description="Tambahkan atau aktifkan foto melalui menu Galeri di panel admin."
            actionLabel="Lihat Semua Foto"
            actionHref="/galeri"
          />
        </div>
      ) : (
        <section className="mt-10 space-y-10 lg:space-y-14">
          {spreads.map((spread, spreadIdx) => {
            const mirrored = spreadIdx % 2 === 1;
            const isFirstSpread = spreadIdx === 0;

            if (spread.kind === "quad") {
              return (
                <div
                  key={spread.feature.id}
                  className={`grid grid-cols-1 gap-6 ${
                    mirrored ? "lg:grid-cols-[0.92fr_1.08fr]" : "lg:grid-cols-[1.08fr_0.92fr]"
                  }`}
                >
                  <div className={mirrored ? "lg:order-2" : ""}>
                    <GalleryFigure
                      item={spread.feature}
                      variant="feature"
                      isLcp={isFirstSpread}
                    />
                  </div>
                  <div className={`flex flex-col gap-6 ${mirrored ? "lg:order-1" : ""}`}>
                    <GalleryFigure item={spread.wide} variant="wide" />
                    <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
                      <GalleryFigure item={spread.pair[0]} variant="pair" />
                      <GalleryFigure item={spread.pair[1]} variant="pair" />
                    </div>
                  </div>
                </div>
              );
            }

            if (spread.kind === "triple") {
              return (
                <div
                  key={spread.feature.id}
                  className={`grid grid-cols-1 gap-6 ${
                    mirrored ? "lg:grid-cols-[0.92fr_1.08fr]" : "lg:grid-cols-[1.08fr_0.92fr]"
                  }`}
                >
                  <div className={mirrored ? "lg:order-2" : ""}>
                    <GalleryFigure
                      item={spread.feature}
                      variant="feature"
                      isLcp={isFirstSpread}
                    />
                  </div>
                  <div className={`flex flex-col gap-6 ${mirrored ? "lg:order-1" : ""}`}>
                    <GalleryFigure item={spread.stacked[0]} variant="wide" />
                    <GalleryFigure item={spread.stacked[1]} variant="wide" />
                  </div>
                </div>
              );
            }

            if (spread.kind === "duo") {
              return (
                <div
                  key={spread.feature.id}
                  className={`grid grid-cols-1 items-start gap-6 ${
                    mirrored ? "lg:grid-cols-[0.92fr_1.08fr]" : "lg:grid-cols-[1.08fr_0.92fr]"
                  }`}
                >
                  <div className={mirrored ? "lg:order-2" : ""}>
                    <GalleryFigure
                      item={spread.feature}
                      variant="feature"
                      isLcp={isFirstSpread}
                    />
                  </div>
                  <div className={mirrored ? "lg:order-1" : ""}>
                    <GalleryFigure item={spread.wide} variant="wide" />
                  </div>
                </div>
              );
            }

            return (
              <figure
                key={spread.item.id}
                className="group grid grid-cols-1 items-center gap-6 lg:grid-cols-[1.08fr_0.92fr]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#e5e1d7]">
                  <Image
                    src={spread.item.image}
                    alt={spread.item.alt}
                    fill
                    quality={75}
                    priority={isFirstSpread}
                    fetchPriority={isFirstSpread ? "high" : undefined}
                    sizes="(max-width: 1023px) 100vw, 600px"
                    unoptimized={isUnoptimizedImageUrl(spread.item.image)}
                    className="object-cover saturate-[0.82] transition-transform duration-500 ease-[var(--ease-atelier)] group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-2.5 left-2.5 bg-paper/95 px-2 py-1 text-[9px] font-medium tracking-[0.08em] text-charcoal uppercase sm:top-3 sm:left-3 sm:px-2.5 sm:py-1.5 sm:text-[10px] sm:tracking-[0.1em]">
                    {spread.item.category === "undangan_digital"
                      ? "Undangan Digital"
                      : "Hias dan Sewa Seserahan"}
                  </span>
                </div>
                <figcaption className="flex flex-col">
                  <p className="text-[10px] font-semibold tracking-[0.16em] text-clay uppercase">
                    {spread.item.palette}
                  </p>
                  <h2 className="mt-1.5 font-serif text-3xl leading-snug font-medium text-charcoal">
                    {spread.item.title}
                  </h2>
                  {spread.item.materialNote ? (
                    <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
                      {spread.item.materialNote}
                    </p>
                  ) : null}
                  <Link
                    href={spread.item.ctaHref}
                    className="editorial-underline mt-4 self-start text-deep-sage"
                  >
                    {spread.item.ctaLabel} ↗
                  </Link>
                </figcaption>
              </figure>
            );
          })}
        </section>
      )}

      <section className="mt-16 flex flex-col items-start justify-between gap-6 rounded-[10px] border border-border bg-paper p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="max-w-lg">
          <p className="eyebrow">Konsultasi Palet</p>
          <h2 className="mt-1.5 font-serif text-3xl font-medium text-charcoal">
            Ingin menyelaraskan warna pita dan tema undangan?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Sampaikan tanggal acara dan nuansa warna pilihan Anda sebelum melakukan pemesanan.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/produk" className="button-primary">
            Lihat Produk
          </Link>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="button-secondary"
          >
            WhatsApp Studio
          </a>
        </div>
      </section>
    </div>
  );
}
