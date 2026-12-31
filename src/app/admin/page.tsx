import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { syncAutoCompletedOrders } from "@/lib/data/autoComplete";
import { createClient } from "@/lib/supabase/server";
import {
  buildDashboardAudit,
  isPaymentSettled,
  type DashboardOrderInput,
} from "@/lib/domain/analytics";
import {
  extractOrderServiceLifecycles,
  formatDateId,
  formatRupiah,
  getOrderServiceScopeFromItems,
} from "@/lib/domain/orders";
import { AuditCharts } from "@/components/admin/AuditCharts";
import { Sparkline } from "@/components/admin/Sparkline";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/ui/OrderStatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import type { OrderStatus, PaymentStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Admin Dashboard",
};

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requireAdmin("/admin");
  const supabase = await createClient();

  let migrationWarning = false;
  let allOrders: (DashboardOrderInput & {
    order_number: string;
    customer_name: string;
    customer_phone: string;
    return_date?: string | null;
    updated_at?: string | null;
    order_items?: {
      id?: string;
      quantity?: number;
      product_type_snapshot?: string | null;
      custom_details?: Record<string, string | number | boolean | null> | null;
    }[] | null;
    payments?: { payment_status?: string; is_demo?: boolean; amount?: number }[] | null;
  })[] = [];

  const [primaryRes, buyersRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, user_id, order_number, customer_name, customer_email, customer_phone, total, order_status, return_date, created_at, updated_at, order_items(id, quantity, product_type_snapshot, custom_details), payments(payment_status, is_demo, amount)"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "customer"),
  ]);

  if (primaryRes.error && primaryRes.error.message.toLowerCase().includes("return_")) {
    migrationWarning = true;
    const fallbackRes = await supabase
      .from("orders")
      .select(
        "id, user_id, order_number, customer_name, customer_email, customer_phone, total, order_status, created_at, order_items(quantity), payments(payment_status, is_demo, amount)"
      )
      .order("created_at", { ascending: false });
    allOrders = fallbackRes.data ?? [];
  } else {
    allOrders = await syncAutoCompletedOrders(primaryRes.data ?? []);
  }

  const registeredBuyers = buyersRes.count ?? 0;
  const audit = buildDashboardAudit(allOrders, registeredBuyers);

  const waitingCount = allOrders.filter((o) => o.order_status === "pending_payment").length;
  const paidOrders = allOrders.filter((o) => {
    const p = Array.isArray(o.payments) ? o.payments[0] : null;
    return isPaymentSettled(p?.payment_status);
  });
  const paidRevenue = paidOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const recent = allOrders.slice(0, 5);

  const orderSeries = audit.monthlyTrend.map((b) => b.orderCount);
  const unpaidSeries = audit.monthlyTrend.map((b) => b.unpaidCount);
  const buyerSeries = audit.monthlyTrend.map((b) => b.uniqueBuyers);
  const revenueSeries = audit.monthlyTrend.map((b) => b.paidRevenue);

  return (
    <div className="space-y-7">
      {migrationWarning ? (
        <div
          role="alert"
          className="rounded-[14px] border border-warning bg-warning-bg px-5 py-3.5 text-sm text-warning-ink"
        >
          Kolom pengembalian belum tersedia di database. Jalankan migrasi SQL{" "}
          <code>0004_cart_rental_terms.sql</code> dan{" "}
          <code>0005_invitation_preview_and_details.sql</code> di SQL Editor Supabase agar
          audit layanan dan denda aktif penuh.
        </div>
      ) : null}

      <header>
        <h1 className="editorial-heading text-3xl sm:text-4xl">Dashboard</h1>
      </header>

      <section
        aria-label="Metrik pesanan"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Link
          href="/admin/pesanan"
          className="flex items-end justify-between gap-3 rounded-[14px] border border-border bg-paper p-5 transition-colors hover:border-deep-sage"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Total Pesanan</p>
            <p className="mt-1.5 text-3xl font-semibold tabular-nums text-charcoal">
              {allOrders.length}
            </p>
            <p className="mt-1 text-xs text-muted">6 bln terakhir</p>
          </div>
          <Sparkline
            id="kpi-spark-orders"
            values={orderSeries}
            stroke="#58634f"
            width={92}
            height={36}
            ariaLabel="Tren jumlah pesanan 6 bulan terakhir"
          />
        </Link>

        <Link
          href="/admin/pesanan?status=pending_payment"
          className="flex items-end justify-between gap-3 rounded-[14px] border border-border bg-paper p-5 transition-colors hover:border-deep-sage"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Menunggu Bayar</p>
            <p className="mt-1.5 text-3xl font-semibold tabular-nums text-charcoal">
              {waitingCount}
            </p>
            <p className="mt-1 text-xs text-muted">Perlu tindak lanjut</p>
          </div>
          <Sparkline
            id="kpi-spark-unpaid"
            values={unpaidSeries}
            stroke="#c99a92"
            width={92}
            height={36}
            ariaLabel="Tren pesanan belum lunas 6 bulan terakhir"
          />
        </Link>

        <Link
          href="/admin/pengguna"
          className="flex items-end justify-between gap-3 rounded-[14px] border border-border bg-paper p-5 transition-colors hover:border-deep-sage"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Pembeli Terdaftar</p>
            <p className="mt-1.5 text-3xl font-semibold tabular-nums text-charcoal">
              {registeredBuyers}
            </p>
            <p className="mt-1 text-xs text-muted">
              {audit.buyerAudit.orderingBuyers} pernah order
            </p>
          </div>
          <Sparkline
            id="kpi-spark-buyers"
            values={buyerSeries}
            stroke="#87917a"
            width={92}
            height={36}
            ariaLabel="Tren pembeli unik 6 bulan terakhir"
          />
        </Link>

        <Link
          href="/admin/pembayaran?status=lunas"
          className="flex items-end justify-between gap-3 rounded-[14px] border border-border bg-paper p-5 transition-colors hover:border-deep-sage"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Omzet Lunas</p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
              {formatRupiah(paidRevenue)}
            </p>
            <p className="mt-1 text-xs text-muted">{paidOrders.length} lunas</p>
          </div>
          <Sparkline
            id="kpi-spark-revenue"
            values={revenueSeries}
            stroke="#58634f"
            width={80}
            height={36}
            ariaLabel="Tren omzet lunas 6 bulan terakhir"
          />
        </Link>
      </section>

      <AuditCharts audit={audit} />

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="editorial-heading text-2xl">Pesanan Terbaru</h2>
          <Link
            href="/admin/pesanan"
            className="text-sm font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
          >
            Kelola semua pesanan
          </Link>
        </div>

        {recent.length === 0 ? (
          <EmptyState
            title="Belum ada pesanan masuk"
            description="Pesanan yang dibuat oleh customer melalui keranjang checkout akan tampil di sini."
          />
        ) : (
          <>
            <div className="hidden overflow-hidden rounded-[14px] border border-border bg-paper md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-ivory text-xs font-semibold text-muted uppercase">
                    <tr>
                      <th className="px-5 py-3">Order</th>
                      <th className="px-5 py-3">Pembeli</th>
                      <th className="px-5 py-3">Qty</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recent.map((order) => {
                      const payment = Array.isArray(order.payments) ? order.payments[0] : null;
                      const items = Array.isArray(order.order_items) ? order.order_items : [];
                      const units = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);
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
                        <tr key={order.id} className="hover:bg-ivory/60">
                          <td className="px-5 py-3.5 font-medium">
                            <Link
                              href={`/admin/pesanan/${order.id}`}
                              className="text-deep-sage hover:underline"
                            >
                              {order.order_number}
                            </Link>
                            <p className="text-xs text-muted">{formatDateId(order.created_at)}</p>
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-charcoal">{order.customer_name}</p>
                            <p className="text-xs text-muted">
                              {order.customer_phone} · {order.customer_email}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-muted">{units} unit</td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-col items-start gap-1">
                              {isMixedRow && lifecycles.undangan_digital && lifecycles.seserahan ? (
                                <>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[10px] font-medium text-muted uppercase">
                                      Undangan:
                                    </span>
                                    <OrderStatusBadge
                                      status={lifecycles.undangan_digital.status}
                                      scope="undangan_digital"
                                    />
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[10px] font-medium text-muted uppercase">
                                      Seserahan:
                                    </span>
                                    <OrderStatusBadge
                                      status={lifecycles.seserahan.status}
                                      scope="seserahan"
                                    />
                                  </div>
                                </>
                              ) : (
                                <OrderStatusBadge
                                  status={order.order_status as OrderStatus}
                                  scope={scope}
                                />
                              )}
                              <PaymentStatusBadge
                                status={(payment?.payment_status ?? "unpaid") as PaymentStatus}
                                isDemo={Boolean(payment?.is_demo)}
                              />
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-charcoal">
                            {formatRupiah(Number(order.total))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-3 md:hidden">
              {recent.map((order) => {
                const payment = Array.isArray(order.payments) ? order.payments[0] : null;
                const items = Array.isArray(order.order_items) ? order.order_items : [];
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
                  <Link
                    key={order.id}
                    href={`/admin/pesanan/${order.id}`}
                    className="block space-y-2 rounded-[14px] border border-border bg-paper p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-deep-sage">{order.order_number}</span>
                      <span className="font-semibold tabular-nums text-charcoal">
                        {formatRupiah(Number(order.total))}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-charcoal">{order.customer_name}</p>
                    <p className="text-xs text-muted">{order.customer_phone}</p>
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
                          status={order.order_status as OrderStatus}
                          scope={scope}
                        />
                      )}
                      <PaymentStatusBadge
                        status={(payment?.payment_status ?? "unpaid") as PaymentStatus}
                        isDemo={Boolean(payment?.is_demo)}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
