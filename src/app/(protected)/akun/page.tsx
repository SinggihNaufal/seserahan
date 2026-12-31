import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { formatDateId, formatRupiah } from "@/lib/domain/orders";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/OrderStatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import type { OrderStatus, PaymentStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Ringkasan Akun",
};

export const dynamic = "force-dynamic";

export default async function AccountDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const params = await searchParams;
  const { user, profile } = await requireUser("/akun");
  const supabase = await createClient();

  const { data: orders } = await supabase
    .from("orders")
    .select("id, order_number, total, order_status, created_at, payments(payment_status, is_demo)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const allOrders = orders ?? [];
  const waitingCount = allOrders.filter((o) => o.order_status === "pending_payment").length;
  const activeCount = allOrders.filter((o) =>
    ["confirmed", "in_progress", "ready"].includes(o.order_status)
  ).length;
  const latest = allOrders.slice(0, 5);

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">Akun Customer</p>
        <h1 className="editorial-heading mt-1 text-3xl sm:text-4xl">
          Halo, {profile.full_name || user.email}
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Pantau pesanan seserahan dan undangan digital Anda dari halaman ini.
        </p>
      </header>

      {params.error === "akses-ditolak" ? (
        <div
          role="alert"
          className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
        >
          Halaman admin hanya dapat diakses oleh akun dengan role admin.
        </div>
      ) : null}

      {params.notice === "kata-sandi-diperbarui" ? (
        <div
          role="status"
          className="rounded-xl border border-success bg-success-bg px-4 py-3 text-sm text-success-ink"
        >
          Kata sandi berhasil diperbarui.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-[10px] border border-border bg-paper p-5">
          <p className="text-xs font-medium text-muted">Total Pesanan</p>
          <p className="mt-2 text-3xl font-semibold text-charcoal">{allOrders.length}</p>
        </div>
        <div className="rounded-[10px] border border-border bg-paper p-5">
          <p className="text-xs font-medium text-muted">Menunggu Pembayaran</p>
          <p className="mt-2 text-3xl font-semibold text-charcoal">{waitingCount}</p>
        </div>
        <div className="rounded-[10px] border border-border bg-paper p-5">
          <p className="text-xs font-medium text-muted">Pesanan Aktif</p>
          <p className="mt-2 text-3xl font-semibold text-charcoal">{activeCount}</p>
        </div>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="editorial-heading text-2xl">Pesanan Terbaru</h2>
          {allOrders.length > 0 ? (
            <Link href="/akun/pesanan" className="text-sm font-medium text-deep-sage hover:underline">
              Lihat semua
            </Link>
          ) : null}
        </div>

        {latest.length === 0 ? (
          <EmptyState
            title="Belum ada pesanan"
            description="Pesanan yang Anda buat dari koleksi seserahan atau undangan digital akan muncul di sini."
            actionLabel="Jelajahi Seserahan"
            actionHref="/produk?kategori=seserahan"
            secondaryLabel="Jelajahi Undangan"
            secondaryHref="/produk?kategori=undangan-digital"
          />
        ) : (
          <div className="space-y-3">
            {latest.map((order) => {
              const payment = Array.isArray(order.payments) ? order.payments[0] : null;
              return (
                <Link
                  key={order.id}
                  href={`/akun/pesanan/${encodeURIComponent(order.order_number)}`}
                  className="flex flex-col gap-3 rounded-[10px] border border-border bg-paper p-4 transition-colors hover:border-sage sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-charcoal">{order.order_number}</p>
                    <p className="mt-0.5 text-xs text-muted">{formatDateId(order.created_at)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <OrderStatusBadge status={order.order_status as OrderStatus} />
                    <PaymentStatusBadge
                      status={(payment?.payment_status ?? "unpaid") as PaymentStatus}
                      isDemo={Boolean(payment?.is_demo)}
                    />
                    <span className="ml-auto font-semibold text-charcoal sm:ml-2">
                      {formatRupiah(Number(order.total))}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
