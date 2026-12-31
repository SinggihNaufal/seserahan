import Image from "next/image";
import Link from "next/link";
import { CornerBotanical, WeddingRingsMark } from "@/components/ui/BotanicalAccent";

export function HeroSection() {
  return (
    <section className="overflow-x-clip bg-ivory py-12 lg:py-[76px]">
      <div className="page-container">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-[55px]">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <WeddingRingsMark className="h-4 w-6 shrink-0 text-clay/80" />
              <p className="eyebrow">A curated wedding collection</p>
            </div>
            <h1 className="mt-5 mb-5 font-serif text-[clamp(3.25rem,6.5vw,5rem)] leading-[0.93] font-medium tracking-[-0.035em] text-charcoal">
              Every detail,
              <br />
              <em className="font-normal text-deep-sage italic">made meaningful.</em>
            </h1>
            <p className="mb-7 max-w-[420px] text-sm leading-relaxed text-muted sm:text-[15px]">
              Temukan sentuhan istimewa untuk merayakan hari yang paling berarti. Dari seserahan
              sewa yang rapi hingga undangan digital yang bercerita.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/produk" className="button-primary">
                <span>Jelajahi koleksi ↗</span>
              </Link>
              <Link href="/#cerita" className="button-secondary">
                Kenali kami
              </Link>
            </div>
          </div>

          <div className="relative h-[370px] sm:h-[460px] lg:h-[530px]">
            <CornerBotanical className="absolute -top-6 -right-8 hidden h-40 w-40 text-sage/25 lg:block" />
            <div
              aria-hidden="true"
              className="absolute top-3 right-0 h-[330px] w-[80%] rounded-[48%_48%_8px_8px] border border-[#aab09c] sm:h-[420px] lg:h-[490px] lg:w-[77%]"
            />
            <div className="absolute top-0 right-[3%] h-[330px] w-[80%] overflow-hidden rounded-[48%_48%_8px_8px] bg-[#e5e1d7] sm:h-[420px] lg:h-[490px] lg:w-[77%]">
              <Image
                src="/images/hero-seserahan.jpg"
                alt="Rangkaian box seserahan pernikahan dengan nuansa ivory dan sage"
                fill
                priority
                fetchPriority="high"
                sizes="(max-width: 1023px) 80vw, 480px"
                className="object-cover saturate-[0.82]"
              />
            </div>
            <div className="absolute bottom-0 left-0 w-[195px] border border-border bg-paper px-5 py-4 shadow-[0_14px_40px_rgba(48,54,40,0.09)] sm:w-[232px] sm:py-5">
              <strong className="block font-serif text-[23px] leading-tight font-medium text-deep-sage italic sm:text-[26px]">
                A day to remember
              </strong>
              <small className="mt-1 block text-[9px] tracking-[0.12em] text-muted uppercase">
                Sewa seserahan · Undangan digital
              </small>
            </div>
          </div>
        </div>

        <dl className="mt-12 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-border pt-7 lg:grid-cols-4">
          <div>
            <dt className="font-serif text-[21px] leading-snug font-medium text-charcoal">
              Sewa Seserahan
            </dt>
            <dd className="mt-1 text-xs leading-relaxed text-muted">
              Box akrilik &amp; kayu, khusus sewa
            </dd>
          </div>
          <div>
            <dt className="font-serif text-[21px] leading-snug font-medium text-charcoal">
              Undangan Digital
            </dt>
            <dd className="mt-1 text-xs leading-relaxed text-muted">
              Hosting aktif maks. 1 tahun
            </dd>
          </div>
          <div>
            <dt className="font-serif text-[21px] leading-snug font-medium text-charcoal">
              Keranjang Selektif
            </dt>
            <dd className="mt-1 text-xs leading-relaxed text-muted">
              Pilih semua atau sebagian produk
            </dd>
          </div>
          <div>
            <dt className="font-serif text-[21px] leading-snug font-medium text-charcoal">
              Jadwal Tercatat
            </dt>
            <dd className="mt-1 text-xs leading-relaxed text-muted">
              Pantau pesanan &amp; kembali di akun
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
