import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronDown, ExternalLink } from "lucide-react";
import { InvitationRevisionBox } from "@/components/account/InvitationRevisionBox";
import { OrderCompleteButton } from "@/components/account/OrderCompleteButton";
import { requireUser } from "@/lib/auth/guards";
import { syncSingleAutoCompletedOrder } from "@/lib/data/autoComplete";
import { listOrderInvitationRevisions } from "@/lib/data/invitationRevisions";
import { createClient } from "@/lib/supabase/server";
import {
  extractOrderDetailSummary,
  extractOrderServiceLifecycles,
  formatDateId,
  formatRupiah,
  getDigitalDeliveryStatus,
  getInvitationRevisionStatusMeta,
  getOrderAutoCompleteInfo,
  getOrderServiceScope,
  isInvitationRevisionOpen,
  MAX_FREE_REVISIONS,
  summarizeOrderRevisionFees,
} from "@/lib/domain/orders";
import {
  PaymentStatusBadge,
  ReturnStatusBadge,
} from "@/components/ui/OrderStatusBadge";
import {
  OrderExtraDetailsList,
  OrderInvitationContent,
  OrderItemsList,
  OrderTermsContent,
} from "@/components/order/OrderDetailSections";
import type { OrderTabItem } from "@/components/order/OrderDetailTabs";
import { OrderDetailWorkspace } from "@/components/order/OrderDetailWorkspace";
import type { OrderItem, OrderStatus, PaymentStatus, ReturnStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Detail Pesanan",
};

