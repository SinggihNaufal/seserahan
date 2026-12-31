import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { syncAutoCompletedOrders } from "@/lib/data/autoComplete";
import { createClient } from "@/lib/supabase/server";
import {
  extractOrderDetailSummary,
  extractOrderServiceLifecycles,
  formatDateId,
  formatRupiah,
  getDigitalDeliveryStatus,
  getOrderServiceScopeFromItems,
  getOrderStatusLabel,
  ORDER_STATUS_LABELS,
} from "@/lib/domain/orders";
import {
  DigitalDeliveryBadge,
  OrderStatusBadge,
  PaymentStatusBadge,
  ReturnStatusBadge,
} from "@/components/ui/OrderStatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import type { OrderStatus, PaymentStatus, ReturnStatus } from "@/types/database";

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
  let rawList: {
    id: string;
    order_number: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    total: number;
    order_status: string;
    rental_start_date?: string | null;
    return_date?: string | null;
    return_status?: string | null;
    damage_fee?: number | null;
    created_at: string;
    updated_at?: string | null;
    order_items?: {
      id?: string;
      quantity?: number;
      product_type_snapshot?: string;
      custom_details?: Record<string, string | number | boolean | null> | null;
    }[] | null;
    payments?: { payment_status?: string; is_demo?: boolean }[] | null;
  }[] = [];

  let query = supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, customer_email, customer_phone, total, order_status, rental_start_date, return_date, return_status, damage_fee, created_at, updated_at, order_items(id, quantity, product_type_snapshot, custom_details), payments(payment_status, is_demo)"
    )
    .order("created_at", { ascending: false });

  if (status && !tipe) query = query.eq("order_status", status);
  if (q) {
    query = query.or(
      `order_number.ilike.%${escapedQ}%,customer_name.ilike.%${escapedQ}%,customer_email.ilike.%${escapedQ}%`
    );
  }
  if (from) query = query.gte("created_at", `${from}T00:00:00`);
  if (to) query = query.lte("created_at", `${to}T23:59:59`);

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
    if (from) fallbackQuery = fallbackQuery.gte("created_at", `${from}T00:00:00`);
    if (to) fallbackQuery = fallbackQuery.lte("created_at", `${to}T23:59:59`);
    const fallbackRes = await fallbackQuery;
    rawList = fallbackRes.data ?? [];
  } else {
    rawList = await syncAutoCompletedOrders(primaryRes.data ?? []);
  }

  const list = rawList.filter((order) => {
    if (migrationWarning) return true;
    const items = Array.isArray(order.order_items) ? order.order_items : [];
    const lifecycles = extractOrderServiceLifecycles(
      order.order_status as OrderStatus,
      items,
      order.updated_at
    );
    if (tipe) {
      if (!lifecycles[tipe]) return false;
      if (status && lifecycles[tipe]!.status !== status) return false;
    } else if (status && order.order_status !== status) {
      return false;
    }
    return true;
  });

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
            { key: "", label: `Semua (${rawList.length})`, href: buildOrderTabHref("") },
            {
              key: "seserahan",
              label: "Hias dan Sewa Seserahan",
              href: buildOrderTabHref("seserahan"),
            },
            {
              key: "undangan_digital",
              label: "Undangan Digital",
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

      {list.length === 0 ? (
        <EmptyState
          title="Tidak ada pesanan ditemukan"
          description="Coba ubah kata kunci pencarian atau rentang tanggal filter."
          actionLabel="Reset Filter"
          actionHref="/admin/pesanan"
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-[18px] border border-border bg-paper md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-ivory text-xs font-semibold text-muted uppercase">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Data Pembeli</th>
                    <th className="px-5 py-3">Total Item</th>
                    <th className="px-5 py-3">
                      {tipe === "undangan_digital"
                        ? "Status Undangan"
                        : tipe === "seserahan"
                          ? "Tgl Kembali"
                          : "Layanan"}
                    </th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {list.map((order) => {
                    const payment = Array.isArray(order.payments) ? order.payments[0] : null;
                    const items = Array.isArray(order.order_items) ? order.order_items : [];
                    const units = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);
                    const detail = extractOrderDetailSummary(
                      items.map((it) => ({
                        quantity: Number(it.quantity || 0),
                        product_type_snapshot:
                          it.product_type_snapshot === "undangan_digital"
                            ? "undangan_digital"
                            : "seserahan",
                        terms_snapshot: "",
                        custom_details: it.custom_details ?? {},
                      }))
                    );
                    const digitalStatus = getDigitalDeliveryStatus(detail.invitationDelivery);
                    const lifecycles = extractOrderServiceLifecycles(
                      order.order_status as OrderStatus,
                      items,
                      order.updated_at
                    );
                    const isMixedRow =
                      !tipe && Boolean(lifecycles.undangan_digital && lifecycles.seserahan);
                    const scope =
                      tipe === "undangan_digital"
                        ? "undangan_digital"
                        : tipe === "seserahan"
                          ? "seserahan"
                          : getOrderServiceScopeFromItems(items);
                    const focusedStatus =
                      tipe === "undangan_digital" && lifecycles.undangan_digital
                        ? lifecycles.undangan_digital.status
                        : tipe === "seserahan" && lifecycles.seserahan
                          ? lifecycles.seserahan.status
                          : (order.order_status as OrderStatus);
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
                          <p className="text-xs text-muted">{order.customer_email}</p>
                          <p className="text-xs text-muted">{order.customer_phone}</p>
                        </td>
                        <td className="px-5 py-3.5 text-muted">
                          {items.length} produk ({units} unit)
                        </td>
                        <td className="px-5 py-3.5">
                          {tipe === "undangan_digital" ? (
                            <DigitalDeliveryBadge status={digitalStatus} />
                          ) : tipe === "seserahan" ? (
                            order.return_date ? (
                              <div className="space-y-1">
                                <p className="text-xs font-medium text-charcoal">
                                  {formatDateId(order.return_date)}
                                </p>
                                <ReturnStatusBadge
                                  status={(order.return_status || "scheduled") as ReturnStatus}
                                />
                              </div>
                            ) : (
                              <ReturnStatusBadge
                                status={(order.return_status || "scheduled") as ReturnStatus}
                              />
                            )
                          ) : (
                            <div className="flex flex-col items-start gap-1.5">
                              {detail.hasDigital ? (
                                <DigitalDeliveryBadge status={digitalStatus} />
                              ) : null}
                              {detail.hasSeserahan ? (
                                order.return_date ? (
                                  <div className="space-y-1">
                                    <p className="text-xs font-medium text-charcoal">
                                      {formatDateId(order.return_date)}
                                    </p>
                                    <ReturnStatusBadge
                                      status={(order.return_status || "scheduled") as ReturnStatus}
                                    />
                                  </div>
                                ) : (
                                  <ReturnStatusBadge
                                    status={(order.return_status || "scheduled") as ReturnStatus}
                                  />
                                )
                              ) : null}
                              {!detail.hasDigital && !detail.hasSeserahan ? (
                                <span className="text-xs text-muted">Belum ditentukan</span>
                              ) : null}
                            </div>
                          )}
                        </td>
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
                              <OrderStatusBadge status={focusedStatus} scope={scope} />
                            )}
                            <PaymentStatusBadge
                              status={(payment?.payment_status ?? "unpaid") as PaymentStatus}
                              isDemo={Boolean(payment?.is_demo)}
                            />
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-charcoal">
                          {formatRupiah(Number(order.total))}
                          {Number(order.damage_fee || 0) > 0 ? (
                            <p className="text-xs font-normal text-danger-ink">
                              Denda: {formatRupiah(Number(order.damage_fee))}
                            </p>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3 md:hidden">
            {list.map((order) => {
              const payment = Array.isArray(order.payments) ? order.payments[0] : null;
              const items = Array.isArray(order.order_items) ? order.order_items : [];
              const detail = extractOrderDetailSummary(
                items.map((it) => ({
                  quantity: Number(it.quantity || 0),
                  product_type_snapshot:
                    it.product_type_snapshot === "undangan_digital"
                      ? "undangan_digital"
                      : "seserahan",
                  terms_snapshot: "",
                  custom_details: it.custom_details ?? {},
                }))
              );
              const digitalStatus = getDigitalDeliveryStatus(detail.invitationDelivery);
              const lifecycles = extractOrderServiceLifecycles(
                order.order_status as OrderStatus,
                items,
                order.updated_at
              );
              const isMixedRow =
                !tipe && Boolean(lifecycles.undangan_digital && lifecycles.seserahan);
              const scope =
                tipe === "undangan_digital"
                  ? "undangan_digital"
                  : tipe === "seserahan"
                    ? "seserahan"
                    : getOrderServiceScopeFromItems(items);
              const focusedStatus =
                tipe === "undangan_digital" && lifecycles.undangan_digital
                  ? lifecycles.undangan_digital.status
                  : tipe === "seserahan" && lifecycles.seserahan
                    ? lifecycles.seserahan.status
                    : (order.order_status as OrderStatus);
              return (
                <Link
                  key={order.id}
                  href={`/admin/pesanan/${order.id}`}
                  className="block space-y-2 rounded-[18px] border border-border bg-paper p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-deep-sage">{order.order_number}</span>
                    <span className="font-semibold text-charcoal">
                      {formatRupiah(Number(order.total))}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-charcoal">
                    {order.customer_name} · {order.customer_phone}
                  </p>
                  {tipe !== "undangan_digital" && detail.hasSeserahan && order.return_date ? (
                    <p className="text-xs text-deep-sage">
                      Kembali: {formatDateId(order.return_date)}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2">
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
                      <OrderStatusBadge status={focusedStatus} scope={scope} />
                    )}
                    <PaymentStatusBadge
                      status={(payment?.payment_status ?? "unpaid") as PaymentStatus}
                      isDemo={Boolean(payment?.is_demo)}
                    />
                    {tipe === "undangan_digital" ? (
                      <DigitalDeliveryBadge status={digitalStatus} />
                    ) : tipe === "seserahan" ? (
                      <ReturnStatusBadge
                        status={(order.return_status || "scheduled") as ReturnStatus}
                      />
                    ) : detail.hasDigital ? (
                      <DigitalDeliveryBadge status={digitalStatus} />
                    ) : null}
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
