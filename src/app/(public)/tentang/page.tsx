import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { WeddingDivider, WeddingRingsMark } from "@/components/ui/BotanicalAccent";
import { getBusinessConfig } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Tentang Studio",
  description: "Mengenal filosofi kurasi hias dan sewa seserahan dan layanan undangan digital Serah.in.",
};

const STUDIO_STANDARDS = [
  {
    num: "01",
    title: "Persiapan Pra-Acara",
    body: "Setiap box akrilik, nampan kayu, dan pita diperiksa kebersihan serta kelengkapannya sebelum tim kami berangkat menghias di lokasi.",
  },
  {
    num: "02",
    title: "Jadwal Tercatat Rapi",
    body: "Tanggal mulai sewa, batas pengembalian, serta rincian item tercatat jelas di halaman akun pelanggan maupun panel admin.",
  },
  {
    num: "03",
    title: "Desain Lintas Perangkat",
    body: "Tema undangan digital dirancang ringan dan terbaca nyaman di layar ponsel tamu maupun komputer keluarga.",
  },
];

export default function TentangPage() {
  const { name, whatsappNumber } = getBusinessConfig();
  const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Halo ${name}, saya ingin berkonsultasi mengenai rencana lamaran atau pernikahan.`
  )}`;

  return (
    <div className="page-container py-12 lg:py-20">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <div className="flex items-center gap-2.5">
            <WeddingRingsMark className="h-4 w-6 text-clay/80" />
            <p className="eyebrow">Tentang {name}</p>
          </div>
          <h1 className="editorial-heading mt-3 text-[clamp(2.35rem,4.5vw,3.5rem)] leading-[1.06]">
            Tenang, Terukur, dan Berkelas
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-muted">
            {name} menghadirkan layanan hias dan sewa seserahan bernuansa natural dan layanan undangan digital
            dalam satu studio yang terarah, agar persiapan lamaran maupun pernikahan terasa lebih
            ringan dijalani.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Seluruh aturan sewa, jadwal pengembalian, dan masa aktif hosting disampaikan secara
            terbuka sejak awal sebelum Anda melakukan checkout.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/produk" className="button-primary">
              Jelajahi Produk
            </Link>
            <Link href="/galeri" className="button-secondary">
              Lihat Galeri
            </Link>
          </div>
        </div>

        <div className="rounded-[10px] border border-border bg-paper p-3">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[6px] bg-surface-subtle">
            <Image
              src="/images/cat-seserahan.jpg"
              alt="Penataan kotak seserahan kayu dan kaca bernuansa ivory dan sage"
              fill
              priority
              sizes="(max-width: 1023px) 100vw, 520px"
              className="object-cover saturate-[0.82]"
            />
          </div>
        </div>
      </div>

      <WeddingDivider className="my-14" />

      <section>
        <div className="max-w-xl">
          <p className="eyebrow">Standar Studio</p>
          <h2 className="mt-2 font-serif text-[clamp(2rem,3.4vw,2.75rem)] leading-[1.05] font-medium text-charcoal">
            Tiga prinsip kerja di setiap pesanan.
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {STUDIO_STANDARDS.map((item) => (
            <article
              key={item.num}
              className="rounded-[10px] border border-border bg-paper p-6 sm:p-7"
            >
              <span className="font-serif text-[28px] leading-none font-medium text-clay italic">
                {item.num}
              </span>
              <h3 className="mt-3 font-serif text-2xl font-medium text-charcoal">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-14 grid grid-cols-2 gap-3.5 sm:gap-6">
        <figure className="space-y-2 sm:space-y-3">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#e5e1d7]">
            <Image
              src="/images/hero-sunlit-arch.jpg"
              alt="Cahaya pagi menyinari kotak seserahan akrilik bening"
              fill
              sizes="(max-width: 767px) 50vw, 540px"
              className="object-cover saturate-[0.82]"
            />
          </div>
          <figcaption>
            <h3 className="font-serif text-lg font-medium text-charcoal sm:text-2xl">
              Hias dan Sewa Seserahan
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted sm:text-sm">
              Koleksi box akrilik dan nampan kayu jati muda dengan pilihan pita sesuai warna acara.
            </p>
          </figcaption>
        </figure>

        <figure className="space-y-2 sm:space-y-3">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#e5e1d7]">
            <Image
              src="/images/feature-bridal-meadow.jpg"
              alt="Suasana taman botanical cerah sebagai referensi palet warna pernikahan"
              fill
              sizes="(max-width: 767px) 50vw, 540px"
              className="object-cover saturate-[0.82]"
            />
          </div>
          <figcaption>
            <h3 className="font-serif text-lg font-medium text-charcoal sm:text-2xl">
              Undangan Digital
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted sm:text-sm">
              Tampilan website editorial dengan tautan Google Maps dan masa aktif hosting maksimal
              1 tahun.
            </p>
          </figcaption>
        </figure>
      </section>

      <section className="mt-14 flex flex-col items-start justify-between gap-6 rounded-[10px] border border-border bg-paper p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="max-w-lg">
          <p className="eyebrow">Konsultasi &amp; Pemesanan</p>
          <h2 className="mt-1.5 font-serif text-3xl font-medium text-charcoal">
            Diskusikan jadwal acara Anda bersama kami.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Tanyakan ketersediaan tanggal hias dan sewa seserahan atau penyesuaian tema undangan digital
            melalui WhatsApp sebelum checkout.
          </p>
        </div>
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="button-primary shrink-0"
        >
          WhatsApp Studio
        </a>
      </section>
    </div>
  );
}
