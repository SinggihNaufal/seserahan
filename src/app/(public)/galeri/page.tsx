import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  FilterPopoverMenu,
  type FilterLinkGroup,
} from "@/components/catalog/FilterPopoverMenu";
import { WeddingRingsMark } from "@/components/ui/BotanicalAccent";
import { EmptyState } from "@/components/ui/EmptyState";
import { getPublicCatalogFilters } from "@/lib/data/filters";
import { getPublicGalleryItems } from "@/lib/data/gallery";
import {
  filterGalleryItems,
  type GalleryCategory,
  type StudioGalleryItem,
} from "@/lib/data/studioContent";
import {
  buildFilteredCatalogHref,
  getCatalogFilterByKey,
  getCatalogFiltersForCategory,
  resolveCatalogFilter,
  type CatalogFilterOption,
} from "@/lib/domain/catalogFilters";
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

function GallerySpecsList({
  item,
  compact = false,
}: {
  item: StudioGalleryItem;
  compact?: boolean;
}) {
  const isDigital = item.category === "undangan_digital";
  if (!item.materials && !item.tools && !item.extraNote) return null;

  return (
    <dl
      className={`mt-2.5 space-y-1.5 border-t border-border/70 pt-2.5 leading-relaxed ${
        compact ? "text-[11px]" : "text-xs sm:text-[13px]"
      }`}
    >
      {item.materials ? (
        <div className={compact ? "line-clamp-2" : ""}>
          <dt className="inline font-semibold text-charcoal">Bahan: </dt>
          <dd className="inline text-muted">{item.materials}</dd>
        </div>
      ) : null}
      {item.tools ? (
        <div className={compact ? "line-clamp-2" : ""}>
          <dt className="inline font-semibold text-charcoal">
            {isDigital ? "Fitur & Kelengkapan: " : "Alat & Kelengkapan: "}
          </dt>
          <dd className="inline text-muted">{item.tools}</dd>
        </div>
      ) : null}
      {item.extraNote ? (
        <div className={compact ? "line-clamp-2" : ""}>
          <dt className="inline font-semibold text-charcoal">Lainnya: </dt>
          <dd className="inline text-muted">{item.extraNote}</dd>
        </div>
      ) : null}
    </dl>
  );
}

