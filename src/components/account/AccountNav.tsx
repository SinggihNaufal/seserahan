"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "@/components/auth/LogoutButton";

const LINKS = [
  { label: "Pesanan", href: "/akun/pesanan" },
  { label: "Profil", href: "/akun/profil" },
];

export function AccountNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname();

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border">
      <nav aria-label="Navigasi akun" className="flex flex-wrap items-center gap-x-6 gap-y-1">
        {LINKS.map((item) => {
          const active =
            item.href === "/akun/pesanan"
              ? pathname === "/akun" || pathname.startsWith("/akun/pesanan")
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-[44px] shrink-0 items-center border-b-2 text-[11px] font-medium tracking-[0.15em] uppercase transition-colors ${
                active
                  ? "border-deep-sage text-deep-sage"
                  : "border-transparent text-muted hover:text-charcoal"
              }`}
            >
              {item.label}
            </Link>
          );
        })}

        {isAdmin ? (
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] shrink-0 items-center border-b-2 border-transparent text-[11px] font-medium tracking-[0.15em] text-muted uppercase transition-colors hover:text-charcoal"
          >
            Panel Admin
          </Link>
        ) : null}
      </nav>

      <div className="shrink-0">
        <LogoutButton
          className="inline-flex min-h-[44px] items-center gap-1.5 text-[11px] font-medium tracking-[0.14em] text-danger-ink uppercase transition-opacity hover:opacity-75"
          iconClassName="h-3.5 w-3.5"
        />
      </div>
    </div>
  );
}
