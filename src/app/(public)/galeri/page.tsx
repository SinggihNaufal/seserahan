import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { WeddingRingsMark } from "@/components/ui/BotanicalAccent";
import { getPublicGalleryItems } from "@/lib/data/gallery";
import {
  filterGalleryItems,
  type GalleryCategory,
} from "@/lib/data/studioContent";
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
          Kumpulan potret referensi box seserahan sewa dan nuansa tema undangan digital untuk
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

      <section className="mt-10 grid grid-cols-2 gap-x-3.5 gap-y-7 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-3">
        {items.map((item, idx) => {
          const wideSpan = activeFilter === "semua" && idx === 0;
          return (
            <figure
              key={item.id}
              className={`flex flex-col ${wideSpan ? "col-span-2" : ""}`}
            >
              <div
                className={`relative w-full overflow-hidden bg-[#e5e1d7] ${
                  wideSpan ? "aspect-[16/10]" : "aspect-[4/5]"
                }`}
              >
                <Image
                  src={item.image}
                  alt={item.alt}
                  fill
                  priority={idx === 0}
                  sizes={
                    wideSpan
                      ? "(max-width: 1023px) 100vw, 740px"
                      : "(max-width: 1023px) 50vw, 360px"
                  }
                  className="object-cover saturate-[0.82]"
                />
                <span className="absolute top-2 left-2 bg-paper/95 px-1.5 py-1 text-[8px] font-medium tracking-[0.08em] text-charcoal uppercase sm:top-3 sm:left-3 sm:px-2.5 sm:py-1.5 sm:text-[10px] sm:tracking-[0.1em]">
                  {item.category === "undangan_digital" ? "Undangan Digital" : "Hias dan Sewa Seserahan"}
                </span>
              </div>

              <figcaption className="mt-3 flex flex-1 flex-col sm:mt-3.5">
                <p className="text-[9px] font-semibold tracking-[0.14em] text-clay uppercase sm:text-[10px] sm:tracking-[0.16em]">
                  {item.palette}
                </p>
                <h2 className="mt-1 font-serif text-[18px] leading-snug font-medium text-charcoal sm:text-[26px]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">
                  {item.materialNote}
                </p>
                <Link
                  href={item.ctaHref}
                  className="editorial-underline mt-auto pt-3 self-start text-deep-sage sm:pt-4"
                >
                  {item.ctaLabel} ↗
                </Link>
              </figcaption>
            </figure>
          );
        })}
      </section>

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
