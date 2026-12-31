import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateId, formatRupiah } from "@/lib/domain/orders";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/OrderStatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import type { OrderStatus, PaymentStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Riwayat Pesanan",
};

export const dynamic = "force-dynamic";

export default async function AccountOrdersPage() {
  const { user } = await requireUser("/akun/pesanan");
  const supabase = await createClient();

  const { data: orders, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, total, order_status, created_at, order_items(product_name_snapshot, variant_name_snapshot), payments(payment_status, is_demo)"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="editorial-heading text-3xl sm:text-4xl">Riwayat Pesanan</h1>
        <p className="mt-1.5 text-sm text-muted">
          Daftar seluruh transaksi yang tercatat pada akun Anda.
        </p>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
        >
          Daftar pesanan belum dapat dimuat. Silakan coba kembali.
        </div>
      ) : !orders || orders.length === 0 ? (
        <EmptyState
          title="Belum ada riwayat pesanan"
          description="Pilih paket seserahan atau tema undangan digital untuk membuat pesanan pertama Anda."
          actionLabel="Jelajahi Produk"
          actionHref="/produk"
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const item = Array.isArray(order.order_items) ? order.order_items[0] : null;
            const payment = Array.isArray(order.payments) ? order.payments[0] : null;
            return (
              <article
                key={order.id}
                className="rounded-[10px] border border-border bg-paper p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs text-muted">
                      {order.order_number} · {formatDateId(order.created_at)}
                    </p>
                    <h2 className="editorial-heading mt-1 text-2xl">
                      {item?.product_name_snapshot || "Pesanan Produk"}
                    </h2>
                    {item?.variant_name_snapshot ? (
                      <p className="text-sm text-muted">{item.variant_name_snapshot}</p>
                    ) : null}
                  </div>
                  <p className="shrink-0 text-lg font-semibold text-charcoal">
                    {formatRupiah(Number(order.total))}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <OrderStatusBadge status={order.order_status as OrderStatus} />
                    <PaymentStatusBadge
                      status={(payment?.payment_status ?? "unpaid") as PaymentStatus}
                      isDemo={Boolean(payment?.is_demo)}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {payment?.payment_status === "unpaid" ? (
                      <Link
                        href={`/pembayaran/${encodeURIComponent(order.order_number)}`}
                        className="button-primary text-sm"
                      >
                        Lanjut Pembayaran
                      </Link>
                    ) : null}
                    <Link
                      href={`/akun/pesanan/${encodeURIComponent(order.order_number)}`}
                      className="button-secondary text-sm"
                    >
                      Lihat Detail
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
