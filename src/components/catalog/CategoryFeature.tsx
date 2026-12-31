import Image from "next/image";
import Link from "next/link";

const CATEGORIES = [
  {
    href: "/produk?kategori=seserahan",
    image: "/images/cat-seserahan.jpg",
    alt: "Koleksi box seserahan pernikahan",
    eyebrow: "The art of giving · Khusus sewa",
    title: "Seserahan",
    desc: "Hantaran sewa yang dirangkai dengan perhatian pada setiap detail.",
    cta: "Jelajahi seserahan ↗",
  },
  {
    href: "/produk?kategori=undangan-digital",
    image: "/images/cat-undangan.jpg",
    alt: "Koleksi tema undangan digital pernikahan",
    eyebrow: "The first impression · Hosting 1 tahun",
    title: "Undangan Digital",
    desc: "Cara personal untuk mengundang orang-orang tersayang.",
    cta: "Temukan undangan ↗",
  },
];

export function CategoryFeature() {
  return (
    <section id="koleksi" className="scroll-mt-20 bg-paper py-16 lg:py-[88px]">
      <div className="page-container">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="eyebrow">Explore our collections</p>
            <h2 className="mt-2 font-serif text-[clamp(2.25rem,4vw,3rem)] leading-[0.98] font-medium text-charcoal">
              For every part of your story.
            </h2>
          </div>
          <p className="max-w-[350px] text-[13px] leading-relaxed text-muted">
            Dua koleksi pilihan yang dirancang untuk menemani perjalanan menuju hari istimewa Anda.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:gap-[22px]">
          {CATEGORIES.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group relative block h-[240px] overflow-hidden bg-[#d5d5c9] sm:h-[340px] md:h-[440px]"
            >
              <Image
                src={item.image}
                alt={item.alt}
                fill
                quality={75}
                sizes="(max-width: 767px) 50vw, 500px"
                className="object-cover saturate-[0.78] transition-transform duration-500 ease-[var(--ease-atelier)] group-hover:scale-[1.04]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#1d241ed9] via-[#1d241e55] to-transparent"
              />
              <div className="absolute right-3 bottom-4 left-3 z-10 text-white sm:right-6 sm:bottom-7 sm:left-7">
                <p className="hidden text-[10px] font-bold tracking-[0.2em] text-[#e6d8c7] uppercase sm:block">
                  {item.eyebrow}
                </p>
                <h3 className="mt-1 font-serif text-[22px] leading-none font-medium text-white sm:mt-1.5 sm:text-[34px] md:text-[43px]">
                  {item.title}
                </h3>
                <p className="mt-2 hidden max-w-[310px] text-xs leading-relaxed text-white/90 sm:block">
                  {item.desc}
                </p>
                <span className="editorial-underline mt-2.5 text-white sm:mt-4">{item.cta}</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
