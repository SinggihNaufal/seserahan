import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  extractOrderDetailSummary,
  formatDateId,
  formatRupiah,
} from "@/lib/domain/orders";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  ReturnStatusBadge,
} from "@/components/ui/OrderStatusBadge";
import {
  OrderExtraDetailsCard,
  OrderInvitationCard,
  OrderItemsCard,
  OrderTermsDisclosure,
} from "@/components/order/OrderDetailSections";
import type { OrderItem, OrderStatus, PaymentStatus, ReturnStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Detail Pesanan",
};

export const dynamic = "force-dynamic";

const PROGRESS_STEPS = [
  "Menunggu Bayar",
  "Dikonfirmasi",
  "Diproses",
  "Siap / Selesai",
] as const;

function getProgressIndex(status: OrderStatus): number {
  switch (status) {
    case "pending_payment":
    case "payment_submitted":
      return 0;
    case "confirmed":
      return 1;
    case "in_progress":
      return 2;
    case "ready":
    case "completed":
      return 3;
    case "cancelled":
    default:
      return -1;
  }
}

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const decoded = decodeURIComponent(orderNumber);
  const { user } = await requireUser(`/akun/pesanan/${decoded}`);
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select("*, order_items(*), payments(*)")
    .eq("order_number", decoded)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!order) {
    notFound();
  }

  const items = (Array.isArray(order.order_items) ? order.order_items : []) as OrderItem[];
  const payment = Array.isArray(order.payments) ? order.payments[0] : null;
  const detail = extractOrderDetailSummary(items);
  const orderStatus = order.order_status as OrderStatus;
  const paymentStatus = (payment?.payment_status ?? "unpaid") as PaymentStatus;
  const progressIndex = getProgressIndex(orderStatus);
  const showRentalSection = detail.hasSeserahan || Boolean(order.return_date);
  const damageFee = Number(order.damage_fee || 0);
  const showStandaloneEventDate = !detail.invitation.akadDate && Boolean(order.event_date);

  return (
    <div className="space-y-6">
      <Link
        href="/akun/pesanan"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted hover:text-charcoal"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke riwayat pesanan
      </Link>

      <header className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="eyebrow">Detail Pesanan</p>
            <h1 className="editorial-heading mt-1 text-3xl">{order.order_number}</h1>
            <p className="mt-1 text-sm text-muted">
              {formatDateId(order.created_at, true)} · {items.length} produk (
              {detail.totalUnits} unit)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <OrderStatusBadge status={orderStatus} />
            <PaymentStatusBadge status={paymentStatus} isDemo={Boolean(payment?.is_demo)} />
            {showRentalSection ? (
              <ReturnStatusBadge status={(order.return_status || "scheduled") as ReturnStatus} />
            ) : null}
          </div>
        </div>

        <div className="mt-5 border-t border-border pt-4">
          {orderStatus === "cancelled" ? (
            <p className="text-sm font-medium text-danger-ink">
              Pesanan ini telah dibatalkan.
            </p>
          ) : (
            <ol aria-label="Progres pesanan" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PROGRESS_STEPS.map((label, idx) => {
                const active = idx <= progressIndex;
                const current = idx === progressIndex;
                return (
                  <li key={label} className="space-y-1.5">
                    <div
                      className={`h-1.5 rounded-full transition-colors ${
                        active ? "bg-deep-sage" : "bg-surface-subtle"
                      }`}
                    />
                    <p
                      className={`text-xs ${
                        current
                          ? "font-semibold text-charcoal"
                          : active
                            ? "font-medium text-deep-sage"
                            : "text-muted"
                      }`}
                    >
                      {label}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {paymentStatus === "unpaid" ? (
          <div className="mt-5 flex flex-col items-start justify-between gap-3 rounded-xl bg-warning-bg px-4 py-3.5 sm:flex-row sm:items-center">
            <p className="text-sm text-warning-ink">
              Menunggu pembayaran agar pesanan Anda segera diproses.
            </p>
            <Link
              href={`/pembayaran/${encodeURIComponent(order.order_number)}`}
              className="button-primary shrink-0 text-sm"
            >
              Bayar Sekarang
            </Link>
          </div>
        ) : null}
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.45fr_0.85fr] lg:items-start">
        <div className="space-y-5">
          <OrderItemsCard
            items={items}
            total={Number(order.total)}
            damageFee={damageFee}
            totalLabel="Total Pesanan"
          />

          <OrderInvitationCard invitation={detail.invitation} />

          {showRentalSection ? (
            <section className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
              <p className="eyebrow">Sewa Seserahan</p>
              <h2 className="editorial-heading mt-1 text-2xl">Jadwal Sewa Seserahan</h2>
              <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                {order.rental_start_date ? (
                  <div>
                    <dt className="text-xs text-muted">Mulai Sewa</dt>
                    <dd className="mt-0.5 font-medium text-charcoal">
                      {formatDateId(order.rental_start_date)}
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-xs text-muted">Batas Pengembalian</dt>
                  <dd className="mt-0.5 font-medium text-charcoal">
                    {formatDateId(order.return_date)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Status Pengembalian</dt>
                  <dd className="mt-1">
                    <ReturnStatusBadge
                      status={(order.return_status || "scheduled") as ReturnStatus}
                    />
                  </dd>
                </div>
                {detail.rentalPreference ? (
                  <div>
                    <dt className="text-xs text-muted">Preferensi Warna</dt>
                    <dd className="mt-0.5 font-medium text-charcoal">
                      {detail.rentalPreference}
                    </dd>
                  </div>
                ) : null}
                {order.shipping_address ? (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-muted">Alamat Pengantaran / Ambil</dt>
                    <dd className="mt-0.5 whitespace-pre-line font-medium text-charcoal">
                      {order.shipping_address}
                    </dd>
                  </div>
                ) : null}
                {order.return_notes ? (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-muted">Catatan Pengembalian</dt>
                    <dd className="mt-0.5 whitespace-pre-line font-medium text-charcoal">
                      {order.return_notes}
                    </dd>
                  </div>
                ) : null}
                {damageFee > 0 ? (
                  <div>
                    <dt className="text-xs text-muted">Denda</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-danger-ink">
                      {formatRupiah(damageFee)}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </section>
          ) : null}

          <OrderExtraDetailsCard details={detail.extraDetails} />
          <OrderTermsDisclosure terms={detail.uniqueTerms} />
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          <section className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
            <h2 className="editorial-heading text-xl">Pembayaran</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Status</dt>
                <dd>
                  <PaymentStatusBadge
                    status={paymentStatus}
                    isDemo={Boolean(payment?.is_demo)}
                  />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted">Metode</dt>
                <dd className="font-medium text-charcoal">QRIS</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                <dt className="font-medium text-charcoal">Total Tagihan</dt>
                <dd className="text-lg font-semibold tabular-nums text-charcoal">
                  {formatRupiah(Number(order.total))}
                </dd>
              </div>
              {damageFee > 0 ? (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-danger-ink">Denda</dt>
                  <dd className="font-semibold tabular-nums text-danger-ink">
                    {formatRupiah(damageFee)}
                  </dd>
                </div>
              ) : null}
            </dl>
            {paymentStatus === "unpaid" ? (
              <Link
                href={`/pembayaran/${encodeURIComponent(order.order_number)}`}
                className="button-primary mt-5 w-full text-sm"
              >
                Bayar Sekarang
              </Link>
            ) : null}
          </section>

          <section className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
            <h2 className="editorial-heading text-xl">Informasi Pembeli</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Nama</dt>
                <dd className="mt-0.5 font-medium text-charcoal">{order.customer_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">WhatsApp</dt>
                <dd className="mt-0.5 font-medium text-charcoal">{order.customer_phone}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Email</dt>
                <dd className="mt-0.5 break-all font-medium text-charcoal">
                  {order.customer_email}
                </dd>
              </div>
              {showStandaloneEventDate ? (
                <div>
                  <dt className="text-xs text-muted">Tanggal Acara</dt>
                  <dd className="mt-0.5 font-medium text-charcoal">
                    {formatDateId(order.event_date)}
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs text-muted">Catatan</dt>
                <dd className="mt-0.5 whitespace-pre-line text-charcoal">
                  {order.customer_note || "Tidak ada catatan"}
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
