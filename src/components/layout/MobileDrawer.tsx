"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

interface NavItem {
  label: string;
  href: string;
}

interface MobileDrawerProps {
  items: NavItem[];
  isAuthenticated: boolean;
  isAdmin: boolean;
  businessName: string;
  cartCount?: number;
}

export function MobileDrawer({
  items,
  isAuthenticated,
  isAdmin,
  businessName,
  cartCount = 0,
}: MobileDrawerProps) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const open = openPath === pathname;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const setOpen = (next: boolean) => setOpenPath(next ? pathname : null);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="mobile-nav-dialog"
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-button-secondary-border bg-button-secondary px-3.5 text-[11px] font-medium tracking-[0.14em] text-button-secondary-ink uppercase transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover lg:hidden"
      >
        <Menu className="h-4 w-4" aria-hidden="true" />
        <span>Menu</span>
      </button>

      <dialog
        ref={dialogRef}
        id="mobile-nav-dialog"
        aria-label="Navigasi utama"
        onCancel={(e) => {
          e.preventDefault();
          setOpen(false);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) setOpen(false);
        }}
        className="m-0 ml-auto h-dvh max-h-dvh w-[min(86vw,340px)] border-l border-border bg-paper p-0 text-charcoal shadow-2xl"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-between border-b border-border px-5">
            <span className="font-serif text-2xl leading-none text-charcoal">
              {businessName}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup menu"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-button-secondary-border bg-button-secondary text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Navigasi seluler" className="flex flex-1 flex-col gap-1 overflow-y-auto p-4">
            {items.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : !item.href.includes("#") && pathname.startsWith(item.href);

              if (item.href === "/produk") {
                return (
                  <div key={item.href} className="space-y-0.5 py-1">
                    <Link
                      href="/produk"
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[48px] items-center rounded-xl px-4 text-base font-medium ${
                        active
                          ? "bg-surface-subtle text-deep-sage"
                          : "text-charcoal hover:bg-surface-subtle"
                      }`}
                    >
                      Produk
                    </Link>
                    <div className="ml-4 space-y-0.5 border-l border-border pl-3">
                      <Link
                        href="/produk?kategori=seserahan"
                        onClick={() => setOpen(false)}
                        className="flex min-h-[44px] items-center rounded-lg px-3 text-sm text-muted hover:bg-surface-subtle hover:text-charcoal"
                      >
                        Hias dan Sewa Seserahan
                      </Link>
                      <Link
                        href="/produk?kategori=undangan-digital"
                        onClick={() => setOpen(false)}
                        className="flex min-h-[44px] items-center rounded-lg px-3 text-sm text-muted hover:bg-surface-subtle hover:text-charcoal"
                      >
                        Undangan Digital
                      </Link>
                    </div>
                  </div>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[48px] items-center rounded-xl px-4 text-base font-medium transition-colors ${
                    active
                      ? "bg-surface-subtle text-deep-sage"
                      : "text-charcoal hover:bg-surface-subtle"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            {!isAdmin ? (
              <Link
                href="/keranjang"
                onClick={() => setOpen(false)}
                aria-current={pathname.startsWith("/keranjang") ? "page" : undefined}
                className={`flex min-h-[48px] items-center justify-between rounded-xl px-4 text-base font-medium ${
                  pathname.startsWith("/keranjang")
                    ? "bg-surface-subtle text-deep-sage"
                    : "text-charcoal hover:bg-surface-subtle"
                }`}
              >
                <span>Keranjang</span>
                {cartCount > 0 ? (
                  <span className="status-badge bg-deep-sage text-paper">{cartCount}</span>
                ) : null}
              </Link>
            ) : null}
          </nav>

          <div className="space-y-2.5 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {isAdmin ? (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="button-primary w-full"
              >
                Panel Admin
              </Link>
            ) : isAuthenticated ? (
              <Link
                href="/akun"
                onClick={() => setOpen(false)}
                className="button-primary w-full"
              >
                Akun & Pesanan
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="button-primary w-full"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="button-secondary w-full"
                >
                  Daftar Akun
                </Link>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
