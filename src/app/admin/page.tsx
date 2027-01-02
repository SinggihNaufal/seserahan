import type { Metadata } from "next";
import Link from "next/link";
import {
  AdminOrdersTable,
  buildAdminOrderRowData,
} from "@/components/admin/AdminOrdersTable";
import { AuditCharts } from "@/components/admin/AuditCharts";
import { Sparkline } from "@/components/admin/Sparkline";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireAdmin } from "@/lib/auth/guards";
import { syncAutoCompletedOrders } from "@/lib/data/autoComplete";
import { listPaidExtraRevisionInvoices } from "@/lib/data/invitationRevisions";
import {
  buildDashboardAudit,
  isPaymentSettled,
  type DashboardOrderInput,
} from "@/lib/domain/analytics";
import { formatRupiah } from "@/lib/domain/orders";
import { createClient } from "@/lib/supabase/server";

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
    return_status?: string | null;
    damage_fee?: number | null;
    updated_at?: string | null;
    order_items?: {
      id?: string;
      quantity?: number;
      product_type_snapshot?: string | null;
      custom_details?: Record<string, string | number | boolean | null> | null;
    }[] | null;
    payments?: { payment_status?: string; is_demo?: boolean; amount?: number }[] | null;
  })[] = [];

  const [primaryRes, buyersRes, revisionInvoicesRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, user_id, order_number, customer_name, customer_email, customer_phone, total, order_status, return_date, return_status, damage_fee, created_at, updated_at, order_items(id, quantity, product_type_snapshot, custom_details), payments(payment_status, is_demo, amount)"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "customer"),
    listPaidExtraRevisionInvoices(),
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
  const paidRevisionInvoices = revisionInvoicesRes.invoices.filter(
    (inv) => inv.orderStatus !== "cancelled" && isPaymentSettled(inv.payment_status)
  );
  const revisionFeeByOrderId = new Map<string, { fee: number; count: number }>();
  for (const inv of paidRevisionInvoices) {
    const prev = revisionFeeByOrderId.get(inv.orderId) ?? { fee: 0, count: 0 };
    prev.fee += Number(inv.amount || 0);
    prev.count += 1;
    revisionFeeByOrderId.set(inv.orderId, prev);
  }
  const audit = buildDashboardAudit(
    allOrders,
    registeredBuyers,
    new Date(),
    paidRevisionInvoices.map((inv) => ({
      amount: Number(inv.amount || 0),
      paidAt: inv.paid_at || inv.created_at,
      orderStatus: inv.orderStatus,
    }))
  );

  const waitingCount = allOrders.filter(
    (o) => o.order_status === "pending_payment" || o.order_status === "payment_submitted"
  ).length;
  const paidOrders = allOrders.filter((o) => {
    if (o.order_status === "cancelled") return false;
    const p = Array.isArray(o.payments) ? o.payments[0] : null;
    return isPaymentSettled(p?.payment_status);
  });
  const paidRevisionRevenue = paidRevisionInvoices.reduce(
    (sum, inv) => sum + Number(inv.amount || 0),
    0
  );
  const paidRevenue =
    paidOrders.reduce((sum, o) => sum + Number(o.total || 0), 0) + paidRevisionRevenue;
  const recentRows = allOrders.slice(0, 5).map((o) => {
    const rev = revisionFeeByOrderId.get(o.id);
    return buildAdminOrderRowData({
      ...o,
      revision_fee: rev?.fee ?? 0,
      revision_fee_count: rev?.count ?? 0,
    });
  });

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
            <p className="mt-1 text-xs text-muted">Semua periode</p>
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
            <p className="mt-1 text-xs text-muted">
              {paidOrders.length} pesanan lunas
              {paidRevisionInvoices.length > 0
                ? ` · ${paidRevisionInvoices.length} revisi`
                : ""}
            </p>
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

        {recentRows.length === 0 ? (
          <EmptyState
            title="Belum ada pesanan masuk"
            description="Pesanan yang dibuat oleh customer melalui keranjang checkout akan tampil di sini."
          />
        ) : (
          <AdminOrdersTable rows={recentRows} />
        )}
      </section>
    </div>
  );
}
