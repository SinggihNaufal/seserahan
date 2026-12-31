import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { extractOrderDetailSummary, formatDateId } from "@/lib/domain/orders";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  ReturnStatusBadge,
} from "@/components/ui/OrderStatusBadge";
import { OrderStatusUpdater } from "@/components/admin/OrderStatusUpdater";
import { ReturnManager } from "@/components/admin/ReturnManager";
import {
  OrderExtraDetailsCard,
  OrderInvitationCard,
  OrderItemsCard,
  OrderTermsDisclosure,
} from "@/components/order/OrderDetailSections";
import type { OrderItem, OrderStatus, PaymentStatus, ReturnStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Detail Pesanan Admin",
};

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdmin(`/admin/pesanan/${id}`);
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select("*, order_items(*), payments(*)")
    .eq("id", id)
    .maybeSingle();

  if (!order) {
    notFound();
  }

  const items = (Array.isArray(order.order_items) ? order.order_items : []) as OrderItem[];
  const payment = Array.isArray(order.payments) ? order.payments[0] : null;
  const detail = extractOrderDetailSummary(items);
  const damageFee = Number(order.damage_fee || 0);
  const showReturnSection =
    detail.hasSeserahan || Boolean(order.return_date) || damageFee > 0;
  const showStandaloneEventDate = !detail.invitation.akadDate && Boolean(order.event_date);

  const waClean = String(order.customer_phone || "").replace(/\D/g, "");
  const waNumber = waClean.startsWith("0") ? `62${waClean.slice(1)}` : waClean;

  return (
    <div className="space-y-6">
      <Link
        href="/admin/pesanan"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted hover:text-charcoal"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke daftar pesanan
      </Link>

      <header className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="eyebrow">Pesanan Masuk</p>
            <h1 className="editorial-heading mt-1 text-3xl">{order.order_number}</h1>
            <p className="mt-1 text-sm text-muted">
              {formatDateId(order.created_at, true)} · {items.length} produk (
              {detail.totalUnits} unit)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <OrderStatusBadge status={order.order_status as OrderStatus} />
            <PaymentStatusBadge
              status={(payment?.payment_status ?? "unpaid") as PaymentStatus}
              isDemo={Boolean(payment?.is_demo)}
            />
            {showReturnSection ? (
              <ReturnStatusBadge status={(order.return_status || "scheduled") as ReturnStatus} />
            ) : null}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.9fr] lg:items-start">
        <div className="space-y-5">
          <OrderItemsCard
            items={items}
            total={Number(order.total)}
            damageFee={damageFee}
            totalLabel="Total Transaksi"
          />

          <OrderInvitationCard invitation={detail.invitation} />

          <section className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
            <h2 className="editorial-heading text-2xl">Data Pembeli & Catatan</h2>
            <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Nama Pembeli</dt>
                <dd className="mt-0.5 font-semibold text-charcoal">{order.customer_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">WhatsApp</dt>
                <dd className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-medium text-charcoal">
                  <span>{order.customer_phone}</span>
                  {waNumber.length >= 9 ? (
                    <a
                      href={`https://wa.me/${waNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-deep-sage underline underline-offset-4"
                    >
                      Chat WhatsApp
                    </a>
                  ) : null}
                </dd>
              </div>
              <div className="sm:col-span-2">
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
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Catatan Pembeli</dt>
                <dd className="mt-0.5 whitespace-pre-line text-charcoal">
                  {order.customer_note || "Tidak ada catatan."}
                </dd>
              </div>
            </dl>
          </section>

          <OrderExtraDetailsCard details={detail.extraDetails} />
          <OrderTermsDisclosure terms={detail.uniqueTerms} />
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          <section className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
            <h2 className="editorial-heading text-xl">Status Pesanan</h2>
            <div className="mt-4">
              <OrderStatusUpdater
                key={order.order_status}
                orderId={order.id}
                orderNumber={order.order_number}
                currentStatus={order.order_status as OrderStatus}
              />
            </div>
          </section>

          {showReturnSection ? (
            <section className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
              <h2 className="editorial-heading text-xl">Pengembalian & Denda Sewa</h2>
              <p className="mt-1 mb-4 text-xs text-muted">
                Catat jadwal kembali, kondisi barang sewa, dan denda bila ada.
              </p>
              <ReturnManager
                orderId={order.id}
                rentalStartDate={order.rental_start_date ?? null}
                returnDate={order.return_date ?? null}
                returnStatus={(order.return_status || "not_applicable") as ReturnStatus}
                damageFee={damageFee}
                returnNotes={order.return_notes ?? null}
              />
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
