"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";

const PRODUCT_OPTIONS = [
  {
    label: "Semua Produk",
    desc: "Seluruh koleksi studio",
    href: "/produk",
  },
  {
    label: "Hias dan Sewa Seserahan",
    desc: "Box akrilik & nampan kayu",
    href: "/produk?kategori=seserahan",
  },
  {
    label: "Undangan Digital",
    desc: "Tema website aktif 1 tahun",
    href: "/produk?kategori=undangan-digital",
  },
];

export function ProdukNavMenu() {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const isActive = pathname.startsWith("/produk") || pathname.startsWith("/katalog");

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <div className="flex items-center">
        <Link
          href="/produk"
          onFocus={() => setOpen(true)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-current={isActive ? "page" : undefined}
          className={`inline-flex min-h-[44px] items-center gap-1 border-b py-2 text-[11px] font-medium tracking-[0.15em] whitespace-nowrap uppercase transition-colors ${
            isActive
              ? "border-deep-sage text-deep-sage"
              : "border-transparent text-charcoal hover:text-clay"
          }`}
        >
          <span>Produk</span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-muted transition-transform duration-150 ${
              open ? "rotate-180 text-clay" : ""
            }`}
            aria-hidden="true"
          />
        </Link>
      </div>

      {open ? (
        <div className="absolute top-full left-1/2 z-50 w-64 -translate-x-1/2 pt-2">
          <div
            role="menu"
            aria-label="Kategori produk"
            className="overflow-hidden rounded-[8px] border border-border bg-paper p-2 shadow-[0_14px_36px_rgba(48,54,40,0.12)]"
          >
            {PRODUCT_OPTIONS.map((option) => (
              <Link
                key={option.href}
                href={option.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="block rounded-[6px] px-3.5 py-2.5 transition-colors hover:bg-ivory"
              >
                <span className="block text-[12px] font-medium tracking-[0.04em] text-charcoal">
                  {option.label}
                </span>
                <span className="mt-0.5 block text-xs text-muted">{option.desc}</span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
