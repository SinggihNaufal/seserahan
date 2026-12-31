import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, ExternalLink, MapPin } from "lucide-react";
import { WeddingDivider, WeddingRingsMark } from "@/components/ui/BotanicalAccent";
import { getProductBySlug } from "@/lib/data/catalog";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const SAMPLE_THEME_COPY: Record<
  string,
  { couple: string; date: string; akad: string; resepsi: string; venue: string }
> = {
  "tema-daun-zaitun-editorial": {
    couple: "Nadia & Rafi",
    date: "Sabtu, 16 Oktober 2027",
    akad: "08.00 - 10.00 WIB",
    resepsi: "11.00 - 14.00 WIB",
    venue: "Paviliun Taman Botanical, Bandung",
  },
  "tema-kertas-cotton-minimal": {
    couple: "Rara & Naufal",
    date: "Minggu, 12 Desember 2027",
    akad: "09.00 - 10.30 WIB",
    resepsi: "11.30 - 14.00 WIB",
    venue: "Gedung Putih Minimalis, Jakarta Selatan",
  },
  "tema-senja-dusty-rose": {
    couple: "Dina & Satria",
    date: "Sabtu, 24 Juli 2027",
    akad: "15.30 - 17.00 WIB",
    resepsi: "18.30 - 21.00 WIB",
    venue: "Taman Senja Courtyard, Yogyakarta",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await getProductBySlug(slug);
  return {
    title: product ? `Pratinjau ${product.name}` : "Pratinjau Undangan Digital",
  };
}

export const dynamic = "force-dynamic";

export default async function InvitationLivePreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { product } = await getProductBySlug(slug);
  if (isSupabaseConfigured() && (!product || product.product_type !== "undangan_digital")) {
    notFound();
  }

  const sample = SAMPLE_THEME_COPY[slug] ?? {
    couple: "Alya & Bima",
    date: "Sabtu, 20 November 2027",
    akad: "08.00 - 10.00 WIB",
    resepsi: "11.00 - 14.00 WIB",
    venue: "Pendopo Taman Asri, Bandung",
  };

  const themeName =
    product?.name ||
    slug
      .split("-")
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(" ");

  return (
    <div className="min-h-screen bg-ivory">
      <div className="sticky top-[72px] z-30 border-b border-border bg-paper/95 backdrop-blur-sm lg:top-[76px]">
        <div className="page-container flex min-h-[60px] flex-wrap items-center justify-between gap-2 py-2">
          <Link
            href="/produk?kategori=undangan-digital"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-muted hover:text-charcoal"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali</span>
          </Link>
          <p className="hidden text-sm font-medium text-charcoal sm:block">{themeName}</p>
          <Link href={`/produk/${slug}`} className="button-primary min-h-[40px] px-5 text-sm">
            Pesan Tema Ini
          </Link>
        </div>
      </div>

      <article className="mx-auto max-w-2xl">
        <section className="bg-ivory px-6 pt-12 pb-16 text-center">
          <WeddingRingsMark className="mx-auto h-6 w-10 text-deep-sage" />
          <p className="eyebrow mt-4">The Wedding Of</p>
          <h1 className="editorial-heading mt-3 text-[clamp(2.8rem,8vw,4.6rem)] leading-[1.05]">
            {sample.couple}
          </h1>
          <p className="mt-3 text-sm font-medium text-deep-sage">{sample.date}</p>

          <div className="relative mx-auto mt-8 h-[370px] w-[280px] sm:h-[420px] sm:w-[310px]">
            <div
              aria-hidden="true"
              className="absolute top-2.5 right-0 h-[355px] w-[268px] rounded-[48%_48%_8px_8px] border border-[#aab09c] sm:h-[405px] sm:w-[298px]"
            />
            <div className="absolute top-0 right-2.5 h-[355px] w-[268px] overflow-hidden rounded-[48%_48%_8px_8px] bg-[#e5e1d7] sm:h-[405px] sm:w-[298px]">
              <Image
                src="/images/hero-seserahan.jpg"
                alt="Ilustrasi suasana pernikahan bernuansa ivory dan sage"
                fill
                priority
                sizes="300px"
                className="object-cover saturate-[0.82]"
              />
            </div>
          </div>
        </section>

        <section className="px-6 py-12 text-center">
          <p className="eyebrow">Rangkaian Acara</p>
          <h2 className="editorial-heading mt-2 text-3xl">Akad & Resepsi</h2>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
            Dengan memohon rahmat dan ridho Tuhan Yang Maha Esa, kami mengundang Bapak, Ibu, dan
            Saudara sekalian untuk hadir pada hari bahagia kami.
          </p>

          <WeddingDivider className="my-8" />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-[20px] border border-champagne bg-paper p-6">
              <Calendar className="mx-auto h-5 w-5 text-deep-sage" aria-hidden="true" />
              <h3 className="editorial-heading mt-3 text-2xl">Akad Nikah</h3>
              <p className="mt-2 text-sm font-medium text-charcoal">{sample.date}</p>
              <p className="mt-1 text-sm text-muted">{sample.akad}</p>
            </div>
            <div className="rounded-[20px] border border-champagne bg-paper p-6">
              <Calendar className="mx-auto h-5 w-5 text-deep-sage" aria-hidden="true" />
              <h3 className="editorial-heading mt-3 text-2xl">Resepsi</h3>
              <p className="mt-2 text-sm font-medium text-charcoal">{sample.date}</p>
              <p className="mt-1 text-sm text-muted">{sample.resepsi}</p>
            </div>
          </div>

          <div className="mt-6 rounded-[20px] border border-champagne bg-paper p-6">
            <MapPin className="mx-auto h-5 w-5 text-deep-sage" aria-hidden="true" />
            <h3 className="editorial-heading mt-2 text-2xl">Lokasi Acara</h3>
            <p className="mt-1 text-sm text-muted">{sample.venue}</p>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sample.venue)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="button-secondary mt-4 text-sm"
            >
              <span>Buka Google Maps</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>

        <section className="border-t border-border bg-paper px-6 py-12 text-center">
          <p className="eyebrow">Pemesanan Tema</p>
          <h2 className="editorial-heading mt-2 text-3xl">Gunakan Tema {themeName}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Masa aktif hosting maksimal 1 tahun sejak publikasi atau tanggal acara. Seluruh nama,
            tanggal, alamat, dan tautan Google Maps diisi saat checkout.
          </p>
          <Link href={`/produk/${slug}`} className="button-primary mt-6">
            Pesan Sekarang
          </Link>
        </section>
      </article>
    </div>
  );
}
