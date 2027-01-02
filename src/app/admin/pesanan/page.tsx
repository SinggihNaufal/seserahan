import type { Metadata } from "next";
import Link from "next/link";
import { AdminFilterControls } from "@/components/admin/AdminFilterControls";
import {
  AdminOrdersTable,
  buildAdminOrderRowData,
  type AdminRawOrderRow,
} from "@/components/admin/AdminOrdersTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireAdmin } from "@/lib/auth/guards";
import { syncAutoCompletedOrders } from "@/lib/data/autoComplete";
import { listRevisionFeeSummaryByOrderIds } from "@/lib/data/invitationRevisions";
import { buildOrdersSummaryMetrics } from "@/lib/domain/analytics";
import { getOrderStatusLabel, ORDER_STATUS_LABELS } from "@/lib/domain/orders";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Kelola Pesanan",
};

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; tipe?: string; from?: string; to?: string }>;
}) {
  await requireAdmin("/admin/pesanan");
  const params = await searchParams;
  const q = params.q?.trim() || "";
  const status = params.status || "";
  const tipe =
    params.tipe === "seserahan" || params.tipe === "undangan_digital" ? params.tipe : "";
  const from = params.from || "";
  const to = params.to || "";

  const supabase = await createClient();
  let migrationWarning = false;

  const escapedQ = q.replace(/[%_,]/g, "");
  let rawList: AdminRawOrderRow[] = [];

  let query = supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, customer_email, customer_phone, total, order_status, rental_start_date, return_date, return_status, damage_fee, created_at, updated_at, order_items(id, product_name_snapshot, quantity, line_total, product_type_snapshot, custom_details), payments(payment_status, is_demo)"
    )
    .order("created_at", { ascending: false });

  if (q) {
    query = query.or(
      `order_number.ilike.%${escapedQ}%,customer_name.ilike.%${escapedQ}%,customer_email.ilike.%${escapedQ}%`
    );
  }
  if (from) query = query.gte("created_at", `${from}T00:00:00+07:00`);
  if (to) query = query.lte("created_at", `${to}T23:59:59+07:00`);

  const [primaryRes, revisionFeeMap] = await Promise.all([
    query,
    listRevisionFeeSummaryByOrderIds(),
  ]);

  let loadError = false;
  if (primaryRes.error && primaryRes.error.message.toLowerCase().includes("return_")) {
    migrationWarning = true;
    let fallbackQuery = supabase
      .from("orders")
      .select(
        "id, order_number, customer_name, customer_email, customer_phone, total, order_status, created_at, order_items(product_name_snapshot, quantity, line_total), payments(payment_status, is_demo)"
      )
      .order("created_at", { ascending: false });

    if (status) fallbackQuery = fallbackQuery.eq("order_status", status);
    if (q) {
      fallbackQuery = fallbackQuery.or(
        `order_number.ilike.%${escapedQ}%,customer_name.ilike.%${escapedQ}%,customer_email.ilike.%${escapedQ}%`
      );
    }
    if (from) fallbackQuery = fallbackQuery.gte("created_at", `${from}T00:00:00+07:00`);
    if (to) fallbackQuery = fallbackQuery.lte("created_at", `${to}T23:59:59+07:00`);
    const fallbackRes = await fallbackQuery;
    if (fallbackRes.error) {
      loadError = true;
      rawList = [];
    } else {
      rawList = fallbackRes.data ?? [];
    }
  } else if (primaryRes.error) {
    loadError = true;
    rawList = [];
  } else {
    rawList = await syncAutoCompletedOrders(primaryRes.data ?? []);
  }

  const allRows = rawList.map((raw) => {
    const fee = revisionFeeMap.get(raw.id);
    return buildAdminOrderRowData({
      ...raw,
      revision_fee: fee?.paidFee ?? 0,
      revision_fee_count: fee?.paidCount ?? 0,
    });
  });
  const statusMatchedAll = migrationWarning || !status
    ? allRows
    : allRows.filter((row) => {
        const matchesOverall = row.order.order_status === status;
        const matchesDigital = row.digitalServiceStatus === status;
        const matchesSeserahan = row.seserahanServiceStatus === status;
        return matchesOverall || matchesDigital || matchesSeserahan;
      });
  const seserahanRowsForTab = migrationWarning || !status
    ? allRows.filter((row) => row.hasSeserahan)
    : allRows.filter((row) => row.hasSeserahan && row.seserahanServiceStatus === status);
  const digitalRowsForTab = migrationWarning || !status
    ? allRows.filter((row) => row.hasDigital)
    : allRows.filter((row) => row.hasDigital && row.digitalServiceStatus === status);

  const seserahanCount = seserahanRowsForTab.length;
  const digitalCount = digitalRowsForTab.length;

  const rows = migrationWarning
    ? allRows
    : tipe === "undangan_digital"
      ? digitalRowsForTab
      : tipe === "seserahan"
        ? seserahanRowsForTab
        : statusMatchedAll;

  const summary = buildOrdersSummaryMetrics(
    rows.map((row) => ({
      orderStatus: row.order.order_status,
      digitalServiceStatus: row.digitalServiceStatus,
      seserahanServiceStatus: row.seserahanServiceStatus,
      paymentStatus: row.paymentStatus,
      orderTotal: Number(row.order.total || 0),
      revisionFee: row.revisionFee,
      items: Array.isArray(row.order.order_items) ? row.order.order_items : [],
    })),
    tipe
  );

  function buildOrderTabHref(nextTipe: string) {
    const p = new URLSearchParams();
    if (nextTipe) p.set("tipe", nextTipe);
    if (q) p.set("q", q);
    if (status) p.set("status", status);
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    const qs = p.toString();
    return qs ? `/admin/pesanan?${qs}` : "/admin/pesanan";
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="editorial-heading text-3xl sm:text-4xl">Pesanan</h1>
      </header>

      <section
        aria-label="Ringkasan pesanan"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Produk Terlaris</p>
          <p
            title={summary.topProduct?.name || "Belum ada penjualan"}
            className="mt-1.5 truncate font-serif text-xl font-medium text-charcoal"
          >
            {summary.topProduct ? summary.topProduct.name : "Belum ada"}
          </p>
          <p className="mt-1 text-xs tabular-nums text-muted">
            {summary.topProduct
              ? `${summary.topProduct.units} unit terjual · ${summary.topProduct.orderCount} pesanan`
              : "Belum ada penjualan aktif"}
          </p>
        </div>

        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Sedang Berjalan</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
            {summary.inProgressCount}
          </p>
          <p className="mt-1 text-xs tabular-nums text-muted">
            {summary.waitingPaymentCount} menunggu bayar · {summary.readyConfirmCount} tunggu konfirmasi
          </p>
        </div>

        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Pesanan Selesai</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
            {summary.completedCount}
          </p>
          <p className="mt-1 text-xs tabular-nums text-muted">
            {summary.completionRatePercent}% dari aktif
            {summary.cancelledCount > 0 ? ` · ${summary.cancelledCount} batal` : ""}
          </p>
        </div>

        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Unit Terjual</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
            {summary.totalUnits} unit
          </p>
          <p className="mt-1 text-xs tabular-nums text-muted">
            {summary.digitalUnits} undangan digital · {summary.seserahanUnits} hias &amp; sewa
          </p>
        </div>
      </section>

      {migrationWarning ? (
        <div
          role="alert"
          className="rounded-[18px] border border-warning bg-warning-bg px-5 py-3.5 text-sm text-warning-ink"
        >
          Filter kategori dan jadwal pengembalian membutuhkan migrasi SQL{" "}
          <code>0004_cart_rental_terms.sql</code> di Supabase.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-4 border-b border-border">
        <nav aria-label="Filter kategori pesanan" className="flex flex-wrap items-center gap-x-6 gap-y-1">
          {[
            { key: "", label: `Semua (${statusMatchedAll.length})`, href: buildOrderTabHref("") },
            {
              key: "seserahan",
              label: `Hias dan Sewa Seserahan (${seserahanCount})`,
              href: buildOrderTabHref("seserahan"),
            },
            {
              key: "undangan_digital",
              label: `Undangan Digital (${digitalCount})`,
              href: buildOrderTabHref("undangan_digital"),
            },
          ].map((tab) => {
            const active = tipe === tab.key;
            return (
              <Link
                key={tab.key || "all"}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center border-b-2 text-[11px] font-medium tracking-[0.14em] whitespace-nowrap uppercase transition-colors ${
                  active
                    ? "border-deep-sage text-deep-sage"
                    : "border-transparent text-muted hover:text-charcoal"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2.5">
        <AdminFilterControls
          action="/admin/pesanan"
          hiddenFields={tipe ? [{ name: "tipe", value: tipe }] : []}
          searchLabel="Cari order / nama / email"
          searchPlaceholder="Cari order / nama..."
          searchValue={q}
          popoverLabel="Filter pesanan"
          activeCount={(status ? 1 : 0) + (from ? 1 : 0) + (to ? 1 : 0)}
          resetHref={tipe ? `/admin/pesanan?tipe=${tipe}` : "/admin/pesanan"}
          fields={[
            {
              name: "status",
              label: "Status",
              type: "select",
              defaultValue: status,
              options: [
                { value: "", label: "Semua status" },
                ...(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((key) => ({
                  value: key,
                  label: getOrderStatusLabel(key, tipe || undefined),
                })),
              ],
            },
            {
              name: "from",
              label: "Dari tanggal",
              type: "date",
              defaultValue: from,
            },
            {
              name: "to",
              label: "Sampai tanggal",
              type: "date",
              defaultValue: to,
            },
          ]}
        />

        {status || from || to ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-ivory px-4 py-2 text-xs">
            <p className="text-charcoal">
              Filter aktif:
              {status ? (
                <strong className="ml-1 text-deep-sage">
                  {getOrderStatusLabel(status as OrderStatus, tipe || undefined)}
                </strong>
              ) : null}
              {from ? <span className="ml-1 text-muted">· sejak {from}</span> : null}
              {to ? <span className="ml-1 text-muted">· sampai {to}</span> : null}
            </p>
            <Link
              href={tipe ? `/admin/pesanan?tipe=${tipe}` : "/admin/pesanan"}
              className="font-medium text-muted underline underline-offset-4 hover:text-charcoal"
            >
              Hapus filter
            </Link>
          </div>
        ) : null}
      </div>

      {loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
        >
          Gagal memuat daftar pesanan dari database. Silakan muat ulang halaman.
        </div>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          title="Tidak ada pesanan ditemukan"
          description="Coba ubah kata kunci pencarian atau rentang tanggal filter."
          actionLabel="Reset Filter"
          actionHref="/admin/pesanan"
        />
      ) : (
        <AdminOrdersTable rows={rows} tipe={tipe} />
      )}
    </div>
  );
}
