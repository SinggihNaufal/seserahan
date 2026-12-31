import Link from "next/link";
import { LayoutDashboard, ShoppingBag, User } from "lucide-react";
import { getOptionalUser } from "@/lib/auth/guards";
import { getUserCartCount } from "@/lib/data/cart";
import { getBusinessConfig } from "@/lib/supabase/env";
import { MobileDrawer } from "./MobileDrawer";
import { ProdukNavMenu } from "./ProdukNavMenu";

const NAV_ITEMS = [
  { label: "Beranda", href: "/" },
  { label: "Produk", href: "/produk" },
  { label: "Galeri", href: "/galeri" },
  { label: "Cara Pesan", href: "/#alur-pemesanan" },
  { label: "Ketentuan", href: "/ketentuan" },
  { label: "Tentang", href: "/tentang" },
];

export async function SiteHeader() {
  const session = await getOptionalUser();
  const { name } = getBusinessConfig();
  const isAuthenticated = Boolean(session);
  const isAdmin = session?.profile.role === "admin";
  const cartCount = session && !isAdmin ? await getUserCartCount(session.user.id) : 0;

  return (
    <>
      <div className="bg-deep-sage px-4 py-2 text-center text-[10px] font-medium tracking-[0.2em] text-paper uppercase">
        A thoughtful collection for your once-in-a-lifetime moments
      </div>
      <header className="sticky top-0 z-40 border-b border-border bg-paper/93 backdrop-blur-md">
        <div className="page-container flex h-[72px] items-center justify-between gap-4 lg:h-[76px]">
          <Link href="/" className="shrink-0 text-charcoal">
            <span className="block font-serif text-[27px] leading-none font-normal tracking-tight lg:text-[29px]">
              {name}
            </span>
            <span className="mt-1 block font-sans text-[9px] font-medium tracking-[0.24em] text-muted uppercase">
              the art of celebrating love
            </span>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-6 lg:flex">
            <Link
              href="/"
              className="py-2 text-[11px] font-medium tracking-[0.15em] whitespace-nowrap text-charcoal uppercase transition-colors hover:text-clay"
            >
              Beranda
            </Link>
            <ProdukNavMenu />
            <Link
              href="/galeri"
              className="py-2 text-[11px] font-medium tracking-[0.15em] whitespace-nowrap text-charcoal uppercase transition-colors hover:text-clay"
            >
              Galeri
            </Link>
            <Link
              href="/#alur-pemesanan"
              className="py-2 text-[11px] font-medium tracking-[0.15em] whitespace-nowrap text-charcoal uppercase transition-colors hover:text-clay"
            >
              Cara Pesan
            </Link>
            <Link
              href="/ketentuan"
              className="py-2 text-[11px] font-medium tracking-[0.15em] whitespace-nowrap text-charcoal uppercase transition-colors hover:text-clay"
            >
              Ketentuan
            </Link>
            <Link
              href="/tentang"
              className="py-2 text-[11px] font-medium tracking-[0.15em] whitespace-nowrap text-charcoal uppercase transition-colors hover:text-clay"
            >
              Tentang
            </Link>
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            {isAdmin ? (
              <Link href="/admin" className="button-primary">
                <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Panel Admin</span>
              </Link>
            ) : (
              <>
                <Link
                  href="/keranjang"
                  aria-label={`Keranjang belanja${cartCount > 0 ? `, ${cartCount} item` : ""}`}
                  className="button-secondary px-4"
                >
                  <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Keranjang</span>
                  {cartCount > 0 ? (
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-deep-sage px-1.5 text-[10px] font-semibold text-paper">
                      {cartCount}
                    </span>
                  ) : null}
                </Link>

                {isAuthenticated ? (
                  <Link href="/akun" className="button-primary">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Akun</span>
                  </Link>
                ) : (
                  <Link href="/login" className="button-primary">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Masuk</span>
                  </Link>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            {!isAdmin ? (
              <Link
                href="/keranjang"
                aria-label={`Keranjang belanja${cartCount > 0 ? `, ${cartCount} item` : ""}`}
                className="relative flex h-11 w-11 items-center justify-center rounded-full border border-deep-sage/60 bg-paper text-deep-sage"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                {cartCount > 0 ? (
                  <span className="absolute -top-1 -right-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-deep-sage px-1 text-[10px] font-semibold text-paper">
                    {cartCount}
                  </span>
                ) : null}
              </Link>
            ) : null}

            <MobileDrawer
              items={NAV_ITEMS}
              isAuthenticated={isAuthenticated}
              isAdmin={isAdmin}
              businessName={name}
              cartCount={cartCount}
            />
          </div>
        </div>
      </header>
    </>
  );
}
