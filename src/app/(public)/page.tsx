import Image from "next/image";
import Link from "next/link";
import { HeroSection } from "@/components/catalog/HeroSection";
import { CategoryFeature } from "@/components/catalog/CategoryFeature";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import {
  BotanicalAccent,
  CornerBotanical,
  WeddingDivider,
} from "@/components/ui/BotanicalAccent";
import { EmptyState } from "@/components/ui/EmptyState";
import { getFeaturedProducts } from "@/lib/data/catalog";
import { getPublicCatalogFilters } from "@/lib/data/filters";
import { getPublicGalleryItems } from "@/lib/data/gallery";
import {
  ORDER_STEPS,
  SERVICE_COMPARISON,
  STUDIO_FAQS,
} from "@/lib/data/studioContent";
import { getCatalogFilterByKey } from "@/lib/domain/catalogFilters";
import { isUnoptimizedImageUrl } from "@/lib/domain/orders";
import { getBusinessConfig } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ configured, error, products }, { items: galleryItems }, catalogFilters] =
    await Promise.all([
      getFeaturedProducts(6),
      getPublicGalleryItems(),
      getPublicCatalogFilters(),
    ]);
  const { name, whatsappNumber } = getBusinessConfig();
  const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Halo ${name}, saya ingin berkonsultasi mengenai hias dan sewa seserahan atau undangan digital.`
  )}`;

  const lookbookFeature = galleryItems[0];
  const lookbookWide =
    galleryItems.slice(1).find((item) => item.category === "undangan_digital") ?? galleryItems[1];
  const lookbookPair = galleryItems
    .filter((item) => item.id !== lookbookFeature?.id && item.id !== lookbookWide?.id)
    .slice(0, 2);

  return (
    <>
      <HeroSection />
      <CategoryFeature />

      <div className="bg-ivory">
        <div className="page-container pt-8">
          <WeddingDivider />
        </div>
      </div>

      <section id="pilihan" className="scroll-mt-20 bg-ivory py-16 lg:py-[88px]">
        <div className="page-container">
          <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">Selected with love</p>
              <h2 className="mt-2 font-serif text-[clamp(2.25rem,4vw,3rem)] leading-[0.98] font-medium text-charcoal">
                Our lovely picks.
              </h2>
            </div>
            <div className="flex flex-col items-start gap-2 md:items-end">
              <p className="max-w-[350px] text-[13px] leading-relaxed text-muted md:text-right">
                Inspirasi pilihan untuk membantu Anda menemukan detail yang terasa paling personal.
              </p>
              <Link href="/produk" className="editorial-underline min-h-[36px] text-deep-sage">
                Lihat semua ↗
              </Link>
            </div>
          </div>

          {!configured ? (
            <EmptyState
              title="Katalog belum terhubung"
              description="Lengkapi konfigurasi Supabase pada .env.local lalu jalankan migrasi SQL."
              actionLabel="Buka Produk"
              actionHref="/produk"
            />
          ) : error ? (
            <div
              role="alert"
              className="rounded-[8px] border border-danger bg-danger-bg p-6 text-sm text-danger-ink"
            >
              {error}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              title="Belum ada produk unggulan"
              description="Tandai produk Favorit melalui panel admin."
              actionLabel="Buka Produk"
              actionHref="/produk"
            />
          ) : (
            <ProductGrid products={products} catalogFilters={catalogFilters} />
          )}
        </div>
      </section>

      <section id="galeri-preview" className="scroll-mt-20 bg-paper py-16 lg:py-[88px]">
        <div className="page-container">
          <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">Lookbook Studio</p>
              <h2 className="mt-2 font-serif text-[clamp(2.25rem,4vw,3rem)] leading-[0.98] font-medium text-charcoal">
                Detail material &amp; suasana.
              </h2>
            </div>
            <div className="flex flex-col items-start gap-2 md:items-end">
              <p className="max-w-[360px] text-[13px] leading-relaxed text-muted md:text-right">
                Potret dekat tekstur box akrilik, kayu hangat, pita kain, dan tampilan undangan
                digital lintas perangkat.
              </p>
              <Link href="/galeri" className="editorial-underline min-h-[36px] text-deep-sage">
                Lihat Galeri Lengkap ↗
              </Link>
            </div>
          </div>

          {lookbookFeature ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.08fr_0.92fr]">
            <figure className="group flex flex-col">
              <Link
                href={lookbookFeature.ctaHref}
                className="relative block aspect-[4/5] w-full overflow-hidden bg-[#e5e1d7]"
              >
                <Image
                  src={lookbookFeature.image}
                  alt={lookbookFeature.alt}
                  fill
                  quality={75}
                  sizes="(max-width: 1023px) 100vw, 500px"
                  unoptimized={isUnoptimizedImageUrl(lookbookFeature.image)}
                  className="object-cover saturate-[0.82] transition-transform duration-500 ease-[var(--ease-atelier)] group-hover:scale-[1.03]"
                />
                <span className="absolute top-3 left-3 bg-paper/95 px-2.5 py-1.5 text-[10px] font-medium tracking-[0.1em] text-charcoal uppercase">
                  {lookbookFeature.category === "undangan_digital"
                    ? "Undangan Digital"
                    : "Hias dan Sewa Seserahan"}
                </span>
              </Link>
              <figcaption className="mt-3 space-y-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {getCatalogFilterByKey(lookbookFeature.filterKey, catalogFilters) ? (
                      <Link
                        href={lookbookFeature.ctaHref}
                        className="inline-flex min-h-[28px] items-center rounded-full border border-border bg-ivory px-2.5 py-1 text-[10px] font-medium text-deep-sage transition-colors hover:border-deep-sage"
                      >
                        {getCatalogFilterByKey(lookbookFeature.filterKey, catalogFilters)!.label}
                      </Link>
                    ) : null}
                    <p className="text-[10px] font-semibold tracking-[0.16em] text-clay uppercase">
                      {lookbookFeature.palette}
                    </p>
                  </div>
                  <h3 className="mt-1 font-serif text-2xl font-medium text-charcoal">
                    {lookbookFeature.title}
                  </h3>
                </div>
                <dl className="grid grid-cols-1 gap-1.5 border-t border-border/70 pt-2.5 text-xs leading-relaxed sm:grid-cols-2 sm:gap-x-4">
                  {lookbookFeature.materials ? (
                    <div>
                      <dt className="font-semibold text-charcoal">Bahan</dt>
                      <dd className="text-muted">{lookbookFeature.materials}</dd>
                    </div>
                  ) : null}
                  {lookbookFeature.tools ? (
                    <div>
                      <dt className="font-semibold text-charcoal">
                        {lookbookFeature.category === "undangan_digital"
                          ? "Fitur & Kelengkapan"
                          : "Alat & Kelengkapan"}
                      </dt>
                      <dd className="text-muted">{lookbookFeature.tools}</dd>
                    </div>
                  ) : null}
                  {lookbookFeature.extraNote ? (
                    <div className="sm:col-span-2">
                      <dt className="font-semibold text-charcoal">Lainnya</dt>
                      <dd className="text-muted">{lookbookFeature.extraNote}</dd>
                    </div>
                  ) : null}
                </dl>
                <Link
                  href={lookbookFeature.ctaHref}
                  className="editorial-underline pt-1 text-deep-sage"
                >
                  {lookbookFeature.ctaLabel} ↗
                </Link>
              </figcaption>
            </figure>

            <div className="flex flex-col gap-5">
              {lookbookWide ? (
              <figure className="group flex flex-col">
                <Link
                  href={lookbookWide.ctaHref}
                  className="relative block aspect-[16/10] w-full overflow-hidden bg-[#e5e1d7]"
                >
                  <Image
                    src={lookbookWide.image}
                    alt={lookbookWide.alt}
                    fill
                    quality={75}
                    sizes="(max-width: 1023px) 100vw, 480px"
                    unoptimized={isUnoptimizedImageUrl(lookbookWide.image)}
                    className="object-cover saturate-[0.84] transition-transform duration-500 ease-[var(--ease-atelier)] group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-3 left-3 bg-paper/95 px-2.5 py-1.5 text-[10px] font-medium tracking-[0.1em] text-charcoal uppercase">
                    {lookbookWide.category === "undangan_digital"
                      ? "Undangan Digital"
                      : "Hias dan Sewa Seserahan"}
                  </span>
                </Link>
                <figcaption className="mt-2.5 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {getCatalogFilterByKey(lookbookWide.filterKey, catalogFilters) ? (
                      <Link
                        href={lookbookWide.ctaHref}
                        className="inline-flex min-h-[28px] items-center rounded-full border border-border bg-ivory px-2.5 py-1 text-[10px] font-medium text-deep-sage transition-colors hover:border-deep-sage"
                      >
                        {getCatalogFilterByKey(lookbookWide.filterKey, catalogFilters)!.label}
                      </Link>
                    ) : null}
                    <p className="text-[10px] font-semibold tracking-[0.16em] text-clay uppercase">
                      {lookbookWide.palette}
                    </p>
                  </div>
                  <h3 className="font-serif text-[22px] font-medium text-charcoal">
                    {lookbookWide.title}
                  </h3>
                  <dl className="space-y-1 border-t border-border/70 pt-2 text-xs leading-relaxed">
                    {lookbookWide.materials ? (
                      <div>
                        <dt className="inline font-semibold text-charcoal">Bahan: </dt>
                        <dd className="inline text-muted">{lookbookWide.materials}</dd>
                      </div>
                    ) : null}
                    {lookbookWide.tools ? (
                      <div>
                        <dt className="inline font-semibold text-charcoal">
                          {lookbookWide.category === "undangan_digital" ? "Fitur: " : "Alat: "}
                        </dt>
                        <dd className="inline text-muted">{lookbookWide.tools}</dd>
                      </div>
                    ) : null}
                    {lookbookWide.extraNote ? (
                      <div>
                        <dt className="inline font-semibold text-charcoal">Lainnya: </dt>
                        <dd className="inline text-muted">{lookbookWide.extraNote}</dd>
                      </div>
                    ) : null}
                  </dl>
                  <Link
                    href={lookbookWide.ctaHref}
                    className="editorial-underline pt-1 text-deep-sage"
                  >
                    {lookbookWide.ctaLabel} ↗
                  </Link>
                </figcaption>
              </figure>
              ) : null}

              <div className="grid grid-cols-2 gap-3 sm:gap-5">
                {lookbookPair.map((item) => {
                  const pairFilter = getCatalogFilterByKey(item.filterKey, catalogFilters);
                  return (
                  <figure key={item.id} className="group flex flex-col">
                    <Link
                      href={item.ctaHref}
                      className="relative block aspect-[4/3] w-full overflow-hidden bg-[#e5e1d7]"
                    >
                      <Image
                        src={item.image}
                        alt={item.alt}
                        fill
                        quality={75}
                        sizes="(max-width: 639px) 50vw, 360px"
                        unoptimized={isUnoptimizedImageUrl(item.image)}
                        className="object-cover saturate-[0.82] transition-transform duration-500 ease-[var(--ease-atelier)] group-hover:scale-[1.03]"
                      />
                      <span className="absolute top-2 left-2 bg-paper/95 px-2 py-1 text-[9px] font-medium tracking-[0.08em] text-charcoal uppercase">
                        {item.category === "undangan_digital"
                          ? "Undangan Digital"
                          : "Hias dan Sewa Seserahan"}
                      </span>
                    </Link>
                    <figcaption className="mt-2 flex flex-1 flex-col">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {pairFilter ? (
                          <Link
                            href={item.ctaHref}
                            className="rounded-full border border-border bg-ivory px-2 py-0.5 text-[9px] font-medium text-deep-sage transition-colors hover:border-deep-sage"
                          >
                            {pairFilter.label}
                          </Link>
                        ) : null}
                        <p className="text-[10px] font-semibold tracking-[0.14em] text-clay uppercase">
                          {item.palette}
                        </p>
                      </div>
                      <h3 className="mt-1 font-serif text-lg font-medium text-charcoal sm:text-xl">
                        {item.title}
                      </h3>
                      <dl className="mt-1.5 space-y-0.5 text-[11px] leading-snug text-muted">
                        {item.materials ? (
                          <div className="line-clamp-2">
                            <dt className="inline font-semibold text-charcoal">Bahan: </dt>
                            <dd className="inline">{item.materials}</dd>
                          </div>
                        ) : null}
                        {item.tools ? (
                          <div className="line-clamp-2">
                            <dt className="inline font-semibold text-charcoal">
                              {item.category === "undangan_digital" ? "Fitur: " : "Alat: "}
                            </dt>
                            <dd className="inline">{item.tools}</dd>
                          </div>
                        ) : null}
                      </dl>
                      <Link
                        href={item.ctaHref}
                        className="editorial-underline mt-auto pt-2 self-start text-[10px] text-deep-sage sm:text-[11px]"
                      >
                        {item.ctaLabel} ↗
                      </Link>
                    </figcaption>
                  </figure>
                  );
                })}
              </div>
            </div>
          </div>
          ) : (
            <EmptyState
              title="Belum ada foto galeri aktif"
              description="Tambahkan atau aktifkan foto melalui menu Detail Material & Suasana di panel admin."
            />
          )}
        </div>
      </section>

      <section id="perbandingan" className="scroll-mt-20 bg-ivory py-16 lg:py-[88px]">
        <div className="page-container">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">Perbandingan Layanan</p>
              <h2 className="mt-2 font-serif text-[clamp(2.25rem,4vw,3rem)] leading-[1.02] font-medium text-charcoal">
                Kenali perbedaan kedua layanan.
              </h2>
            </div>
            <p className="max-w-[360px] text-sm leading-relaxed text-muted">
              Ringkasan aturan nyata agar Anda tahu persis apa yang didapat sebelum memesan.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {SERVICE_COMPARISON.map((spec) => (
              <article
                key={spec.id}
                className={`flex flex-col rounded-[10px] border border-border border-t-2 bg-paper p-6 sm:p-8 ${
                  spec.accent === "deep-sage" ? "border-t-deep-sage" : "border-t-clay"
                }`}
              >
                <p className="eyebrow">{spec.eyebrow}</p>
                <h3 className="mt-2 font-serif text-3xl font-medium text-charcoal">{spec.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{spec.summary}</p>

                <dl className="mt-6 divide-y divide-border text-sm">
                  {spec.rows.map((row) => (
                    <div
                      key={row.label}
                      className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-4"
                    >
                      <dt className="text-muted">{row.label}</dt>
                      <dd className="font-medium text-charcoal sm:text-right">{row.value}</dd>
                    </div>
                  ))}
                </dl>

                <Link
                  href={spec.ctaHref}
                  className="editorial-underline mt-auto pt-6 self-start text-deep-sage"
                >
                  {spec.ctaLabel}
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="cerita" className="scroll-mt-20 bg-paper py-16 lg:py-[88px]">
        <div className="page-container">
          <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-2 lg:gap-[75px]">
            <div className="relative h-[340px] w-[92%] overflow-hidden bg-[#e5e1d7] md:h-[460px] md:w-[88%]">
              <Image
                src="/images/hero-detail.jpg"
                alt="Detail dekorasi pernikahan bernuansa ivory dan botanical"
                fill
                quality={75}
                sizes="(max-width: 767px) 92vw, 500px"
                className="object-cover saturate-[0.82]"
              />
            </div>

            <div>
              <BotanicalAccent className="mb-3 h-6 w-20 text-sage/75" />
              <p className="eyebrow">A little about us</p>
              <h2 className="mt-3 mb-5 font-serif text-[clamp(2.4rem,4.4vw,3.25rem)] leading-[0.96] font-medium text-charcoal">
                Because the little things make the story.
              </h2>
              <p className="text-[14px] leading-relaxed text-muted">
                Kami percaya setiap pernikahan punya cerita yang berbeda. Karena itu, setiap
                pilihan, mulai dari hantaran sewa hingga undangan digital, layak disiapkan dengan
                perhatian, rasa, dan karakter yang mencerminkan pasangan.
              </p>
              <p className="mt-3 text-[14px] leading-relaxed text-muted">
                Temukan inspirasi, pilih detail favorit, lalu biarkan kami membantu mewujudkannya
                secara rapi dan terjadwal.
              </p>
              <Link
                href="/tentang"
                className="editorial-underline mt-6 min-h-[40px] text-deep-sage"
              >
                Lebih dekat dengan kami ↗
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="alur-pemesanan" className="scroll-mt-20 bg-ivory py-16 lg:py-[88px]">
        <div className="page-container">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">Alur Pemesanan</p>
              <h2 className="mt-2 font-serif text-[clamp(2.25rem,4vw,3rem)] leading-[1.02] font-medium text-charcoal">
                Tiga langkah menuju hari istimewa.
              </h2>
            </div>
            <div className="flex flex-col items-start gap-2 md:items-end">
              <p className="max-w-[380px] text-sm leading-relaxed text-muted md:text-right">
                Proses pemesanan dirancang ringkas agar Anda bisa fokus menyiapkan acara.
              </p>
              <Link href="/cara-pesan" className="editorial-underline min-h-[36px] text-deep-sage">
                Panduan lengkap ↗
              </Link>
            </div>
          </div>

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
                <h3 className="mt-4 font-serif text-[26px] leading-snug font-medium text-charcoal">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="faq" className="scroll-mt-20 bg-paper py-16 lg:py-[88px]">
        <div className="page-container">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
            <div>
              <p className="eyebrow">Pertanyaan Umum</p>
              <h2 className="mt-2 font-serif text-[clamp(2.25rem,4vw,3rem)] leading-[1.02] font-medium text-charcoal">
                Hal yang sering ditanyakan.
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
                Jawaban singkat seputar hias dan sewa seserahan, denda kerusakan, hosting undangan digital,
                dan cara checkout keranjang.
              </p>
              <Link
                href="/ketentuan"
                className="editorial-underline mt-5 min-h-[40px] text-deep-sage"
              >
                Lihat seluruh ketentuan ↗
              </Link>
            </div>

            <div className="divide-y divide-border border-y border-border">
              {STUDIO_FAQS.map((faq) => (
                <details key={faq.question} className="group py-1">
                  <summary className="flex min-h-[56px] list-none items-center justify-between gap-4 py-3 text-left font-serif text-[22px] leading-snug font-medium text-charcoal marker:hidden hover:text-deep-sage">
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
          </div>
        </div>
      </section>

      <section className="bg-linen px-5 py-16 text-center lg:py-[75px]">
        <blockquote className="mx-auto mb-5 max-w-[720px] font-serif text-[26px] leading-[1.25] text-charcoal italic md:text-[32px]">
          &ldquo;It is the thoughtful details that turn a beautiful day into a story worth
          remembering.&rdquo;
        </blockquote>
        <p className="text-[10px] tracking-[0.2em] text-muted uppercase">
          {name} · Made with intention
        </p>
      </section>

      <section className="relative overflow-hidden bg-deep-sage px-5 py-16 text-center text-paper lg:py-[76px]">
        <CornerBotanical className="absolute -right-6 -bottom-6 h-48 w-48 text-[#f0e4d6]/15" />
        <div className="relative z-10">
        <p className="text-[10px] font-bold tracking-[0.22em] text-[#f0e4d6] uppercase">
          Your story starts here
        </p>
        <h2 className="mx-auto mt-3 max-w-[650px] font-serif text-[clamp(2.4rem,4.5vw,3rem)] leading-[1.02] font-medium text-paper">
          Let&apos;s make your special day feel like you.
        </h2>
        <p className="mt-3 text-[13px] text-[#e0e4da]">
          Temukan koleksi hias dan sewa seserahan dan undangan digital yang paling sesuai dengan cerita Anda.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/produk"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[30px] border border-paper bg-paper px-6 py-3 text-[11px] font-medium tracking-[0.12em] text-deep-sage uppercase transition-transform hover:-translate-y-0.5 hover:bg-ivory focus-visible:outline-paper"
          >
            Jelajahi koleksi ↗
          </Link>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[30px] border border-paper/75 px-6 py-3 text-[11px] font-medium tracking-[0.12em] text-paper uppercase transition-colors hover:bg-paper/10 focus-visible:outline-paper"
          >
            WhatsApp Studio
          </a>
        </div>
        </div>
      </section>
    </>
  );
}
