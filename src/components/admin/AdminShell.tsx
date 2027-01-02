"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  CreditCard,
  History,
  Images,
  LayoutDashboard,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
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
    label: "Website",
    items: [
      { label: "Produk", href: "/admin/produk", icon: Package },
      { label: "Galeri", href: "/admin/galeri", icon: Images },
    ],
  },
  {
    label: "Transaksi",
    items: [
      { label: "Pesanan", href: "/admin/pesanan", icon: ClipboardList },
      { label: "Revisi", href: "/admin/revisi", icon: RefreshCw },
      { label: "Pembayaran", href: "/admin/pembayaran", icon: CreditCard },
    ],
  },
  {
    label: "Sistem",
    items: [
      { label: "Pembeli", href: "/admin/pengguna", icon: Users },
      { label: "Log", href: "/admin/log-aktivitas", icon: History },
      { label: "Profil", href: "/admin/profil", icon: UserCog },
    ],
  },
];

function SidebarContent({
  businessName,
  collapsed = false,
  onNavigate,
}: {
  businessName: string;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const initial = (businessName.trim()[0] || "S").toUpperCase();

  return (
    <div className="flex h-full flex-col bg-paper text-charcoal">
      <div className="flex h-16 items-center overflow-hidden border-b border-border px-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ivory font-serif text-xl font-medium text-deep-sage">
          {initial}
        </div>
        <div
          className={`min-w-0 overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[160px] opacity-100"
          }`}
        >
          <p className="truncate font-serif text-xl leading-none font-medium text-charcoal">
            {businessName}
          </p>
          <p className="mt-1 text-[11px] text-muted">Admin Studio</p>
        </div>
      </div>

      <nav aria-label="Navigasi admin" className="flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-3">
          {GROUPS.map((group) => (
            <div key={group.label}>
              <p
                aria-hidden={collapsed}
                className={`overflow-hidden px-3 text-[11px] font-semibold tracking-[0.12em] whitespace-nowrap text-muted uppercase transition-[max-height,opacity,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  collapsed ? "mb-0 max-h-0 opacity-0" : "mb-1.5 max-h-5 opacity-100"
                }`}
              >
                {group.label}
              </p>
              <ul className="space-y-1">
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
                        title={collapsed ? item.label : undefined}
                        aria-label={collapsed ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-[44px] items-center rounded-xl px-4 text-sm font-medium transition-colors duration-150 lg:min-h-[42px] ${
                          active
                            ? "bg-deep-sage text-paper"
                            : "text-charcoal/80 hover:bg-ivory hover:text-charcoal"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span
                          className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[140px] opacity-100"
                          }`}
                        >
                          {item.label}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      <div className="space-y-1 border-t border-border p-3">
        <Link
          href="/"
          onClick={onNavigate}
          title={collapsed ? "Website" : undefined}
          aria-label={collapsed ? "Lihat Website" : undefined}
          className="flex min-h-[42px] items-center rounded-xl px-4 text-sm font-medium text-charcoal/80 transition-colors hover:bg-ivory hover:text-charcoal"
        >
          <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span
            className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[140px] opacity-100"
            }`}
          >
            Website
          </span>
        </Link>
        <LogoutButton
          title={collapsed ? "Keluar" : undefined}
          ariaLabel={collapsed ? "Keluar" : undefined}
          className={`flex min-h-[42px] w-full items-center rounded-xl px-4 text-sm font-medium text-danger-ink transition-colors hover:bg-danger-bg/60 [&>span]:overflow-hidden [&>span]:whitespace-nowrap [&>span]:transition-[max-width,opacity,margin] [&>span]:duration-300 [&>span]:ease-[cubic-bezier(0.22,1,0.36,1)] ${
            collapsed
              ? "[&>span]:ml-0 [&>span]:max-w-0 [&>span]:opacity-0"
              : "[&>span]:ml-3 [&>span]:max-w-[140px] [&>span]:opacity-100"
          }`}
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
  const [collapsed, setCollapsed] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  function closeMobile() {
    setMobileOpen(false);
    requestAnimationFrame(() => {
      if (menuTriggerRef.current?.isConnected) {
        menuTriggerRef.current.focus();
      }
    });
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (mobileOpen && !dialog.open) dialog.showModal();
    if (!mobileOpen && dialog.open) dialog.close();
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-ivory lg:flex print:block print:bg-white">
      <aside
        className={`hidden shrink-0 overflow-hidden border-r border-border bg-paper transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-0 lg:block lg:h-screen print:hidden ${
          collapsed ? "w-[72px]" : "w-[232px]"
        }`}
      >
        <SidebarContent businessName={businessName} collapsed={collapsed} />
      </aside>

      {mobileOpen ? (
        <dialog
          ref={dialogRef}
          aria-label="Menu navigasi admin"
          onCancel={(e) => {
            e.preventDefault();
            closeMobile();
          }}
          onClick={(e) => {
            if (e.target === dialogRef.current) closeMobile();
          }}
          className="m-0 flex h-dvh max-h-dvh w-[min(85vw,264px)] flex-col bg-paper p-0 text-charcoal shadow-2xl lg:hidden"
        >
          <div className="flex shrink-0 items-center justify-end border-b border-border px-3 py-2">
            <button
              type="button"
              onClick={closeMobile}
              aria-label="Tutup menu admin"
              className="flex h-11 w-11 items-center justify-center rounded-full text-charcoal hover:bg-ivory"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <SidebarContent businessName={businessName} onNavigate={closeMobile} />
          </div>
        </dialog>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-ivory px-5 lg:px-8 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              ref={menuTriggerRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-expanded={mobileOpen}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-button-secondary-border bg-button-secondary px-3 text-sm font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
              <span>Menu</span>
            </button>
            <span className="truncate font-serif text-xl text-charcoal lg:hidden">
              {businessName}
            </span>

            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? "Perbesar sidebar" : "Perkecil sidebar"}
              title={collapsed ? "Perbesar sidebar" : "Perkecil sidebar"}
              className="hidden h-9 w-9 items-center justify-center rounded-lg border border-button-secondary-border bg-button-secondary text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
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
