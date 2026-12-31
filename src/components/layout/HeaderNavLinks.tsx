"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ProdukNavMenu } from "./ProdukNavMenu";

const LINKS = [
  { label: "Beranda", href: "/" },
  { label: "Produk", href: "/produk" },
  { label: "Galeri", href: "/galeri" },
  { label: "Cara Pesan", href: "/cara-pesan" },
  { label: "Ketentuan", href: "/ketentuan" },
  { label: "Tentang", href: "/tentang" },
];

export function HeaderNavLinks() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navigasi utama" className="hidden items-center gap-6 lg:flex">
      {LINKS.map((item) => {
        if (item.href === "/produk") {
          return <ProdukNavMenu key={item.href} />;
        }
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`border-b py-2 text-[11px] font-medium tracking-[0.15em] whitespace-nowrap uppercase transition-colors ${
              active
                ? "border-deep-sage text-deep-sage"
                : "border-transparent text-charcoal hover:text-clay"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
