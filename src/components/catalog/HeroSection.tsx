import Image from "next/image";
import Link from "next/link";
import { CornerBotanical, WeddingRingsMark } from "@/components/ui/BotanicalAccent";

export function HeroSection() {
  return (
    <section className="overflow-x-clip bg-ivory py-10 sm:py-12 lg:py-[76px]">
      <div className="page-container">
        <div className="grid grid-cols-[1.1fr_0.9fr] items-center gap-4 sm:gap-8 md:grid-cols-[1fr_0.95fr] lg:grid-cols-[0.9fr_1.1fr] lg:gap-[55px]">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2.5">
              <WeddingRingsMark className="h-3.5 w-5 shrink-0 text-clay/80 sm:h-4 sm:w-6" />
              <p className="eyebrow !text-[8px] !tracking-[0.14em] sm:!text-[10px] sm:!tracking-[0.22em]">
                A curated wedding collection
              </p>
            </div>
            <h1 className="mt-3 mb-3 font-serif text-[clamp(1.7rem,5.4vw,5rem)] leading-[0.95] font-medium tracking-[-0.03em] text-charcoal sm:mt-5 sm:mb-5">
              Every detail,
              <br />
              <em className="font-normal text-deep-sage italic">made meaningful.</em>
            </h1>
            <p className="mb-4 max-w-[420px] text-[11px] leading-relaxed text-muted sm:mb-7 sm:text-sm md:text-[15px]">
              Temukan sentuhan istimewa untuk merayakan hari yang paling berarti. Dari hias dan sewa
              seserahan yang rapi hingga undangan digital yang bercerita.
            </p>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <Link
                href="/produk"
                className="button-primary !min-h-[38px] !px-3.5 !py-2 !text-[9px] sm:!min-h-[44px] sm:!px-6 sm:!py-3 sm:!text-[11px]"
              >
                <span>Jelajahi koleksi ↗</span>
              </Link>
              <Link
                href="/tentang"
                className="button-secondary !min-h-[38px] !px-3.5 !py-2 !text-[9px] sm:!min-h-[44px] sm:!px-6 sm:!py-3 sm:!text-[11px]"
              >
                Kenali kami
              </Link>
            </div>
          </div>

          <div className="relative ml-auto w-full max-w-[175px] pb-5 sm:max-w-[290px] sm:pb-6 md:max-w-[340px] lg:max-w-[440px] lg:pb-7">
            <CornerBotanical className="absolute -top-6 -right-8 hidden h-40 w-40 text-sage/25 lg:block" />
            <div className="relative ml-auto w-[84%]">
              <div
                aria-hidden="true"
                className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-[48%_48%_8px_8px] border border-[#aab09c] sm:translate-x-2.5 sm:translate-y-2.5 lg:translate-x-3 lg:translate-y-3"
              />
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[48%_48%_8px_8px] bg-[#e5e1d7]">
                <Image
                  src="/images/hero-seserahan.jpg"
                  alt="Rangkaian box seserahan pernikahan dengan nuansa ivory dan sage"
                  fill
                  priority
                  fetchPriority="high"
                  sizes="(max-width: 639px) 160px, (max-width: 1023px) 280px, 380px"
                  className="object-cover saturate-[0.82]"
                />
              </div>
            </div>
            <div className="absolute bottom-0 left-0 z-10 w-[104px] border border-border bg-paper px-2 py-1.5 shadow-[0_10px_28px_rgba(48,54,40,0.09)] sm:w-[176px] sm:px-3.5 sm:py-2.5 sm:shadow-[0_14px_40px_rgba(48,54,40,0.09)] md:w-[204px] md:px-4 md:py-3.5 lg:w-[228px] lg:px-5 lg:py-5">
              <strong className="block font-serif text-[11px] leading-tight font-medium text-deep-sage italic sm:text-[18px] md:text-[21px] lg:text-[26px]">
                A day to remember
              </strong>
              <small className="mt-0.5 block text-[5.5px] leading-[1.25] tracking-[0.06em] text-muted uppercase sm:mt-1 sm:text-[8px] sm:tracking-[0.12em] lg:text-[9px]">
                Hias dan sewa seserahan · Undangan digital
              </small>
            </div>
          </div>
        </div>

        <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-border pt-6 sm:mt-12 sm:pt-7 lg:grid-cols-4">
          <div>
            <dt className="font-serif text-[18px] leading-snug font-medium text-charcoal sm:text-[21px]">
              Hias dan Sewa Seserahan
            </dt>
            <dd className="mt-1 text-xs leading-relaxed text-muted">
              Box akrilik &amp; kayu, khusus sewa
            </dd>
          </div>
          <div>
            <dt className="font-serif text-[18px] leading-snug font-medium text-charcoal sm:text-[21px]">
              Undangan Digital
            </dt>
            <dd className="mt-1 text-xs leading-relaxed text-muted">
              Hosting aktif maks. 1 tahun
            </dd>
          </div>
          <div>
            <dt className="font-serif text-[18px] leading-snug font-medium text-charcoal sm:text-[21px]">
              Keranjang Selektif
            </dt>
            <dd className="mt-1 text-xs leading-relaxed text-muted">
              Pilih semua atau sebagian produk
            </dd>
          </div>
          <div>
            <dt className="font-serif text-[18px] leading-snug font-medium text-charcoal sm:text-[21px]">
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