function GalleryFigure({
  item,
  variant,
  catalogFilters,
  isLcp = false,
}: {
  item: StudioGalleryItem;
  variant: "feature" | "wide" | "pair";
  catalogFilters: readonly CatalogFilterOption[];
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

  const filterOpt = getCatalogFilterByKey(item.filterKey, catalogFilters);
  const categoryLabel =
    item.category === "undangan_digital"
      ? "Undangan Digital"
      : "Hias dan Sewa Seserahan";

  return (
    <figure className="group flex flex-col">
      <Link
        href={item.ctaHref}
        className={`relative block w-full overflow-hidden bg-[#e5e1d7] ${aspectClass}`}
      >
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
          {categoryLabel}
        </span>
      </Link>

      <figcaption className="mt-3 flex flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          {filterOpt ? (
            <Link
              href={item.ctaHref}
              className="inline-flex min-h-[28px] items-center rounded-full border border-border bg-ivory px-2.5 py-1 text-[10px] font-medium text-deep-sage transition-colors hover:border-deep-sage"
            >
              {filterOpt.label}
            </Link>
          ) : null}
          <p className="text-[9px] font-semibold tracking-[0.14em] text-clay uppercase sm:text-[10px] sm:tracking-[0.16em]">
            {item.palette}
          </p>
        </div>
        <h2 className={titleClass}>{item.title}</h2>
        <GallerySpecsList item={item} compact={variant === "pair"} />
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
  searchParams: Promise<{ kategori?: string; filter?: string }>;
}) {
  const params = await searchParams;
  const activeFilter: GalleryCategory =
    params.kategori === "seserahan" || params.kategori === "undangan-digital"
      ? params.kategori
      : "semua";

  const [{ items: allGalleryItems }, catalogFilters] = await Promise.all([
    getPublicGalleryItems(),
    getPublicCatalogFilters(),
  ]);
  const activeSubFilter = resolveCatalogFilter(activeFilter, params.filter, catalogFilters);
  const subFilterOptions = getCatalogFiltersForCategory(activeFilter, catalogFilters);
  const items = filterGalleryItems(activeFilter, allGalleryItems, activeSubFilter?.key);
  const spreads = buildEditorialSpreads(items);
  const { name, whatsappNumber } = getBusinessConfig();
  const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Halo ${name}, saya melihat galeri studio dan ingin berkonsultasi mengenai paket acara saya.`
  )}`;

  function buildGalleryFilterHref(nextFilterKey?: string, nextCategory?: GalleryCategory) {
    const cat = nextCategory ?? activeFilter;
    const p = new URLSearchParams();
    if (cat !== "semua") p.set("kategori", cat);
    if (nextFilterKey) p.set("filter", nextFilterKey);
    const qs = p.toString();
    return qs ? `/galeri?${qs}` : "/galeri";
  }

  const galleryFilterGroups: FilterLinkGroup[] =
    activeFilter === "semua"
      ? [
          {
            heading: "Hias dan Sewa Seserahan",
            options: getCatalogFiltersForCategory("seserahan", catalogFilters).map((opt) => ({
              key: opt.key,
              label: opt.label,
              href: buildGalleryFilterHref(opt.key, "seserahan"),
              active: activeSubFilter?.key === opt.key,
            })),
          },
          {
            heading: "Undangan Digital",
            options: getCatalogFiltersForCategory("undangan-digital", catalogFilters).map((opt) => ({
              key: opt.key,
              label: opt.label,
              href: buildGalleryFilterHref(opt.key, "undangan-digital"),
              active: activeSubFilter?.key === opt.key,
            })),
          },
        ]
      : [
          {
            heading:
              activeFilter === "undangan-digital"
                ? "Tema Undangan Digital"
                : "Bahan & Jenis Seserahan",
            options: subFilterOptions.map((opt) => ({
              key: opt.key,
              label: opt.label,
              href: buildGalleryFilterHref(opt.key),
              active: activeSubFilter?.key === opt.key,
            })),
          },
        ];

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

      <div className="mt-8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-1">
          <nav aria-label="Filter kategori galeri" className="flex flex-wrap items-center gap-x-6 gap-y-1">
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
          <div className="flex items-center gap-3 py-1">
            <p className="text-xs text-muted">{items.length} foto</p>
            <FilterPopoverMenu
              label="Filter galeri"
              title="Filter Bahan & Tema"
              activeCount={activeSubFilter ? 1 : 0}
              allOption={{
                label: activeFilter === "semua" ? "Semua Foto" : "Semua",
                href: buildGalleryFilterHref(),
                active: !activeSubFilter,
              }}
              groups={galleryFilterGroups}
              resetHref={buildGalleryFilterHref()}
            />
          </div>
        </div>

        {activeSubFilter ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-ivory px-4 py-2.5 text-xs">
            <p className="text-charcoal">
              Filter galeri:{" "}
              <strong className="text-deep-sage">{activeSubFilter.label}</strong> ({items.length}{" "}
              foto)
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={buildFilteredCatalogHref(
                  activeSubFilter.category,
                  activeSubFilter.key,
                  catalogFilters
                )}
                className="font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
              >
                Lihat produk terkait ↗
              </Link>
              <Link
                href={buildGalleryFilterHref()}
                className="font-medium text-muted underline underline-offset-4 hover:text-charcoal"
              >
                Hapus filter
              </Link>
            </div>
          </div>
        ) : null}
      </div>

      {spreads.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title="Belum ada foto pada filter ini"
            description="Pilih kategori atau filter lain untuk melihat detail bahan dan alat studio."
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
                      catalogFilters={catalogFilters}
                      isLcp={isFirstSpread}
                    />
                  </div>
                  <div className={`flex flex-col gap-6 ${mirrored ? "lg:order-1" : ""}`}>
                    <GalleryFigure
                      item={spread.wide}
                      variant="wide"
                      catalogFilters={catalogFilters}
                    />
                    <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
                      <GalleryFigure
                        item={spread.pair[0]}
                        variant="pair"
                        catalogFilters={catalogFilters}
                      />
                      <GalleryFigure
                        item={spread.pair[1]}
                        variant="pair"
                        catalogFilters={catalogFilters}
                      />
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
                      catalogFilters={catalogFilters}
                      isLcp={isFirstSpread}
                    />
                  </div>
                  <div className={`flex flex-col gap-6 ${mirrored ? "lg:order-1" : ""}`}>
                    <GalleryFigure
                      item={spread.stacked[0]}
                      variant="wide"
                      catalogFilters={catalogFilters}
                    />
                    <GalleryFigure
                      item={spread.stacked[1]}
                      variant="wide"
                      catalogFilters={catalogFilters}
                    />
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
                      catalogFilters={catalogFilters}
                      isLcp={isFirstSpread}
                    />
                  </div>
                  <div className={mirrored ? "lg:order-1" : ""}>
                    <GalleryFigure
                      item={spread.wide}
                      variant="wide"
                      catalogFilters={catalogFilters}
                    />
                  </div>
                </div>
              );
            }

            const soloFilterOpt = getCatalogFilterByKey(spread.item.filterKey, catalogFilters);
            const soloCategoryLabel =
              spread.item.category === "undangan_digital"
                ? "Undangan Digital"
                : "Hias dan Sewa Seserahan";
            return (
              <figure
                key={spread.item.id}
                className="group grid grid-cols-1 items-center gap-6 lg:grid-cols-[1.08fr_0.92fr]"
              >
                <Link
                  href={spread.item.ctaHref}
                  className="relative block aspect-[4/3] w-full overflow-hidden bg-[#e5e1d7]"
                >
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
                    {soloCategoryLabel}
                  </span>
                </Link>
                <figcaption className="flex flex-col">
                  <div className="flex flex-wrap items-center gap-2">
                    {soloFilterOpt ? (
                      <Link
                        href={spread.item.ctaHref}
                        className="inline-flex min-h-[28px] items-center rounded-full border border-border bg-ivory px-2.5 py-1 text-[10px] font-medium text-deep-sage transition-colors hover:border-deep-sage"
                      >
                        {soloFilterOpt.label}
                      </Link>
                    ) : null}
                    <p className="text-[10px] font-semibold tracking-[0.16em] text-clay uppercase">
                      {spread.item.palette}
                    </p>
                  </div>
                  <h2 className="mt-1.5 font-serif text-3xl leading-snug font-medium text-charcoal">
                    {spread.item.title}
                  </h2>
                  <GallerySpecsList item={spread.item} />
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
