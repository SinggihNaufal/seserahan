import type { Metadata } from "next";
import Link from "next/link";
import {
  AdminOrdersTable,
  buildAdminOrderRowData,
  type AdminRawOrderRow,
} from "@/components/admin/AdminOrdersTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireAdmin } from "@/lib/auth/guards";
import { syncAutoCompletedOrders } from "@/lib/data/autoComplete";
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
      "id, order_number, customer_name, customer_email, customer_phone, total, order_status, rental_start_date, return_date, return_status, damage_fee, created_at, updated_at, order_items(id, quantity, product_type_snapshot, custom_details), payments(payment_status, is_demo)"
    )
    .order("created_at", { ascending: false });

  if (q) {
    query = query.or(
      `order_number.ilike.%${escapedQ}%,customer_name.ilike.%${escapedQ}%,customer_email.ilike.%${escapedQ}%`
    );
  }
  if (from) query = query.gte("created_at", `${from}T00:00:00+07:00`);
  if (to) query = query.lte("created_at", `${to}T23:59:59+07:00`);

  const primaryRes = await query;

  if (primaryRes.error && primaryRes.error.message.toLowerCase().includes("return_")) {
    migrationWarning = true;
    let fallbackQuery = supabase
      .from("orders")
      .select(
        "id, order_number, customer_name, customer_email, customer_phone, total, order_status, created_at, order_items(quantity), payments(payment_status, is_demo)"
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
    rawList = fallbackRes.data ?? [];
  } else {
    rawList = await syncAutoCompletedOrders(primaryRes.data ?? []);
  }

  const allRows = rawList.map(buildAdminOrderRowData);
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

      <form
        method="get"
        action="/admin/pesanan"
        className="grid grid-cols-1 gap-3 rounded-[18px] border border-border bg-paper p-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto] lg:items-end"
      >
        {tipe ? <input type="hidden" name="tipe" value={tipe} /> : null}
        <div>
          <label htmlFor="ord-q" className="mb-1 block text-xs font-medium text-charcoal">
            Cari order / nama / email
          </label>
          <input
            id="ord-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="WA-... atau nama pembeli"
            className="form-field"
          />
        </div>
        <div>
          <label htmlFor="ord-status" className="mb-1 block text-xs font-medium text-charcoal">
            Status
          </label>
          <select id="ord-status" name="status" defaultValue={status} className="form-field">
            <option value="">Semua status</option>
            {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((key) => (
              <option key={key} value={key}>
                {getOrderStatusLabel(key, tipe || undefined)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ord-from" className="mb-1 block text-xs font-medium text-charcoal">
            Dari tanggal
          </label>
          <input id="ord-from" name="from" type="date" defaultValue={from} className="form-field" />
        </div>
        <div>
          <label htmlFor="ord-to" className="mb-1 block text-xs font-medium text-charcoal">
            Sampai tanggal
          </label>
          <input id="ord-to" name="to" type="date" defaultValue={to} className="form-field" />
        </div>
        <button type="submit" className="button-primary">
          Terapkan
        </button>
      </form>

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