export const dynamic = "force-dynamic";

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const decoded = decodeURIComponent(orderNumber);
  const { user } = await requireUser(`/akun/pesanan/${decoded}`);
  const supabase = await createClient();

  const { data: rawOrder } = await supabase
    .from("orders")
    .select("*, order_items(*), payments(*)")
    .eq("order_number", decoded)
    .eq("user_id", user.id)
    .maybeSingle();

  const order = await syncSingleAutoCompletedOrder(rawOrder);
  if (!order) {
    notFound();
  }

  const items = (Array.isArray(order.order_items) ? order.order_items : []) as OrderItem[];
  const payment = Array.isArray(order.payments) ? order.payments[0] : null;
  const detail = extractOrderDetailSummary(items);
  const { revisions: orderRevisions } = detail.hasDigital
    ? await listOrderInvitationRevisions(order.id)
    : { revisions: [] };
  const revFees = summarizeOrderRevisionFees(orderRevisions);
  const grandTotal = Number(order.total) + revFees.paidFee;
  const openRevision =
    orderRevisions.find((r) => isInvitationRevisionOpen(r.status)) ?? null;
  const awaitingInvoicePayment =
    openRevision?.status === "invoice_sent" && openRevision.invoice_number
      ? openRevision
      : null;
  const scope = getOrderServiceScope(detail.hasSeserahan, detail.hasDigital);
  const lifecycles = extractOrderServiceLifecycles(
    order.order_status as OrderStatus,
    items,
    order.updated_at
  );
  const digitalStatus = detail.hasDigital
    ? getDigitalDeliveryStatus(detail.invitationDelivery)
    : null;
  const orderStatus = order.order_status as OrderStatus;
  const paymentStatus = (payment?.payment_status ?? "unpaid") as PaymentStatus;
  const readyServices = (
    [
      lifecycles.undangan_digital?.status === "ready"
        ? {
            type: "undangan_digital" as const,
            heading: "Undangan Digital",
            autoInfo: getOrderAutoCompleteInfo("ready", lifecycles.undangan_digital.readyAt),
            buttonLabel: scope === "mixed" ? "Konfirmasi Undangan" : "Konfirmasi Pesanan",
          }
        : null,
      lifecycles.seserahan?.status === "ready"
        ? {
            type: "seserahan" as const,
            heading: "Hias dan Sewa Seserahan",
            autoInfo: getOrderAutoCompleteInfo("ready", lifecycles.seserahan.readyAt),
            buttonLabel: scope === "mixed" ? "Konfirmasi Seserahan" : "Konfirmasi Pesanan",
          }
        : null,
    ].filter((v): v is NonNullable<typeof v> => v !== null)
  );
  const completedByLabel =
    detail.lifecycle.completedBy === "customer"
      ? "Dikonfirmasi oleh Anda"
      : detail.lifecycle.completedBy === "auto_3_days"
        ? "Selesai otomatis setelah 3 hari"
        : detail.lifecycle.completedBy === "admin"
          ? "Diselesaikan oleh admin"
          : "Pesanan selesai";
  const showRentalSection = detail.hasSeserahan || Boolean(order.return_date);
  const damageFee = Number(order.damage_fee || 0);
  const showStandaloneEventDate = !detail.invitation.akadDate && Boolean(order.event_date);
  const liveUrl = detail.invitationDelivery.liveUrl;

  const headerReadyServices = liveUrl
    ? readyServices.filter((svc) => svc.type !== "undangan_digital")
    : readyServices;

  const tabs: OrderTabItem[] = [
    {
      id: "produk",
      label: `Produk (${items.length})`,
      content: (
        <div className="space-y-4">
          <OrderItemsList
            items={items}
            total={Number(order.total)}
            damageFee={damageFee}
            revisionFee={revFees.paidFee}
            paidRevisionCount={revFees.paidCount}
            unpaidRevisionFee={revFees.unpaidFee}
            totalLabel="Total Pesanan"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ivory px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs text-muted">Pembayaran QRIS:</span>
              <PaymentStatusBadge status={paymentStatus} isDemo={Boolean(payment?.is_demo)} />
            </div>
            {paymentStatus === "unpaid" && orderStatus !== "cancelled" ? (
              <Link
                href={`/pembayaran/${encodeURIComponent(order.order_number)}`}
                className="button-primary !py-2 sm:!min-h-[38px] sm:!py-1.5 text-xs"
              >
                Bayar Sekarang
              </Link>
            ) : null}
          </div>
        </div>
      ),
    },
  ];

  if (detail.hasDigital) {
    const digitalStatusVal = lifecycles.undangan_digital?.status ?? orderStatus;
    const digitalIsCompleted = digitalStatusVal === "completed";
    const digitalIsCancelled = digitalStatusVal === "cancelled";
    const digitalCanConfirm =
      paymentStatus !== "unpaid" &&
      Boolean(liveUrl) &&
      !openRevision &&
      (digitalStatusVal === "ready" ||
        (digitalStatusVal === "in_progress" && !detail.invitationDelivery.userRevisionRequest));
    const digitalAutoInfo =
      digitalStatusVal === "ready"
        ? getOrderAutoCompleteInfo("ready", lifecycles.undangan_digital?.readyAt)
        : null;
    const autoCompleteText = digitalAutoInfo
      ? `Klik Konfirmasi Pesanan Selesai jika undangan sudah sesuai, atau Ajukan Revisi jika perlu perbaikan. Jika tidak ada aksi, pesanan otomatis selesai pada ${formatDateId(digitalAutoInfo.deadlineIso, true)} (${digitalAutoInfo.remainingLabel}).`
      : null;

    const digitalBadgeMeta = digitalIsCancelled
      ? { label: "Dibatalkan", cls: "bg-danger-bg text-danger-ink" }
      : paymentStatus === "unpaid"
        ? { label: "Menunggu Pembayaran", cls: "bg-warning-bg text-warning-ink" }
        : digitalIsCompleted
          ? { label: "Selesai", cls: "bg-success-bg text-success-ink" }
          : openRevision
            ? (() => {
                const m = getInvitationRevisionStatusMeta(
                  openRevision.status,
                  openRevision.is_paid_extra
                );
                return {
                  label:
                    openRevision.status === "paid" ||
                    (!openRevision.is_paid_extra && openRevision.status === "requested")
                      ? "Revisi Sedang Dikerjakan"
                      : m.label,
                  cls:
                    m.tone === "success"
                      ? "bg-success-bg text-success-ink"
                      : m.tone === "danger"
                        ? "bg-danger-bg text-danger-ink"
                        : "bg-warning-bg text-warning-ink",
                };
              })()
            : liveUrl
              ? { label: "Link Website Siap", cls: "bg-success-bg text-success-ink" }
              : digitalStatusVal === "confirmed"
                ? { label: "Data Diterima", cls: "bg-warning-bg text-warning-ink" }
                : { label: "Sedang Dikerjakan", cls: "bg-warning-bg text-warning-ink" };

    tabs.push({
      id: "undangan",
      label: "Undangan Digital",
      dot: Boolean(liveUrl || awaitingInvoicePayment),
      content: (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`status-badge ${digitalBadgeMeta.cls}`}>
              {digitalBadgeMeta.label}
            </span>
            <p className="text-xs text-muted">
              Revisi gratis:{" "}
              <strong className="text-charcoal">
                {detail.invitationDelivery.revisionsUsed}/{MAX_FREE_REVISIONS}
              </strong>{" "}
              (sisa{" "}
              {Math.max(0, MAX_FREE_REVISIONS - detail.invitationDelivery.revisionsUsed)})
              {detail.invitationDelivery.paidRevisionsUsed > 0
                ? ` · Tambahan berbayar: ${detail.invitationDelivery.paidRevisionsUsed}x`
                : ""}
            </p>
          </div>

          {liveUrl ? (
            <div className="flex flex-col gap-3 rounded-xl bg-ivory p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs text-muted">Link website undangan Anda</p>
                <p className="mt-0.5 truncate font-medium text-charcoal">{liveUrl}</p>
              </div>
              <a
                href={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="button-primary shrink-0 text-sm"
              >
                <span>Buka Website Undangan</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          ) : digitalIsCancelled ? (
            <p className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-ink">
              Pesanan undangan digital ini telah dibatalkan.
            </p>
          ) : paymentStatus === "unpaid" ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-xl bg-ivory p-4 sm:flex-row sm:items-center">
              <p className="text-sm leading-relaxed text-muted">
                Selesaikan pembayaran QRIS terlebih dahulu agar admin dapat mulai mengerjakan
                website undangan Anda.
              </p>
              <Link
                href={`/pembayaran/${encodeURIComponent(order.order_number)}`}
                className="button-primary shrink-0 !py-2 sm:!min-h-[38px] sm:!py-1.5 text-xs"
              >
                Bayar Sekarang
              </Link>
            </div>
          ) : digitalStatusVal === "confirmed" ? (
            <p className="text-sm leading-relaxed text-muted">
              Pembayaran telah diterima. Admin segera mulai merakit website undangan berdasarkan
              data acara Anda.
            </p>
          ) : (
            <p className="text-sm leading-relaxed text-muted">
              Admin sedang menyiapkan website undangan berdasarkan data acara Anda. Link jadi akan
              langsung muncul di sini setelah selesai.
            </p>
          )}

          {detail.invitationDelivery.adminNote ? (
            <p className="rounded-xl bg-ivory px-4 py-3 text-sm whitespace-pre-line break-words text-charcoal">
              <span className="block text-xs font-medium text-muted">Catatan Admin</span>
              {detail.invitationDelivery.adminNote}
            </p>
          ) : null}

          {liveUrl ? (
            <InvitationRevisionBox
              orderNumber={order.order_number}
              revisionQuota={MAX_FREE_REVISIONS}
              revisionsUsed={detail.invitationDelivery.revisionsUsed}
              pendingRequest={detail.invitationDelivery.userRevisionRequest}
              pendingRequestedAt={detail.invitationDelivery.userRevisionRequestedAt}
              revisions={orderRevisions}
              isCompleted={digitalIsCompleted}
              isCancelled={digitalIsCancelled}
              canConfirm={digitalCanConfirm}
              autoCompleteText={autoCompleteText}
            />
          ) : null}

          {detail.invitation.hasAny ? (
            <details className="group border-t border-border pt-3">
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-charcoal [&::-webkit-details-marker]:hidden">
                <span>Data mempelai &amp; acara yang diisi</span>
                <ChevronDown
                  className="h-4 w-4 text-muted transition-transform duration-200 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="pt-3">
                <OrderInvitationContent invitation={detail.invitation} />
              </div>
            </details>
          ) : null}
        </div>
      ),
    });
  }

  if (showRentalSection) {
    tabs.push({
      id: "seserahan",
      label: "Hias & Sewa",
      content: (
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Tim Serah.in datang menghias langsung ke lokasi Anda sesuai jadwal; box dan properti
            sewa dikembalikan setelah acara.
          </p>
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            {order.rental_start_date ? (
              <div>
                <dt className="text-xs text-muted">Tanggal Hias di Lokasi</dt>
                <dd className="mt-0.5 font-medium text-charcoal">
                  {formatDateId(order.rental_start_date)}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs text-muted">Batas Pengembalian Properti</dt>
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
                <dd className="mt-0.5 font-medium text-charcoal">{detail.rentalPreference}</dd>
              </div>
            ) : null}
            {order.shipping_address ? (
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Alamat Lokasi Hias</dt>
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
        </div>
      ),
    });
  }

  tabs.push({
    id: "info",
    label: "Info & Ketentuan",
    content: (
      <div className="space-y-4">
        <dl className="grid grid-cols-1 gap-3.5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Nama Pembeli</dt>
            <dd className="mt-0.5 font-medium text-charcoal">{order.customer_name}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">WhatsApp</dt>
            <dd className="mt-0.5 font-medium text-charcoal">{order.customer_phone}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted">Email</dt>
            <dd className="mt-0.5 break-all font-medium text-charcoal">{order.customer_email}</dd>
          </div>
          {showStandaloneEventDate ? (
            <div>
              <dt className="text-xs text-muted">Tanggal Acara</dt>
              <dd className="mt-0.5 font-medium text-charcoal">
                {formatDateId(order.event_date)}
              </dd>
            </div>
          ) : null}
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted">Catatan</dt>
            <dd className="mt-0.5 whitespace-pre-line break-words text-charcoal">
              {order.customer_note || "Tidak ada catatan."}
            </dd>
          </div>
        </dl>

        <OrderExtraDetailsList details={detail.extraDetails} />
        <OrderTermsContent terms={detail.uniqueTerms} />
      </div>
    ),
  });

  return (
    <div className="space-y-5">
      <Link
        href="/akun/pesanan"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted hover:text-charcoal"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke daftar pesanan
      </Link>

      <OrderDetailWorkspace
        orderNumber={order.order_number}
        subtitle={`${formatDateId(order.created_at, true)} · ${items.length} produk (${detail.totalUnits} unit)`}
        totalFormatted={formatRupiah(grandTotal)}
        orderStatus={orderStatus}
        paymentStatus={paymentStatus}
        paymentIsDemo={Boolean(payment?.is_demo)}
        baseScope={scope}
        lifecycles={lifecycles}
        hasSeserahan={showRentalSection}
        returnStatus={(order.return_status || "scheduled") as ReturnStatus}
        digitalStatus={digitalStatus}
        headerAction={
          paymentStatus === "unpaid" && orderStatus !== "cancelled" ? (
            <Link
              href={`/pembayaran/${encodeURIComponent(order.order_number)}`}
              className="button-primary sm:!min-h-[38px] sm:!py-1.5 text-xs"
            >
              Bayar Sekarang
            </Link>
          ) : !detail.hasDigital && liveUrl ? (
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="button-primary sm:!min-h-[38px] sm:!py-1.5 text-xs"
            >
              <span>Buka Undangan</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : null
        }
        headerNotice={
          awaitingInvoicePayment || (headerReadyServices.length > 0 && paymentStatus !== "unpaid") ? (
            <div className="mt-4 space-y-2.5">
              {awaitingInvoicePayment ? (
                <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-warning/70 bg-warning-bg px-4 py-3 sm:flex-row sm:items-center">
                  <p className="text-xs leading-relaxed text-charcoal">
                    Admin telah mengirimkan invoice QRIS{" "}
                    <strong>{awaitingInvoicePayment.invoice_number}</strong> sebesar{" "}
                    <strong>{formatRupiah(awaitingInvoicePayment.fee_amount)}</strong> untuk revisi
                    tambahan ke-{awaitingInvoicePayment.revision_number}. Selesaikan pembayaran agar
                    revisi segera dikerjakan.
                  </p>
                  <Link
                    href={`/pembayaran/revisi/${encodeURIComponent(awaitingInvoicePayment.invoice_number!)}`}
                    className="button-primary shrink-0 sm:!min-h-[38px] sm:!py-1.5 text-xs"
                  >
                    Bayar Invoice QRIS
                  </Link>
                </div>
              ) : null}
              {headerReadyServices.length > 0 && paymentStatus !== "unpaid"
                ? headerReadyServices.map((svc) => (
                    <div
                      key={svc.type}
                      className="flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-ivory px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <p className="text-xs leading-relaxed text-charcoal">
                        Admin sudah menandai <strong>{svc.heading}</strong> selesai. Klik{" "}
                        <strong>{svc.buttonLabel}</strong> jika semuanya sudah sesuai.
                        {svc.autoInfo ? (
                          <>
                            {" "}
                            Otomatis selesai pada{" "}
                            <strong>{formatDateId(svc.autoInfo.deadlineIso, true)}</strong> (
                            {svc.autoInfo.remainingLabel}).
                          </>
                        ) : null}
                      </p>
                      <OrderCompleteButton
                        orderNumber={order.order_number}
                        serviceType={scope === "mixed" ? svc.type : undefined}
                        label={scope === "mixed" ? svc.buttonLabel : "Pesanan Selesai"}
                        className="button-primary shrink-0 sm:!min-h-[38px] sm:!py-1.5 text-xs"
                      />
                    </div>
                  ))
                : null}
            </div>
          ) : orderStatus === "completed" ? (
            <p className="mt-4 rounded-xl bg-success-bg px-4 py-2.5 text-xs font-medium text-success-ink">
              {completedByLabel}
              {detail.lifecycle.completedAt
                ? ` · ${formatDateId(detail.lifecycle.completedAt, true)}`
                : ""}
              .
            </p>
          ) : null
        }
        primaryTabs={tabs}
        primaryDefaultTabId={
          detail.hasDigital && (Boolean(liveUrl) || Boolean(awaitingInvoicePayment))
            ? "undangan"
            : "produk"
        }
        primaryAriaLabel="Detail pesanan"
      />
    </div>
  );
}
