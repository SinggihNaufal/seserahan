"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  CreditCard,
  FolderTree,
  History,
  LayoutDashboard,
  Menu,
  Package,
  Store,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";

const GROUPS = [
  {
    label: "Ringkasan",
    items: [{ label: "Dashboard", href: "/admin", icon: LayoutDashboard }],
  },
  {
    label: "Katalog",
    items: [
      { label: "Produk", href: "/admin/produk", icon: Package },
      { label: "Kategori", href: "/admin/kategori", icon: FolderTree },
    ],
  },
  {
    label: "Transaksi",
    items: [
      { label: "Pesanan", href: "/admin/pesanan", icon: ClipboardList },
      { label: "Pembayaran", href: "/admin/pembayaran", icon: CreditCard },
    ],
  },
  {
    label: "Sistem",
    items: [
      { label: "Data Pembeli", href: "/admin/pengguna", icon: Users },
      { label: "Log Aktivitas", href: "/admin/log-aktivitas", icon: History },
      { label: "Profil Admin", href: "/admin/profil", icon: UserCog },
    ],
  },
];

function SidebarContent({
  businessName,
  onNavigate,
}: {
  businessName: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-paper text-charcoal">
      <div className="border-b border-border px-5 py-5">
        <p className="font-serif text-2xl font-medium text-charcoal">{businessName}</p>
        <p className="mt-0.5 text-xs text-muted">Admin Studio</p>
      </div>

      <nav aria-label="Navigasi admin" className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              {group.label}
            </p>
            <ul className="mt-1.5 space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                        active
                          ? "bg-deep-sage text-paper"
                          : "text-charcoal/80 hover:bg-ivory hover:text-charcoal"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-1 border-t border-border p-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex min-h-[42px] items-center gap-3 rounded-xl px-3 text-sm font-medium text-charcoal/80 transition-colors hover:bg-ivory hover:text-charcoal"
        >
          <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Lihat Website</span>
        </Link>
        <LogoutButton
          onBeforeOpen={onNavigate}
          className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-danger-ink transition-colors hover:bg-danger-bg/60"
        />
      </div>
    </div>
  );
}

export function AdminShell({
  businessName,
  adminName,
  children,
}: {
  businessName: string;
  adminName: string;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (mobileOpen && !dialog.open) dialog.showModal();
    if (!mobileOpen && dialog.open) dialog.close();
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-ivory lg:grid lg:grid-cols-[248px_1fr] print:block print:bg-white">
      <aside className="hidden border-r border-border bg-paper lg:sticky lg:top-0 lg:block lg:h-screen print:hidden">
        <SidebarContent businessName={businessName} />
      </aside>

      <dialog
        ref={dialogRef}
        aria-label="Menu navigasi admin"
        onCancel={(e) => {
          e.preventDefault();
          setMobileOpen(false);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) setMobileOpen(false);
        }}
        className="m-0 h-dvh max-h-dvh w-[min(85vw,272px)] bg-paper p-0 text-charcoal shadow-2xl lg:hidden"
      >
        <div className="flex items-center justify-end border-b border-border px-3 py-2">
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu admin"
            className="flex h-11 w-11 items-center justify-center rounded-full text-charcoal hover:bg-ivory"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <SidebarContent
          businessName={businessName}
          onNavigate={() => setMobileOpen(false)}
        />
      </dialog>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-ivory/95 px-5 backdrop-blur-sm lg:justify-end lg:px-8 print:hidden">
          <div className="flex min-w-0 items-center gap-3 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-expanded={mobileOpen}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-border-strong bg-paper px-3 text-sm font-medium text-charcoal"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
              <span>Menu</span>
            </button>
            <span className="truncate font-serif text-xl text-charcoal">{businessName}</span>
          </div>

          <p className="truncate text-sm font-medium text-charcoal">{adminName}</p>
        </header>

        <main id="main-content" className="min-w-0 flex-1 p-5 lg:p-8 print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
