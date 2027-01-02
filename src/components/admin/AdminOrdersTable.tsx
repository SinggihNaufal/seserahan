import Link from "next/link";
import {
  extractOrderDetailSummary,
  extractOrderServiceLifecycles,
  formatRupiah,
  getDigitalDeliveryStatus,
  RETURN_STATUS_LABELS,
} from "@/lib/domain/orders";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/ui/OrderStatusBadge";
import type { OrderStatus, PaymentStatus, ReturnStatus } from "@/types/database";

const shortDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function formatShortDate(value: string | null | undefined): string {
  if (!value) return "Belum ditentukan";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return "Tanggal tidak valid";
  return shortDateFormatter.format(date);
}

function getReturnToneClass(status: ReturnStatus): string {
  if (status === "late" || status === "damaged") return "text-danger-ink";
  if (status === "returned") return "text-success-ink";
  return "text-muted";
}

function getDigitalShortLabel(label: string): string {
  if (label === "Link Website Siap") return "Link siap";
  if (label === "Permintaan Revisi") return "Ada revisi";
  return "Menunggu link";
}

export interface AdminRawOrderRow {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email?: string | null;
  customer_phone: string;
  total: number;
  order_status: string;
  rental_start_date?: string | null;
  return_date?: string | null;
  return_status?: string | null;
  damage_fee?: number | null;
  revision_fee?: number | null;
  revision_fee_count?: number | null;
  created_at: string;
  updated_at?: string | null;
  order_items?:
    | {
        id?: string;
        product_name_snapshot?: string | null;
        quantity?: number;
        line_total?: number | null;
        product_type_snapshot?: string | null;
        custom_details?: Record<string, string | number | boolean | null> | null;
      }[]
    | null;
  payments?: { payment_status?: string; is_demo?: boolean }[] | null;
}

export function buildAdminOrderRowData(order: AdminRawOrderRow) {
  const payment = Array.isArray(order.payments) ? order.payments[0] : null;
  const items = Array.isArray(order.order_items) ? order.order_items : [];
  const units = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);
  const detail = extractOrderDetailSummary(
    items.map((it) => ({
      quantity: Number(it.quantity || 0),
      product_type_snapshot:
        it.product_type_snapshot === "undangan_digital" ? "undangan_digital" : "seserahan",
      terms_snapshot: "",
      custom_details: it.custom_details ?? {},
    }))
  );
  const lifecycles = extractOrderServiceLifecycles(
    order.order_status as OrderStatus,
    items,
    order.updated_at
  );
  const digitalServiceStatus = lifecycles.undangan_digital?.status ?? null;
  const seserahanServiceStatus = lifecycles.seserahan?.status ?? null;
  const digitalStatus = getDigitalDeliveryStatus(detail.invitationDelivery);
  const returnStatus = (order.return_status || "scheduled") as ReturnStatus;
  const paymentStatus = (payment?.payment_status ?? "unpaid") as PaymentStatus;
  const paymentIsDemo = Boolean(payment?.is_demo);

  let digitalNote = getDigitalShortLabel(digitalStatus.label);
  let digitalTextClass =
    digitalStatus.tone === "success" ? "text-success-ink" : "text-warning-ink";
  let digitalDotClass = digitalStatus.tone === "success" ? "bg-success" : "bg-warning";

  if (digitalServiceStatus === "completed") {
    digitalNote = detail.invitationDelivery.liveUrl ? "Selesai · Link aktif" : "Selesai";
    digitalTextClass = "text-success-ink";
    digitalDotClass = "bg-success";
  } else if (digitalServiceStatus === "cancelled") {
    digitalNote = "Dibatalkan";
    digitalTextClass = "text-danger-ink";
    digitalDotClass = "bg-danger";
  }

  const seserahanCancelled = seserahanServiceStatus === "cancelled";
  const seserahanNote = seserahanCancelled
    ? "Dibatalkan"
    : `${order.return_date ? `Kembali ${formatShortDate(order.return_date)} · ` : ""}${RETURN_STATUS_LABELS[returnStatus]}`;
  const seserahanTextClass = seserahanCancelled
    ? "text-danger-ink"
    : getReturnToneClass(returnStatus);

  return {
    order,
    productCount: items.length,
    units,
    hasDigital: Boolean(lifecycles.undangan_digital),
    hasSeserahan: Boolean(lifecycles.seserahan),
    digitalServiceStatus,
    seserahanServiceStatus,
    digitalNote,
    digitalTextClass,
    digitalDotClass,
    seserahanNote,
    seserahanTextClass,
    paymentStatus,
    paymentIsDemo,
    damageFee: Number(order.damage_fee || 0),
    revisionFee: Math.max(0, Number(order.revision_fee || 0)),
    revisionFeeCount: Math.max(0, Number(order.revision_fee_count || 0)),
    grandTotal: Number(order.total || 0) + Math.max(0, Number(order.revision_fee || 0)),
    singleStatus:
      digitalServiceStatus ?? seserahanServiceStatus ?? (order.order_status as OrderStatus),
  };
}

