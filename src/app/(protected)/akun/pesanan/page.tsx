import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { OrderCompleteButton } from "@/components/account/OrderCompleteButton";
import { requireUser } from "@/lib/auth/guards";
import { syncAutoCompletedOrders } from "@/lib/data/autoComplete";
import {
  isMissingRevisionsTableError,
  listRevisionFeeSummaryByOrderIds,
} from "@/lib/data/invitationRevisions";
import { createClient } from "@/lib/supabase/server";
import {
  extractOrderDetailSummary,
  extractOrderServiceLifecycles,
  formatDateId,
  formatRupiah,
  getOrderAutoCompleteInfo,
  getOrderServiceScope,
} from "@/lib/domain/orders";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/OrderStatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import type { OrderItem, OrderStatus, PaymentStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Pesanan Saya",
};

export const dynamic = "force-dynamic";

type OrderFilterKey = "semua" | "belum-bayar" | "aktif" | "selesai" | "dibatalkan";

const FILTER_TABS: { key: OrderFilterKey; label: string; href: string }[] = [
  { key: "semua", label: "Semua", href: "/akun/pesanan" },
  { key: "belum-bayar", label: "Menunggu Bayar", href: "/akun/pesanan?status=belum-bayar" },
  { key: "aktif", label: "Diproses", href: "/akun/pesanan?status=aktif" },
  { key: "selesai", label: "Selesai", href: "/akun/pesanan?status=selesai" },
  { key: "dibatalkan", label: "Dibatalkan", href: "/akun/pesanan?status=dibatalkan" },
];

