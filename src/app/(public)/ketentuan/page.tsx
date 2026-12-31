import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { WeddingDivider, WeddingRingsMark } from "@/components/ui/BotanicalAccent";
import {
  DIGITAL_CHECKLIST,
  RENTAL_CHECKLIST,
  STUDIO_FAQS,
} from "@/lib/data/studioContent";
import { DEFAULT_DIGITAL_TERMS, DEFAULT_RENTAL_TERMS } from "@/lib/domain/orders";

export const metadata: Metadata = {
  title: "Ketentuan Sewa & Layanan",
  description:
    "Ketentuan resmi hias dan sewa seserahan serta masa aktif hosting undangan digital maksimal 1 tahun.",
};

export default function KetentuanPage() {
  const rentalLines = DEFAULT_RENTAL_TERMS.split("\n");
  const digitalLines = DEFAULT_DIGITAL_TERMS.split("\n");

  return (
    <div className="page-container py-10 lg:py-16">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="hover:text-deep-sage">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span aria-current="page" className="font-medium text-charcoal">
          Ketentuan
        </span>
      </nav>

      <header className="mt-6 max-w-2xl">
        <div className="flex items-center gap-2.5">
          <WeddingRingsMark className="h-4 w-6 text-clay/80" />
          <p className="eyebrow">Ketentuan Layanan</p>
        </div>
        <h1 className="editorial-heading mt-3 text-[clamp(2.25rem,4.4vw,3.4rem)] leading-[1.08]">
          Aturan Sewa &amp; Undangan Digital
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-[15px]">
          Seluruh rincian masa sewa, biaya kerusakan atau keterlambatan, dan batas hosting
          undangan digital tercantum terbuka di halaman ini.
        </p>
      </header>

      <WeddingDivider className="my-8" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          id="sewa-seserahan"
          className="scroll-mt-24 rounded-[10px] border border-border border-t-2 border-t-deep-sage bg-paper p-6 sm:p-8"
        >
          <span className="status-badge bg-warning-bg text-warning-ink">Khusus Sewa</span>
          <h2 className="editorial-heading mt-4 text-3xl">Hias dan Sewa Seserahan</h2>
          <ul className="mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-charcoal">
            {rentalLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>

          <dl className="mt-6 space-y-2 rounded-[8px] bg-ivory p-4 text-sm text-muted">
            <div className="flex justify-between gap-2">
              <dt>Kerusakan ringan/sedang</dt>
              <dd className="font-semibold text-charcoal">Rp50.000 / unit</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Keterlambatan pengembalian</dt>
              <dd className="font-semibold text-charcoal">Rp25.000 / hari / set</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Hilang / pecah total</dt>
              <dd className="font-semibold text-charcoal">Harga ganti unit</dd>
            </div>
          </dl>
        </section>

        <section
          id="undangan-digital"
          className="scroll-mt-24 rounded-[10px] border border-border border-t-2 border-t-clay bg-paper p-6 sm:p-8"
        >
          <span className="status-badge bg-success-bg text-success-ink">Aktif Maks. 1 Tahun</span>
          <h2 className="editorial-heading mt-4 text-3xl">Undangan Digital</h2>
          <ul className="mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-charcoal">
            {digitalLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>

          <div className="mt-6 rounded-[8px] bg-ivory p-4 text-sm text-muted">
            Tautan aktif maksimal 12 bulan sejak publikasi atau tanggal acara.
          </div>
        </section>
      </div>

      <section id="persiapan-checkout" className="mt-14 scroll-mt-24">
        <p className="eyebrow">Checklist Persiapan</p>
        <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.75rem)] leading-[1.06] font-medium text-charcoal">
          Data yang perlu disiapkan sebelum checkout.
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <article className="rounded-[10px] border border-border bg-paper p-6">
            <h3 className="font-serif text-2xl font-medium text-charcoal">
              Pesanan Hias dan Sewa Seserahan
            </h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
              {RENTAL_CHECKLIST.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </article>

          <article className="rounded-[10px] border border-border bg-paper p-6">
            <h3 className="font-serif text-2xl font-medium text-charcoal">
              Pesanan Undangan Digital
            </h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
              {DIGITAL_CHECKLIST.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      <section className="mt-14">
        <p className="eyebrow">Tanya Jawab</p>
        <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.75rem)] leading-[1.06] font-medium text-charcoal">
          Pertanyaan terkait ketentuan.
        </h2>
        <div className="mt-6 divide-y divide-border border-y border-border">
          {STUDIO_FAQS.map((faq) => (
            <details key={faq.question} className="group py-1">
              <summary className="flex min-h-[54px] list-none items-center justify-between gap-4 py-3 text-left font-serif text-[21px] leading-snug font-medium text-charcoal marker:hidden hover:text-deep-sage">
                <span>{faq.question}</span>
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-strong font-sans text-base leading-none text-deep-sage transition-transform duration-200 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="pr-8 pb-5 text-sm leading-relaxed text-muted">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/produk" className="button-primary">
          Jelajahi Produk
        </Link>
        <Link href="/galeri" className="button-secondary">
          Lihat Galeri
        </Link>
        <Link href="/keranjang" className="button-secondary">
          Buka Keranjang
        </Link>
      </div>
    </div>
  );
}