export type AdminOrderRowData = ReturnType<typeof buildAdminOrderRowData>;

export function AdminOrdersTable({
  rows,
  tipe = "",
}: {
  rows: AdminOrderRowData[];
  tipe?: "" | "seserahan" | "undangan_digital";
}) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-[14px] border border-border bg-paper xl:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-ivory text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Data Pembeli</th>
                <th className="px-4 py-3">Total Item</th>
                <th className="px-4 py-3">Layanan</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => {
                const showDigital =
                  tipe === "undangan_digital" || (!tipe && row.hasDigital);
                const showSeserahan =
                  tipe === "seserahan" || (!tipe && row.hasSeserahan);

                return (
                  <tr key={row.order.id} className="align-top transition-colors hover:bg-ivory/60">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <Link
                        href={`/admin/pesanan/${row.order.id}`}
                        className="font-semibold text-deep-sage hover:underline"
                      >
                        {row.order.order_number}
                      </Link>
                      <p className="mt-0.5 text-xs tabular-nums text-muted">
                        {formatShortDate(row.order.created_at)}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="font-medium text-charcoal">{row.order.customer_name}</p>
                      <p className="mt-0.5 text-xs tabular-nums text-muted">
                        {row.order.customer_phone}
                      </p>
                      {row.order.customer_email ? (
                        <p
                          title={row.order.customer_email}
                          className="max-w-[200px] truncate text-xs text-muted"
                        >
                          {row.order.customer_email}
                        </p>
                      ) : null}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                      <p className="font-medium text-charcoal">{row.productCount} produk</p>
                      <p className="mt-0.5 text-xs text-muted">{row.units} unit</p>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="space-y-2 text-xs">
                        {showDigital ? (
                          <div>
                            <p className="font-medium text-charcoal">Undangan Digital</p>
                            <p className={`mt-0.5 flex items-center gap-1.5 ${row.digitalTextClass}`}>
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${row.digitalDotClass}`}
                              />
                              <span>{row.digitalNote}</span>
                            </p>
                          </div>
                        ) : null}

                        {showSeserahan ? (
                          <div>
                            <p className="font-medium text-charcoal">Hias &amp; Sewa</p>
                            <p className={`mt-0.5 ${row.seserahanTextClass}`}>
                              {row.seserahanNote}
                            </p>
                          </div>
                        ) : null}

                        {!showDigital && !showSeserahan ? (
                          <span className="text-muted">Belum ditentukan</span>
                        ) : null}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      {tipe === "undangan_digital" && row.digitalServiceStatus ? (
                        <OrderStatusBadge
                          status={row.digitalServiceStatus}
                          scope="undangan_digital"
                        />
                      ) : tipe === "seserahan" && row.seserahanServiceStatus ? (
                        <OrderStatusBadge
                          status={row.seserahanServiceStatus}
                          scope="seserahan"
                        />
                      ) : row.hasDigital || row.hasSeserahan ? (
                        <div className="grid grid-cols-[68px_auto] items-center justify-start gap-x-2 gap-y-1.5">
                          {row.digitalServiceStatus ? (
                            <>
                              <span className="text-[10px] font-medium tracking-[0.04em] text-muted uppercase">
                                Undangan
                              </span>
                              <div>
                                <OrderStatusBadge
                                  status={row.digitalServiceStatus}
                                  scope="undangan_digital"
                                />
                              </div>
                            </>
                          ) : null}
                          {row.seserahanServiceStatus ? (
                            <>
                              <span className="text-[10px] font-medium tracking-[0.04em] text-muted uppercase">
                                Seserahan
                              </span>
                              <div>
                                <OrderStatusBadge
                                  status={row.seserahanServiceStatus}
                                  scope="seserahan"
                                />
                              </div>
                            </>
                          ) : null}
                        </div>
                      ) : (
                        <OrderStatusBadge status={row.singleStatus} />
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                      <p className="font-semibold text-charcoal">
                        {formatRupiah(row.grandTotal)}
                      </p>
                      {row.revisionFee > 0 ? (
                        <p className="mt-0.5 text-[11px] text-muted">
                          Termasuk {row.revisionFeeCount}x revisi ({formatRupiah(row.revisionFee)})
                        </p>
                      ) : null}
                      <div className="mt-1 flex justify-end">
                        <PaymentStatusBadge
                          status={row.paymentStatus}
                          isDemo={row.paymentIsDemo}
                        />
                      </div>
                      {row.damageFee > 0 ? (
                        <p className="mt-1 text-xs text-danger-ink">
                          Denda {formatRupiah(row.damageFee)}
                        </p>
                      ) : null}
                      <Link
                        href={`/admin/pesanan/${row.order.id}`}
                        className="mt-1 inline-block text-xs font-medium text-deep-sage hover:underline"
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-3 xl:hidden">
        {rows.map((row) => {
          const showDigital =
            tipe === "undangan_digital" || (!tipe && row.hasDigital);
          const showSeserahan =
            tipe === "seserahan" || (!tipe && row.hasSeserahan);

          return (
            <Link
              key={row.order.id}
              href={`/admin/pesanan/${row.order.id}`}
              className="block space-y-2.5 rounded-[14px] border border-border bg-paper p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-deep-sage">{row.order.order_number}</p>
                  <p className="text-xs tabular-nums text-muted">
                    {formatShortDate(row.order.created_at)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold tabular-nums text-charcoal">
                    {formatRupiah(row.grandTotal)}
                  </p>
                  {row.revisionFee > 0 ? (
                    <p className="text-[11px] tabular-nums text-muted">
                      +{formatRupiah(row.revisionFee)} revisi
                    </p>
                  ) : null}
                </div>
              </div>

              <p className="text-xs text-muted">
                <span className="font-medium text-charcoal">{row.order.customer_name}</span> ·{" "}
                {row.order.customer_phone} · {row.productCount} produk ({row.units} unit)
              </p>

              <div className="space-y-1.5 border-t border-border pt-2.5">
                {showDigital && row.digitalServiceStatus ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-medium text-charcoal">Undangan Digital</span>
                      <span className={`ml-1.5 ${row.digitalTextClass}`}>
                        · {row.digitalNote}
                      </span>
                    </div>
                    <OrderStatusBadge
                      status={row.digitalServiceStatus}
                      scope="undangan_digital"
                    />
                  </div>
                ) : null}

                {showSeserahan && row.seserahanServiceStatus ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-medium text-charcoal">Hias &amp; Sewa</span>
                      <span className={`ml-1.5 ${row.seserahanTextClass}`}>
                        · {row.seserahanNote}
                      </span>
                    </div>
                    <OrderStatusBadge
                      status={row.seserahanServiceStatus}
                      scope="seserahan"
                    />
                  </div>
                ) : null}

                {!showDigital && !showSeserahan ? (
                  <OrderStatusBadge status={row.singleStatus} />
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                <PaymentStatusBadge
                  status={row.paymentStatus}
                  isDemo={row.paymentIsDemo}
                />
                <span className="text-xs font-medium text-deep-sage">Lihat Detail</span>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
