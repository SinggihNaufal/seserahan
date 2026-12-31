import Link from "next/link";
import { getBusinessConfig } from "@/lib/supabase/env";
import { WeddingRingsMark } from "@/components/ui/BotanicalAccent";

export function SiteFooter() {
  const { name, whatsappNumber } = getBusinessConfig();
  const waHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Halo ${name}, saya ingin berkonsultasi mengenai hias dan sewa seserahan atau undangan digital.`
  )}`;

  return (
    <footer className="bg-[#252a24] pt-12 pb-6 text-[#f4f1e8]">
      <div className="page-container">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Link
              href="/"
              className="font-serif text-[30px] leading-none font-normal text-[#f4f1e8]"
            >
              {name}
            </Link>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-[#c6c9bf]">
              Curated details for meaningful celebrations.
              <br />
              Hias dan sewa seserahan dan undangan digital dalam satu tempat.
            </p>
            <WeddingRingsMark className="mt-4 h-4 w-7 text-[#d9c6b0]/75" />
          </div>

          <div>
            <h2 className="text-[10px] font-semibold tracking-[0.18em] text-[#d9c6b0] uppercase">
              Explore
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-[#c6c9bf]">
              <li>
                <Link
                  href="/produk?kategori=seserahan"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  Hias dan Sewa Seserahan
                </Link>
              </li>
              <li>
                <Link
                  href="/produk?kategori=undangan-digital"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  Undangan Digital
                </Link>
              </li>
              <li>
                <Link
                  href="/galeri"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  Galeri Studio
                </Link>
              </li>
              <li>
                <Link
                  href="/produk"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  Koleksi Pilihan
                </Link>
              </li>
              <li>
                <Link
                  href="/produk"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  Semua Produk
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-[10px] font-semibold tracking-[0.18em] text-[#d9c6b0] uppercase">
              Information
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-[#c6c9bf]">
              <li>
                <Link
                  href="/tentang"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  Tentang Kami
                </Link>
              </li>
              <li>
                <Link
                  href="/cara-pesan"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  Cara Pemesanan
                </Link>
              </li>
              <li>
                <Link
                  href="/ketentuan"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  Ketentuan
                </Link>
              </li>
              <li>
                <Link
                  href="/keranjang"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  Keranjang
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-[10px] font-semibold tracking-[0.18em] text-[#d9c6b0] uppercase">
              Connect
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-[#c6c9bf]">
              <li>
                <Link
                  href="/login"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  Masuk / Daftar
                </Link>
              </li>
              <li>
                <Link
                  href="/akun"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  Akun Saya
                </Link>
              </li>
              <li>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block py-0.5 transition-colors hover:text-[#f4f1e8]"
                >
                  WhatsApp Studio
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-white/15 pt-4 text-[10px] tracking-[0.08em] text-[#aeb3a7] uppercase sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 {name.toUpperCase()}. ALL RIGHTS RESERVED.</span>
          <span>Hias dan sewa seserahan &amp; undangan digital.</span>
        </div>
      </div>
    </footer>
  );
}
