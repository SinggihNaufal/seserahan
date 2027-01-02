import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import {
  buildPaymentPeriodReport,
  isPaymentSettled,
  type PaymentAnalyticsInput,
} from "@/lib/domain/analytics";
import { formatDateId, formatRupiah } from "@/lib/domain/orders";
import { listPaidExtraRevisionInvoices } from "@/lib/data/invitationRevisions";
import { getRevenueSharingConfig } from "@/lib/data/revenueSharing";
import { getBusinessConfig } from "@/lib/supabase/env";
import { PaymentAnalyticsReport } from "@/components/admin/PaymentAnalyticsReport";
import { PaymentConfirmButton } from "@/components/admin/PaymentConfirmButton";
import { PaymentStatusBadge } from "@/components/ui/OrderStatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import type { PaymentStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Pembayaran",
};

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; periode?: string; from?: string; to?: string }>;
}) {
  await requireAdmin("/admin/pembayaran");
  const params = await searchParams;
  const filter =
    params.status === "lunas" || params.status === "belum" ? params.status : "semua";

  const supabase = await createClient();

  const [{ data: payments, error: paymentsError }, revisionInvoicesRes, revenueConfig] =
    await Promise.all([
      supabase
        .from("payments")
        .select(
          "id, order_id, amount, payment_status, is_demo, paid_at, created_at, order:orders(id, order_number, customer_name, order_status)"
        )
        .order("created_at", { ascending: false }),
      listPaidExtraRevisionInvoices(),
      getRevenueSharingConfig(),
    ]);

  const orderPayments = (payments ?? []).map((pay) => {
    const ord = Array.isArray(pay.order) ? pay.order[0] : pay.order;
    return {
      ...pay,
      orderId: ord?.id ? String(ord.id) : "",
      orderNumber: ord?.order_number ? String(ord.order_number) : "",
      customerName: ord?.customer_name ? String(ord.customer_name) : "Customer",
      orderStatus: ord?.order_status ? String(ord.order_status) : null,
      method: "QRIS",
      revisionId: undefined as string | undefined,
      parentOrderNumber: undefined as string | undefined,
    } as PaymentAnalyticsInput & {
      orderId: string;
      is_demo?: boolean;
      revisionId?: string;
      parentOrderNumber?: string;
    };
  });

  const normalizedPayments = [
    ...orderPayments,
    ...revisionInvoicesRes.invoices.map((inv) => ({
      ...inv,
      revisionId: inv.revisionId,
      parentOrderNumber: inv.parentOrderNumber,
    })),
  ].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const report = buildPaymentPeriodReport(normalizedPayments, {
    period: params.periode,
    from: params.from,
    to: params.to,
  });

  const periodPayments = report.filteredPayments;
  const activePeriodPayments = periodPayments.filter((p) => p.orderStatus !== "cancelled");
  const paidList = activePeriodPayments.filter((p) => isPaymentSettled(p.payment_status));
  const unpaidList = activePeriodPayments.filter((p) => !isPaymentSettled(p.payment_status));
  const list =
    filter === "lunas" ? paidList : filter === "belum" ? unpaidList : periodPayments;

  function buildStatusHref(nextStatus: string) {
    const p = new URLSearchParams();
    if (report.period !== "semua") p.set("periode", report.period);
    if (report.period === "kustom") {
      if (report.startDateIso) p.set("from", report.startDateIso);
      if (report.endDateIso) p.set("to", report.endDateIso);
    }
    if (nextStatus !== "semua") p.set("status", nextStatus);
    const qs = p.toString();
    return qs ? `/admin/pembayaran?${qs}` : "/admin/pembayaran";
  }

  const printedAtLabel = formatDateId(new Date().toISOString(), true);
  const businessName = getBusinessConfig().name;

  return (
    <div className="space-y-6">
      <header className="print:hidden">
        <h1 className="editorial-heading text-3xl sm:text-4xl">Pembayaran</h1>
      </header>

      {paymentsError ? (
        <div
          role="alert"
          className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
        >
          Gagal memuat data pembayaran dari database. Silakan muat ulang halaman.
        </div>
      ) : null}

      <PaymentAnalyticsReport
        report={report}
        statusFilter={filter}
        printedAtLabel={printedAtLabel}
        businessName={businessName}
        revenueConfig={revenueConfig}
      />

      <div className="flex flex-wrap items-center gap-4 border-b border-border print:hidden">
        <nav
          aria-label="Filter status pembayaran"
          className="flex flex-wrap items-center gap-x-6 gap-y-1"
        >
          {[
            { key: "semua", label: `Semua (${periodPayments.length})`, href: buildStatusHref("semua") },
            {
              key: "lunas",
              label: `Lunas (${paidList.length})`,
              href: buildStatusHref("lunas"),
            },
            {
              key: "belum",
              label: `Belum Lunas (${unpaidList.length})`,
              href: buildStatusHref("belum"),
            },
          ].map((tab) => {
            const active = filter === tab.key;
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
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="print:hidden">
        {list.length === 0 ? (
          <EmptyState
            title="Belum ada catatan pembayaran"
            description={
              filter === "semua"
                ? `Tidak ada transaksi pada periode ${report.rangeLabel}.`
                : "Tidak ada transaksi pada filter status pembayaran ini."
            }
            actionLabel={filter === "semua" ? undefined : "Lihat Semua Status"}
            actionHref={filter === "semua" ? undefined : buildStatusHref("semua")}
          />
        ) : (
          <div className="space-y-3">
            {list.map((pay) => {
              const settled = isPaymentSettled(pay.payment_status);
              return (
                <article
                  key={pay.id}
                  className="flex flex-col gap-3 rounded-[14px] border border-border bg-paper p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {pay.orderId ? (
                        <Link
                          href={`/admin/pesanan/${pay.orderId}`}
                          className="font-semibold text-deep-sage hover:underline"
                        >
                          {pay.orderNumber}
                        </Link>
                      ) : (
                        <span className="font-semibold text-charcoal">Order tidak tersedia</span>
                      )}
                      <span className="text-xs text-muted uppercase">{pay.method || "QRIS"}</span>
                    </div>
                    <p className="mt-0.5 text-sm text-muted">
                      {pay.customerName || "Customer"}
                      {pay.parentOrderNumber ? ` · Pesanan ${pay.parentOrderNumber}` : ""} ·{" "}
                      {formatDateId(pay.paid_at || pay.created_at, true)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {pay.orderStatus === "cancelled" ? (
                      <span className="status-badge bg-danger-bg text-danger-ink">
                        Dibatalkan
                      </span>
                    ) : (
                      <PaymentStatusBadge
                        status={pay.payment_status as PaymentStatus}
                        isDemo={Boolean(pay.is_demo)}
                      />
                    )}
                    <span className="font-semibold tabular-nums text-charcoal">
                      {formatRupiah(Number(pay.amount))}
                    </span>
                    {!settled && pay.orderId && pay.orderStatus !== "cancelled" ? (
                      <PaymentConfirmButton
                        paymentId={pay.id}
                        orderId={pay.orderId}
                        orderNumber={pay.orderNumber || "Pesanan"}
                        revisionId={pay.revisionId}
                      />
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
