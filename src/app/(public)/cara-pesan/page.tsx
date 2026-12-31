import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { WeddingDivider, WeddingRingsMark } from "@/components/ui/BotanicalAccent";
import {
  DIGITAL_CHECKLIST,
  DIGITAL_FLOW_STEPS,
  ORDER_STEPS,
  RENTAL_CHECKLIST,
  SESERAHAN_FLOW_STEPS,
} from "@/lib/data/studioContent";
import { getBusinessConfig } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Cara Pesan",
  description:
    "Panduan langkah pemesanan hias dan sewa seserahan (tim datang ke lokasi) serta undangan digital (kirim link website jadi & revisi paket) di Serah.in.",
};

export default function CaraPesanPage() {
  const { name, whatsappNumber } = getBusinessConfig();
  const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Halo ${name}, saya ingin bertanya mengenai cara pemesanan hias dan sewa seserahan atau undangan digital.`
  )}`;

  return (
    <div className="page-container py-10 lg:py-16">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="hover:text-deep-sage">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span aria-current="page" className="font-medium text-charcoal">
          Cara Pesan
        </span>
      </nav>

      <header className="mt-6 max-w-2xl">
        <div className="flex items-center gap-2.5">
          <WeddingRingsMark className="h-4 w-6 text-clay/80" />
          <p className="eyebrow">Panduan Pemesanan</p>
        </div>
        <h1 className="editorial-heading mt-3 text-[clamp(2.25rem,4.4vw,3.4rem)] leading-[1.08]">
          Alur jelas untuk setiap layanan.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-[15px]">
          Setiap layanan memiliki alur pengerjaan yang berbeda agar persiapan Anda lebih tenang dan
          terjadwal.
        </p>
      </header>

      <WeddingDivider className="my-8" />

      <ol className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {ORDER_STEPS.map((step) => (
          <li
            key={step.num}
            className="flex flex-col rounded-[10px] border border-border bg-paper p-6 sm:p-7"
          >
            <div className="flex items-baseline justify-between border-b border-border pb-3">
              <b className="font-serif text-[30px] leading-none font-medium text-clay italic">
                {step.num}
              </b>
              <span className="text-[10px] font-semibold tracking-[0.18em] text-muted uppercase">
                Langkah {step.num}
              </span>
            </div>
            <h2 className="mt-4 font-serif text-[26px] leading-snug font-medium text-charcoal">
              {step.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-charcoal">{step.body}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{step.detail}</p>
          </li>
        ))}
      </ol>

      <section className="mt-14">
        <p className="eyebrow">Rincian Alur per Layanan</p>
        <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.75rem)] leading-[1.06] font-medium text-charcoal">
          Perbedaan proses pengerjaan.
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <article className="rounded-[10px] border border-border border-t-2 border-t-deep-sage bg-paper p-6 sm:p-7">
            <p className="eyebrow">Tim Datang ke Lokasi</p>
            <h3 className="mt-1.5 font-serif text-2xl font-medium text-charcoal">
              Hias dan Sewa Seserahan
            </h3>
            <ol className="mt-4 space-y-3 text-sm leading-relaxed text-charcoal">
              {SESERAHAN_FLOW_STEPS.map((step, idx) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ivory text-xs font-semibold text-deep-sage">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </article>

          <article className="rounded-[10px] border border-border border-t-2 border-t-clay bg-paper p-6 sm:p-7">
            <p className="eyebrow">Link Jadi &amp; Revisi Paket</p>
            <h3 className="mt-1.5 font-serif text-2xl font-medium text-charcoal">
              Undangan Digital
            </h3>
            <ol className="mt-4 space-y-3 text-sm leading-relaxed text-charcoal">
              {DIGITAL_FLOW_STEPS.map((step, idx) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ivory text-xs font-semibold text-clay">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </article>
        </div>
      </section>

      <section className="mt-14">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">Sebelum Checkout</p>
            <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.75rem)] leading-[1.06] font-medium text-charcoal">
              Data yang perlu disiapkan.
            </h2>
          </div>
          <Link
            href="/ketentuan"
            className="editorial-underline min-h-[36px] self-start text-deep-sage sm:self-auto"
          >
            Baca ketentuan lengkap ↗
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <article className="rounded-[10px] border border-border bg-paper p-6 sm:p-7">
            <h3 className="font-serif text-2xl font-medium text-charcoal">
              Hias dan Sewa Seserahan
            </h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
              {RENTAL_CHECKLIST.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </article>

          <article className="rounded-[10px] border border-border bg-paper p-6 sm:p-7">
            <h3 className="font-serif text-2xl font-medium text-charcoal">
              Undangan Digital
            </h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
              {DIGITAL_CHECKLIST.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      <section className="mt-14 flex flex-col items-start justify-between gap-6 rounded-[10px] border border-border bg-paper p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="max-w-lg">
          <p className="eyebrow">Siap Memesan</p>
          <h2 className="mt-1.5 font-serif text-3xl font-medium text-charcoal">
            Mulai pilih paket untuk acara Anda.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Jika masih ragu mengenai jadwal tim datang menghias atau pilihan paket undangan,
            silakan hubungi studio melalui WhatsApp sebelum checkout.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/produk" className="button-primary">
            Jelajahi Produk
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
