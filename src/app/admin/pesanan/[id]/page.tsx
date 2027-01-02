import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { syncSingleAutoCompletedOrder } from "@/lib/data/autoComplete";
import { listOrderInvitationRevisions } from "@/lib/data/invitationRevisions";
import { createClient } from "@/lib/supabase/server";
import {
  extractOrderDetailSummary,
  extractOrderServiceLifecycles,
  formatDateId,
  formatRupiah,
  getDigitalDeliveryStatus,
  getOrderServiceScope,
  isInvitationRevisionOpen,
  summarizeOrderRevisionFees,
} from "@/lib/domain/orders";
import { InvitationDeliveryManager } from "@/components/admin/InvitationDeliveryManager";
import { OrderStatusUpdater } from "@/components/admin/OrderStatusUpdater";
import { ReturnManager } from "@/components/admin/ReturnManager";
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

  const { data: rawOrder } = await supabase
    .from("orders")
    .select("*, order_items(*), payments(*)")
    .eq("id", id)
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
  const scope = getOrderServiceScope(detail.hasSeserahan, detail.hasDigital);
  const lifecycles = extractOrderServiceLifecycles(
    order.order_status as OrderStatus,
    items,
    order.updated_at
  );
  const digitalStatus = detail.hasDigital
    ? getDigitalDeliveryStatus(detail.invitationDelivery)
    : null;
  const damageFee = Number(order.damage_fee || 0);
  const showReturnSection =
    detail.hasSeserahan || Boolean(order.return_date) || damageFee > 0;
  const resolvedReturnStatus = (order.return_status ||
    (showReturnSection ? "scheduled" : "not_applicable")) as ReturnStatus;
  const digitalServiceStatus = detail.hasDigital
    ? lifecycles.undangan_digital?.status ?? (order.order_status as OrderStatus)
    : null;
  const digitalLocked =
    digitalServiceStatus === "completed" || digitalServiceStatus === "cancelled";
  const showStandaloneEventDate = !detail.invitation.akadDate && Boolean(order.event_date);

  const waClean = String(order.customer_phone || "").replace(/\D/g, "");
  const waNumber = waClean.startsWith("0") ? `62${waClean.slice(1)}` : waClean;

  const infoTabs: OrderTabItem[] = [
    {
      id: "produk",
      label: `Produk (${items.length})`,
      content: (
        <OrderItemsList
          items={items}
          total={Number(order.total)}
          damageFee={damageFee}
          revisionFee={revFees.paidFee}
          paidRevisionCount={revFees.paidCount}
          unpaidRevisionFee={revFees.unpaidFee}
          totalLabel="Total Transaksi"
        />
      ),
    },
  ];

  if (detail.hasDigital || detail.invitation.hasAny) {
    infoTabs.push({
      id: "undangan",
      label: "Data Undangan",
      content: <OrderInvitationContent invitation={detail.invitation} />,
    });
  }

  infoTabs.push({
    id: "pembeli",
    label: "Pembeli & Ketentuan",
    content: (
      <div className="space-y-4">
        <dl className="grid grid-cols-1 gap-3.5 text-sm sm:grid-cols-2">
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
                  Chat WA
                </a>
              ) : null}
            </dd>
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
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted">Catatan Pembeli</dt>
            <dd className="mt-0.5 whitespace-pre-line text-charcoal">
              {order.customer_note || "Tidak ada catatan."}
            </dd>
          </div>
        </dl>

        <OrderExtraDetailsList details={detail.extraDetails} />
        <OrderTermsContent terms={detail.uniqueTerms} />
      </div>
    ),
  });

  const hasOpenDigitalRevision = Boolean(
    detail.invitationDelivery.userRevisionRequest ||
      orderRevisions.some((r) => isInvitationRevisionOpen(r.status))
  );

  const actionTabs: OrderTabItem[] = [
    {
      id: "status",
      label: "Status",
      content: (
        <OrderStatusUpdater
          key={`${order.order_status}-${lifecycles.undangan_digital?.status ?? "none"}-${lifecycles.seserahan?.status ?? "none"}-${detail.invitationDelivery.liveUrl}-${hasOpenDigitalRevision ? "rev" : "clean"}`}
          orderId={order.id}
          orderNumber={order.order_number}
          orderStatus={order.order_status as OrderStatus}
          lifecycles={lifecycles}
          hasLiveUrl={Boolean(detail.invitationDelivery.liveUrl)}
          liveUrl={detail.invitationDelivery.liveUrl}
          hasPendingRevision={hasOpenDigitalRevision}
          returnStatus={resolvedReturnStatus}
        />
      ),
    },
  ];

  if (detail.hasDigital && digitalServiceStatus) {
    actionTabs.push({
      id: "link-undangan",
      label: "Link Undangan",
      dot: !digitalLocked && hasOpenDigitalRevision,
      content: (
        <InvitationDeliveryManager
          key={`${digitalServiceStatus}-${detail.invitationDelivery.liveUrl}-${detail.invitationDelivery.adminNote}-${lifecycles.undangan_digital?.readyAt ?? ""}-${orderRevisions.map((r) => `${r.id}:${r.status}`).join(",")}`}
          orderId={order.id}
          customerUserId={order.user_id}
          delivery={detail.invitationDelivery}
          revisions={orderRevisions}
          serviceStatus={digitalServiceStatus}
          readyAt={lifecycles.undangan_digital?.readyAt ?? ""}
          completedBy={lifecycles.undangan_digital?.completedBy ?? ""}
        />
      ),
    });
  }

  if (showReturnSection) {
    actionTabs.push({
      id: "sewa",
      label: "Hias & Sewa",
      content: (
        <ReturnManager
          orderId={order.id}
          rentalStartDate={order.rental_start_date ?? null}
          returnDate={order.return_date ?? null}
          returnStatus={resolvedReturnStatus}
          damageFee={damageFee}
          returnNotes={order.return_notes ?? null}
        />
      ),
    });
  }

  return (
    <div className="space-y-5">
      <Link
        href="/admin/pesanan"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted hover:text-charcoal"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke daftar pesanan
      </Link>

      <OrderDetailWorkspace
        orderNumber={order.order_number}
        subtitle={`${formatDateId(order.created_at, true)} · ${order.customer_name} · ${items.length} produk (${detail.totalUnits} unit)`}
        totalFormatted={formatRupiah(grandTotal)}
        orderStatus={order.order_status as OrderStatus}
        paymentStatus={(payment?.payment_status ?? "unpaid") as PaymentStatus}
        paymentIsDemo={Boolean(payment?.is_demo)}
        baseScope={scope}
        lifecycles={lifecycles}
        hasSeserahan={showReturnSection}
        returnStatus={resolvedReturnStatus}
        digitalStatus={digitalStatus}
        headerAction={
          waNumber.length >= 9 ? (
            <a
              href={`https://wa.me/${waNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-deep-sage underline underline-offset-4"
            >
              Chat WhatsApp Pembeli
            </a>
          ) : null
        }
        primaryTabs={infoTabs}
        primaryDefaultTabId={
          detail.hasDigital && !detail.hasSeserahan ? "undangan" : "produk"
        }
        primaryAriaLabel="Informasi pesanan"
        secondaryTabs={actionTabs}
        secondaryDefaultTabId={
          detail.hasDigital &&
          !digitalLocked &&
          (hasOpenDigitalRevision ||
            (digitalServiceStatus === "in_progress" && !detail.invitationDelivery.liveUrl))
            ? "link-undangan"
            : "status"
        }
        secondaryAriaLabel="Kontrol pesanan"
      />
    </div>
  );
}
