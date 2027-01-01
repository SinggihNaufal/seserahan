import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CartCheckoutForm } from "@/components/checkout/CartCheckoutForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireUser } from "@/lib/auth/guards";
import { getUserCart } from "@/lib/data/cart";
import { filterSelectedCartItems } from "@/lib/domain/orders";

export const metadata: Metadata = {
  title: "Checkout Keranjang",
};

export const dynamic = "force-dynamic";

export default async function CartCheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ items?: string }>;
}) {
  const params = await searchParams;
  const nextPath = params.items
    ? `/checkout?items=${encodeURIComponent(params.items)}`
    : "/checkout";
  const { user, profile } = await requireUser(nextPath);
  const cart = await getUserCart(user.id);
  const requestedIds = params.items
    ? params.items
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    : null;
  const selectedItems = filterSelectedCartItems(cart.items, requestedIds);

  return (
    <div className="page-container py-6 lg:py-10">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="hover:text-deep-sage">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href="/keranjang" className="hover:text-deep-sage">
          Keranjang
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span aria-current="page" className="font-medium text-charcoal">
          Checkout
        </span>
      </nav>

      <header className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <h1 className="editorial-heading text-[clamp(1.9rem,3.4vw,2.75rem)] leading-[1.1]">
          Konfirmasi &amp; Detail Pesanan
        </h1>
        <ol aria-label="Tahap checkout" className="flex flex-wrap items-center gap-2 text-sm">
          <li className="status-badge bg-deep-sage text-paper">1. Detail Pembeli &amp; Jadwal</li>
          <li aria-hidden="true" className="text-muted">
            &rsaquo;
          </li>
          <li className="status-badge bg-surface-subtle text-charcoal">2. Persetujuan Ketentuan</li>
          <li aria-hidden="true" className="text-muted">
            &rsaquo;
          </li>
          <li className="status-badge bg-surface-subtle text-muted">3. Pembayaran</li>
        </ol>
      </header>

      <div className="mt-6">
        {cart.migrationRequired ? (
          <EmptyState
            title="Migrasi database diperlukan"
            description="Jalankan file supabase/migrations/0004_cart_rental_terms.sql di SQL Editor Supabase sebelum melakukan checkout keranjang."
            actionLabel="Kembali ke Keranjang"
            actionHref="/keranjang"
          />
        ) : cart.items.length === 0 ? (
          <EmptyState
            title="Keranjang masih kosong"
            description="Tambahkan minimal satu produk sebelum melanjutkan ke halaman checkout."
            actionLabel="Pilih Produk"
            actionHref="/produk"
          />
        ) : selectedItems.length === 0 ? (
          <EmptyState
            title="Produk yang dipilih tidak ditemukan"
            description="Kembali ke keranjang dan centang produk yang ingin Anda checkout."
            actionLabel="Kembali ke Keranjang"
            actionHref="/keranjang"
          />
        ) : (
          <CartCheckoutForm
            items={selectedItems}
            selectedItemIds={selectedItems.map((i) => i.id)}
            defaultName={profile.full_name}
            defaultPhone={profile.phone}
            email={user.email || ""}
          />
        )}
      </div>
    </div>
  );
}