export default async function AccountOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; error?: string; notice?: string }>;
}) {
  const params = await searchParams;
  const activeFilter: OrderFilterKey =
    params.status === "belum-bayar" ||
    params.status === "aktif" ||
    params.status === "selesai" ||
    params.status === "dibatalkan"
      ? params.status
      : "semua";

  const { user, profile } = await requireUser("/akun/pesanan");
  const supabase = await createClient();

  const [{ data: rawOrders, error }, pendingRevRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, order_number, total, order_status, return_date, return_status, created_at, updated_at, order_items(id, product_name_snapshot, variant_name_snapshot, product_type_snapshot, quantity, custom_details), payments(payment_status, is_demo)"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("invitation_revisions")
      .select("order_id, invoice_number, fee_amount, revision_number")
      .eq("user_id", user.id)
      .eq("status", "invoice_sent"),
  ]);

  const awaitingInvoiceByOrderId = new Map<
    string,
    { invoice_number: string; fee_amount: number; revision_number: number }
  >();
  if (!isMissingRevisionsTableError(pendingRevRes.error) && Array.isArray(pendingRevRes.data)) {
    for (const row of pendingRevRes.data) {
      if (row.order_id && row.invoice_number) {
        awaitingInvoiceByOrderId.set(String(row.order_id), {
          invoice_number: String(row.invoice_number),
          fee_amount: Math.max(0, Number(row.fee_amount || 0)),
          revision_number: Math.max(1, Number(row.revision_number || 4)),
        });
      }
    }
  }

  const allOrders = await syncAutoCompletedOrders(rawOrders ?? []);
  const revisionFeesByOrderId = await listRevisionFeeSummaryByOrderIds(
    allOrders.map((o) => o.id)
  );
  const waitingOrders = allOrders.filter(
    (o) => o.order_status === "pending_payment" || o.order_status === "payment_submitted"
  );
  const activeOrders = allOrders.filter((o) =>
    ["confirmed", "in_progress", "ready"].includes(o.order_status)
  );
  const completedOrders = allOrders.filter((o) => o.order_status === "completed");
  const cancelledOrders = allOrders.filter((o) => o.order_status === "cancelled");

  const visibleOrders =
    activeFilter === "belum-bayar"
      ? waitingOrders
      : activeFilter === "aktif"
        ? activeOrders
        : activeFilter === "selesai"
          ? completedOrders
          : activeFilter === "dibatalkan"
            ? cancelledOrders
            : allOrders;

  const counts: Record<OrderFilterKey, number> = {
    semua: allOrders.length,
    "belum-bayar": waitingOrders.length,
    aktif: activeOrders.length,
    selesai: completedOrders.length,
    dibatalkan: cancelledOrders.length,
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">Halo, {profile.full_name || user.email}</p>
        <h1 className="editorial-heading mt-1 text-3xl sm:text-4xl">Pesanan Saya</h1>
      </header>

      {params.error === "akses-ditolak" ? (
        <div
          role="alert"
          className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
        >
          Halaman admin hanya dapat diakses oleh akun dengan role admin.
        </div>
      ) : null}

      {params.notice === "kata-sandi-diperbarui" ? (
        <div
          role="status"
          className="rounded-xl border border-success bg-success-bg px-4 py-3 text-sm text-success-ink"
        >
          Kata sandi berhasil diperbarui.
        </div>
      ) : null}

      {!error && allOrders.length > 0 ? (
        <div
          aria-label="Ringkasan status pesanan"
          className="grid grid-cols-3 divide-x divide-border rounded-[14px] border border-border bg-paper"
        >
          <div className="px-4 py-4 text-center sm:px-5">
            <p className="text-[11px] font-medium text-muted uppercase">Total</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-charcoal sm:text-3xl">
              {allOrders.length}
            </p>
          </div>
          <div className="px-4 py-4 text-center sm:px-5">
            <p className="text-[11px] font-medium text-muted uppercase">Belum Bayar</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-clay sm:text-3xl">
              {waitingOrders.length}
            </p>
          </div>
          <div className="px-4 py-4 text-center sm:px-5">
            <p className="text-[11px] font-medium text-muted uppercase">Aktif</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-deep-sage sm:text-3xl">
              {activeOrders.length}
            </p>
          </div>
        </div>
      ) : null}

      {!error && allOrders.length > 0 ? (
        <div className="border-b border-border">
          <nav
            aria-label="Filter status pesanan"
            className="flex flex-wrap items-center gap-x-6 gap-y-1"
          >
            {FILTER_TABS.map((tab) => {
              const active = activeFilter === tab.key;
              return (
                <Link
                  key={tab.key}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-[44px] items-center border-b-2 text-[11px] font-medium tracking-[0.14em] whitespace-nowrap uppercase transition-colors ${
                    active
                      ? "border-deep-sage text-deep-sage"
                      : "border-transparent text-muted hover:text-charcoal"
                  }`}
                >
                  {tab.label} ({counts[tab.key]})
                </Link>
              );
            })}
          </nav>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
        >
          Daftar pesanan belum dapat dimuat. Silakan coba kembali.
        </div>
      ) : allOrders.length === 0 ? (
        <EmptyState
          title="Belum ada pesanan"
          description="Pilih paket hias dan sewa seserahan atau tema undangan digital untuk membuat pesanan pertama Anda."
          actionLabel="Jelajahi Seserahan"
          actionHref="/produk?kategori=seserahan"
          secondaryLabel="Jelajahi Undangan"
          secondaryHref="/produk?kategori=undangan-digital"
        />
      ) : visibleOrders.length === 0 ? (
        <EmptyState
          title="Tidak ada pesanan pada filter ini"
          description="Pilih tab Semua untuk melihat seluruh pesanan yang tercatat pada akun Anda."
          actionLabel="Lihat Semua"
          actionHref="/akun/pesanan"
        />
      ) : (
        <div className="space-y-4">
          {visibleOrders.map((order) => {
            const rawItems = (
              Array.isArray(order.order_items) ? order.order_items : []
            ) as Pick<
              OrderItem,
              | "product_name_snapshot"
              | "variant_name_snapshot"
              | "product_type_snapshot"
              | "quantity"
              | "custom_details"
            >[];
            const firstItem = rawItems[0];
            const detail = extractOrderDetailSummary(
              rawItems.map((it) => ({
                quantity: it.quantity,
                product_type_snapshot: it.product_type_snapshot,
                variant_name_snapshot: it.variant_name_snapshot,
                terms_snapshot: "",
                custom_details: it.custom_details ?? {},
              }))
            );
            const payment = Array.isArray(order.payments) ? order.payments[0] : null;
            const paymentStatus = (payment?.payment_status ?? "unpaid") as PaymentStatus;
            const scope = getOrderServiceScope(detail.hasSeserahan, detail.hasDigital);
            const lifecycles = extractOrderServiceLifecycles(
              order.order_status as OrderStatus,
              rawItems,
              order.updated_at
            );
            const isMixedCard = Boolean(lifecycles.undangan_digital && lifecycles.seserahan);
            const serviceLabel =
              detail.hasSeserahan && detail.hasDigital
                ? "Seserahan & Undangan"
                : detail.hasDigital
                  ? "Undangan Digital"
                  : "Hias dan Sewa Seserahan";
            const productTitle = firstItem?.product_name_snapshot || "Pesanan Produk";
            const extraCount = Math.max(0, rawItems.length - 1);
            const liveUrl = detail.invitationDelivery.liveUrl;
            const awaitingInvoice =
              order.order_status !== "cancelled" && order.order_status !== "completed"
                ? awaitingInvoiceByOrderId.get(order.id) ?? null
                : null;
            const readyActions = (
              [
                lifecycles.undangan_digital?.status === "ready"
                  ? {
                      type: "undangan_digital" as const,
                      label: isMixedCard ? "Undangan Selesai" : "Pesanan Selesai",
                      autoInfo: getOrderAutoCompleteInfo(
                        "ready",
                        lifecycles.undangan_digital.readyAt
                      ),
                    }
                  : null,
                lifecycles.seserahan?.status === "ready"
                  ? {
                      type: "seserahan" as const,
                      label: isMixedCard ? "Seserahan Selesai" : "Pesanan Selesai",
                      autoInfo: getOrderAutoCompleteInfo(
                        "ready",
                        lifecycles.seserahan.readyAt
                      ),
                    }
                  : null,
              ].filter((v): v is NonNullable<typeof v> => v !== null)
            );

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-[14px] border border-border bg-paper"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-ivory/60 px-5 py-3">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span className="font-semibold text-charcoal">{order.order_number}</span>
                    <span aria-hidden="true" className="text-muted">
                      ·
                    </span>
                    <span className="text-muted">{formatDateId(order.created_at)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isMixedCard && lifecycles.undangan_digital && lifecycles.seserahan ? (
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
                        status={
                          lifecycles.undangan_digital?.status ??
                          lifecycles.seserahan?.status ??
                          (order.order_status as OrderStatus)
                        }
                        scope={scope}
                      />
                    )}
                    <PaymentStatusBadge
                      status={paymentStatus}
                      isDemo={Boolean(payment?.is_demo)}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold tracking-[0.16em] text-clay uppercase">
                      {serviceLabel}
                    </p>
                    <h2 className="mt-1 font-serif text-2xl leading-snug font-medium text-charcoal">
                      {productTitle}
                      {extraCount > 0 ? (
                        <span className="ml-1.5 font-sans text-xs font-normal text-muted">
                          +{extraCount} produk lain
                        </span>
                      ) : null}
                    </h2>
                    <p className="mt-0.5 text-sm text-muted">
                      {firstItem?.variant_name_snapshot || "Paket Standar"} · {detail.totalUnits}{" "}
                      unit
                    </p>
                    {awaitingInvoice ? (
                      <p className="mt-1.5 text-xs font-medium text-warning-ink">
                        Invoice revisi QRIS {awaitingInvoice.invoice_number} (
                        {formatRupiah(awaitingInvoice.fee_amount)}) menunggu pembayaran.
                      </p>
                    ) : readyActions.length > 0 ? (
                      <p className="mt-1.5 text-xs font-medium text-deep-sage">
                        Menunggu konfirmasi selesai Anda
                        {readyActions[0]?.autoInfo
                          ? ` · otomatis selesai ${readyActions[0].autoInfo.remainingLabel}`
                          : ""}
                      </p>
                    ) : liveUrl ? (
                      <p className="mt-1.5 text-xs font-medium text-deep-sage">
                        Link website undangan sudah siap
                      </p>
                    ) : order.return_date ? (
                      <p className="mt-1.5 text-xs text-muted">
                        Batas kembali properti:{" "}
                        <span className="font-medium text-charcoal">
                          {formatDateId(order.return_date)}
                        </span>
                      </p>
                    ) : null}
                  </div>

                  <div className="shrink-0 sm:text-right">
                    <p className="text-xs text-muted">Total</p>
                    <p className="text-lg font-semibold tabular-nums text-charcoal">
                      {formatRupiah(
                        Number(order.total) +
                          (revisionFeesByOrderId.get(order.id)?.paidFee ?? 0)
                      )}
                    </p>
                    {(revisionFeesByOrderId.get(order.id)?.paidFee ?? 0) > 0 ? (
                      <p className="text-[11px] tabular-nums text-muted">
                        Termasuk {revisionFeesByOrderId.get(order.id)!.paidCount}x revisi (
                        {formatRupiah(revisionFeesByOrderId.get(order.id)!.paidFee)})
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-3">
                  {awaitingInvoice ? (
                    <Link
                      href={`/pembayaran/revisi/${encodeURIComponent(awaitingInvoice.invoice_number)}`}
                      className="button-primary text-sm"
                    >
                      Bayar Invoice Revisi
                    </Link>
                  ) : paymentStatus === "unpaid" && order.order_status !== "cancelled" ? (
                    <Link
                      href={`/pembayaran/${encodeURIComponent(order.order_number)}`}
                      className="button-primary text-sm"
                    >
                      Bayar Sekarang
                    </Link>
                  ) : order.order_status !== "cancelled" ? (
                    readyActions.map((act) => (
                      <OrderCompleteButton
                        key={act.type}
                        orderNumber={order.order_number}
                        serviceType={isMixedCard ? act.type : undefined}
                        label={act.label}
                        className="button-primary text-sm"
                      />
                    ))
                  ) : null}
                  {liveUrl ? (
                    <a
                      href={liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="button-secondary text-sm"
                    >
                      <span>Buka Undangan</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                  <Link
                    href={`/akun/pesanan/${encodeURIComponent(order.order_number)}`}
                    className="button-secondary text-sm"
                  >
                    Lihat Detail
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
