import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CartView } from "@/components/cart/CartView";
import { EmptyState } from "@/components/ui/EmptyState";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/OrderStatusBadge";
import { requireUser } from "@/lib/auth/guards";
import { syncAutoCompletedOrders } from "@/lib/data/autoComplete";
import { getUserCart } from "@/lib/data/cart";
import { listRevisionFeeSummaryByOrderIds } from "@/lib/data/invitationRevisions";
import {
  extractOrderServiceLifecycles,
  formatDateId,
  formatRupiah,
  getOrderServiceScopeFromItems,
} from "@/lib/domain/orders";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus, PaymentStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Keranjang Belanja",
};

export const dynamic = "force-dynamic";

export default async function KeranjangPage() {
  const { user } = await requireUser("/keranjang");
  const cart = await getUserCart(user.id);

  let recentOrders: {
    id: string;
    order_number: string;
    total: number;
    order_status: string;
    created_at: string;
    updated_at?: string | null;
    order_items?: {
      id?: string;
      product_name_snapshot?: string;
      product_type_snapshot?: string | null;
      quantity?: number;
      custom_details?: Record<string, string | number | boolean | null> | null;
    }[] | null;
    payments?: { payment_status?: string; is_demo?: boolean }[] | null;
  }[] = [];

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("orders")
      .select(
        "id, order_number, total, order_status, created_at, updated_at, order_items(id, product_name_snapshot, product_type_snapshot, quantity, custom_details), payments(payment_status, is_demo)"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5);
    recentOrders = await syncAutoCompletedOrders(data ?? []);
  }
  const revisionFeesByOrderId =
    recentOrders.length > 0
      ? await listRevisionFeeSummaryByOrderIds(recentOrders.map((o) => o.id))
      : new Map();

  return (
    <div className="page-container py-8 lg:py-14">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="hover:text-deep-sage">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span aria-current="page" className="font-medium text-charcoal">
          Keranjang
        </span>
      </nav>

      <header className="mt-6">
        <p className="eyebrow">Ringkasan Pilihan</p>
        <h1 className="editorial-heading mt-2 text-[clamp(2rem,3.8vw,3rem)] leading-[1.1]">
          Keranjang Belanja
        </h1>
        <p className="mt-2 text-sm text-muted">
          Gabungkan beberapa paket hias dan sewa seserahan dan tema undangan digital dalam satu pesanan.
        </p>
      </header>

      <div className="mt-8 space-y-10">
        {cart.migrationRequired ? (
          <EmptyState
            title="Migrasi database keranjang diperlukan"
            description="Jalankan file supabase/migrations/0004_cart_rental_terms.sql di SQL Editor Supabase untuk mengaktifkan tabel cart_items dan kolom pengembalian."
            actionLabel="Lihat Katalog Produk"
            actionHref="/produk"
          />
        ) : cart.error ? (
          <div
            role="alert"
            className="rounded-[18px] border border-danger bg-danger-bg p-6 text-sm text-danger-ink"
          >
            {cart.error}
          </div>
        ) : cart.items.length === 0 ? (
          recentOrders.length > 0 ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-[14px] border border-border bg-paper px-5 py-4 sm:flex-row sm:items-center">
              <p className="text-sm text-muted">
                Keranjang belanja saat ini kosong. Pesanan yang sudah Anda checkout dapat dilihat di bawah.
              </p>
              <Link href="/produk" className="button-secondary shrink-0">
                Jelajahi Produk
              </Link>
            </div>
          ) : (
            <EmptyState
              title="Keranjang Anda masih kosong"
              description="Tambahkan paket hias dan sewa seserahan atau tema undangan digital dari katalog produk."
              actionLabel="Jelajahi Produk"
              actionHref="/produk"
            />
          )
        ) : (
          <CartView items={cart.items} />
        )}

        {recentOrders.length > 0 ? (
          <section aria-labelledby="recent-orders-heading" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="eyebrow">Sudah Checkout</p>
                <h2 id="recent-orders-heading" className="editorial-heading mt-1 text-2xl">
                  Pesanan Terbaru Anda
                </h2>
              </div>
              <Link
                href="/akun/pesanan"
                className="inline-flex min-h-[40px] items-center text-sm font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
              >
                Lihat semua pesanan
              </Link>
            </div>

            <div className="divide-y divide-border rounded-[14px] border border-border bg-paper">
              {recentOrders.map((order) => {
                const items = Array.isArray(order.order_items) ? order.order_items : [];
                const totalUnits = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);
                const firstName = items[0]?.product_name_snapshot || "Pesanan Produk";
                const productSummary =
                  items.length > 1
                    ? `${firstName} + ${items.length - 1} produk lainnya`
                    : firstName;
                const payment = Array.isArray(order.payments) ? order.payments[0] : null;
                const paymentStatus = (payment?.payment_status ?? "unpaid") as PaymentStatus;
                const scope = getOrderServiceScopeFromItems(items);
                const lifecycles = extractOrderServiceLifecycles(
                  order.order_status as OrderStatus,
                  items,
                  order.updated_at
                );
                const isMixedRow = Boolean(
                  lifecycles.undangan_digital && lifecycles.seserahan
                );

                return (
                  <article
                    key={order.id}
                    className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs text-muted">
                        <span className="font-semibold text-charcoal">{order.order_number}</span> ·{" "}
                        {formatDateId(order.created_at)}
                      </p>
                      <p className="font-medium text-charcoal">
                        {productSummary}{" "}
                        <span className="text-sm font-normal text-muted">
                          ({totalUnits} unit)
                        </span>
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {isMixedRow && lifecycles.undangan_digital && lifecycles.seserahan ? (
                          <>
                            <span className="text-[10px] font-medium text-muted uppercase">
                              Undangan:
                            </span>
                            <OrderStatusBadge
                              status={lifecycles.undangan_digital.status}
                              scope="undangan_digital"
                            />
                            <span className="text-[10px] font-medium text-muted uppercase">
                              Seserahan:
                            </span>
                            <OrderStatusBadge
                              status={lifecycles.seserahan.status}
                              scope="seserahan"
                            />
                          </>
                        ) : (
                          <OrderStatusBadge
                            status={
                              lifecycles.undangan_digital?.status ??
                              lifecycles.seserahan?.status ??
                              (order.order_status as OrderStatus)
                            }
                            scope={scope}
                          />
                        )}
                        <PaymentStatusBadge
                          status={paymentStatus}
                          isDemo={Boolean(payment?.is_demo)}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:shrink-0">
                      <div className="sm:text-right">
                        <p className="text-lg font-semibold tabular-nums text-charcoal">
                          {formatRupiah(
                            Number(order.total) +
                              (revisionFeesByOrderId.get(order.id)?.paidFee ?? 0)
                          )}
                        </p>
                        {(revisionFeesByOrderId.get(order.id)?.paidFee ?? 0) > 0 ? (
                          <p className="text-[11px] tabular-nums text-muted">
                            Termasuk {revisionFeesByOrderId.get(order.id)!.paidCount}x revisi (
                            {formatRupiah(revisionFeesByOrderId.get(order.id)!.paidFee)})
                          </p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {paymentStatus === "unpaid" && order.order_status !== "cancelled" ? (
                          <Link
                            href={`/pembayaran/${encodeURIComponent(order.order_number)}`}
                            className="button-primary text-sm"
                          >
                            Bayar Sekarang
                          </Link>
                        ) : null}
                        <Link
                          href={`/akun/pesanan/${encodeURIComponent(order.order_number)}`}
                          className="button-secondary text-sm"
                        >
                          Detail Pesanan
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
