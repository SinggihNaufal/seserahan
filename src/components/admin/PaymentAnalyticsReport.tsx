"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Lock,
  Sliders,
  Trash2,
  Users,
} from "lucide-react";
import {
  createPayoutBatchAction,
  deletePayoutBatchAction,
  distributePartnersByCapitalAction,
  distributePartnersEvenlyAction,
  togglePayoutItemStatusAction,
} from "@/app/admin/revenue-actions";
import { RevenueSharingManager } from "@/components/admin/RevenueSharingManager";
import { Sparkline, SparklineAreaChart } from "@/components/admin/Sparkline";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FilterPopover } from "@/components/ui/FilterPopover";
import { useToast } from "@/components/ui/Toast";
import {
  type PaymentAnalyticsInput,
  type PaymentPeriodKey,
  type PaymentPeriodReport,
} from "@/lib/domain/analytics";
import { formatDateId, formatRupiah } from "@/lib/domain/orders";
import {
  buildRevenueDistribution,
  computePartnerCumulativePayouts,
  formatPercentId,
  formatPayoutDestination,
  PARTNER_ROLE_LABELS,
  roundPercent,
  selectEvenShareTargetIds,
  type RevenueCostItem,
  type RevenuePartner,
  type RevenuePayoutBatch,
} from "@/lib/domain/revenueSharing";
import { exportPaymentReportPdf, exportPayoutBatchPdf } from "@/lib/pdf/paymentReportPdf";

const PERIOD_OPTIONS: { key: PaymentPeriodKey; label: string }[] = [
  { key: "7d", label: "7 Hari" },
  { key: "30d", label: "30 Hari" },
  { key: "bulan", label: "Bulan Ini" },
  { key: "tahun", label: "Tahun Ini" },
  { key: "semua", label: "Semua" },
];

export function PaymentAnalyticsReport({
  report,
  statusFilter,
  printedAtLabel,
  businessName,
  revenueConfig,
}: {
  report: PaymentPeriodReport<PaymentAnalyticsInput>;
  statusFilter: string;
  printedAtLabel: string;
  businessName: string;
  revenueConfig: {
    costItems: RevenueCostItem[];
    partners: RevenuePartner[];
    payoutBatches?: RevenuePayoutBatch[];
    migrationRequired: boolean;
    fixedCostMigrationRequired?: boolean;
    partnerBonusMigrationRequired?: boolean;
    partnerCapitalMigrationRequired?: boolean;
    payoutHistoryMigrationRequired?: boolean;
    loadError: string | null;
  };
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [managerOpen, setManagerOpen] = useState(false);
  const [managerTab, setManagerTab] = useState<"partners" | "costs">("partners");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingBatchId, setExportingBatchId] = useState<string | null>(null);
  const [confirmDistributeOpen, setConfirmDistributeOpen] = useState(false);
  const [confirmCapitalOpen, setConfirmCapitalOpen] = useState(false);
  const [confirmLockOpen, setConfirmLockOpen] = useState(false);
  const [deleteBatchTarget, setDeleteBatchTarget] = useState<RevenuePayoutBatch | null>(null);
  const [expandedBatchIds, setExpandedBatchIds] = useState<string[]>(() => {
    const first = revenueConfig.payoutBatches?.[0]?.id;
    return first ? [first] : [];
  });
  const [isPendingAction, startAction] = useTransition();

  const { buckets, totals, period, rangeLabel, startDateIso, endDateIso } = report;
  const payoutBatches = revenueConfig.payoutBatches ?? [];
  const cumulativePaidByPartner = computePartnerCumulativePayouts(payoutBatches);

  const distribution = buildRevenueDistribution(
    totals.paidAmount,
    revenueConfig.costItems,
    revenueConfig.partners
  );

  const evenTargetIds = selectEvenShareTargetIds(revenueConfig.partners);
  const activePartnerCount = revenueConfig.partners.filter((p) => p.isActive).length;
  const evenSkippedCount = Math.max(0, activePartnerCount - evenTargetIds.length);
  const capitalEligibleCount = revenueConfig.partners.filter(
    (p) => p.isActive && p.initialCapital > 0
  ).length;

  const hasFixedCycleItems =
    distribution.totalFixedCostAmount > 0 || distribution.totalPerformanceBonus > 0;
  const isNonMonthlyPeriod = period === "7d" || period === "tahun" || period === "semua";
  const showUnallocatedRow =
    distribution.unallocatedAmount > 0 || distribution.unallocatedPercent > 0;
  const footerPercentLabel = formatPercentId(
    showUnallocatedRow
      ? Math.min(100, roundPercent(distribution.totalPartnerPercent + distribution.unallocatedPercent))
      : distribution.totalPartnerPercent
  );

  function buildPeriodHref(nextPeriod: PaymentPeriodKey) {
    const p = new URLSearchParams();
    p.set("periode", nextPeriod);
    if (statusFilter && statusFilter !== "semua") p.set("status", statusFilter);
    if (nextPeriod === "kustom") {
      if (startDateIso) p.set("from", startDateIso);
      if (endDateIso) p.set("to", endDateIso);
    }
    return `/admin/pembayaran?${p.toString()}`;
  }

  function openManager(nextTab: "partners" | "costs") {
    setManagerTab(nextTab);
    setManagerOpen(true);
  }

  function toggleBatchExpanded(batchId: string) {
    setExpandedBatchIds((prev) =>
      prev.includes(batchId) ? prev.filter((id) => id !== batchId) : [...prev, batchId]
    );
  }

  function handleQuickDistributeEvenly() {
    setConfirmDistributeOpen(false);
    startAction(async () => {
      const result = await distributePartnersEvenlyAction();
      pushToast(result.message, result.status === "success" ? "success" : "error");
      if (result.status === "success") router.refresh();
    });
  }

  function handleQuickDistributeByCapital() {
    setConfirmCapitalOpen(false);
    startAction(async () => {
      const result = await distributePartnersByCapitalAction();
      pushToast(result.message, result.status === "success" ? "success" : "error");
      if (result.status === "success") router.refresh();
    });
  }

  function handleLockPayoutBatch() {
    setConfirmLockOpen(false);
    startAction(async () => {
      const result = await createPayoutBatchAction({
        periodKey: period,
        periodLabel: rangeLabel,
        startDate: startDateIso || "",
        endDate: endDateIso || "",
        grossRevenue: distribution.grossPaidRevenue,
        operationalAmount: distribution.totalOperationalAmount,
        netProfit: distribution.netProfit,
        totalBonus: distribution.totalPerformanceBonus,
        distributableProfit: distribution.distributableProfit,
        totalDistributed: distribution.totalDistributedAmount,
        unallocatedAmount: distribution.unallocatedAmount,
        note: hasFixedCycleItems
          ? "Potongan tetap dan bonus gaji dihitung 1 siklus periode."
          : "",
        items: distribution.partnerBreakdown.map((p) => ({
          partnerId: p.id,
          partnerName: p.name,
          partnerRole: p.role,
          initialCapital: p.initialCapital,
          capitalRatioPercent: p.capitalRatioPercent,
          bonusAmount: p.performanceBonus,
          sharePercent: p.sharePercent,
          shareAmount: p.shareAmount,
          totalAmount: p.amount,
          payoutDestination: formatPayoutDestination(p),
        })),
      });
      pushToast(result.message, result.status === "success" ? "success" : "error");
      if (result.status === "success") router.refresh();
    });
  }

  function handleToggleItemStatus(itemId: string, nextStatus: "pending" | "paid") {
    startAction(async () => {
      const result = await togglePayoutItemStatusAction(itemId, nextStatus);
      pushToast(result.message, result.status === "success" ? "success" : "error");
      if (result.status === "success") router.refresh();
    });
  }

  function handleDeleteBatch() {
    if (!deleteBatchTarget) return;
    const targetId = deleteBatchTarget.id;
    startAction(async () => {
      const result = await deletePayoutBatchAction(targetId);
      setDeleteBatchTarget(null);
      pushToast(result.message, result.status === "success" ? "success" : "error");
      if (result.status === "success") router.refresh();
    });
  }

  async function handleDownloadPdf() {
    if (exportingPdf || revenueConfig.loadError) return;
    setExportingPdf(true);
    try {
      await exportPaymentReportPdf({
        businessName,
        printedAtLabel: formatDateId(new Date().toISOString(), true) || printedAtLabel,
        report,
        distribution,
      });
      pushToast("Laporan PDF berhasil diunduh.", "success");
    } catch {
      pushToast("Gagal membuat file PDF. Silakan coba lagi.", "error");
    } finally {
      setExportingPdf(false);
    }
  }

  async function handleDownloadBatchPdf(batch: RevenuePayoutBatch) {
    if (exportingBatchId) return;
    setExportingBatchId(batch.id);
    try {
      await exportPayoutBatchPdf({
        businessName,
        printedAtLabel: formatDateId(new Date().toISOString(), true) || printedAtLabel,
        batch,
      });
      pushToast(`PDF arsip "${batch.periodLabel}" berhasil diunduh.`, "success");
    } catch {
      pushToast("Gagal membuat PDF arsip pencairan.", "error");
    } finally {
      setExportingBatchId(null);
    }
  }

  const paidCountSeries = buckets.map((b) => b.paidCount);
  const unpaidCountSeries = buckets.map((b) => b.unpaidCount);
  const paidAmountSeries = buckets.map((b) => b.paidAmount);
  const unpaidAmountSeries = buckets.map((b) => b.unpaidAmount);
  const opPctRatio = distribution.totalPercentCostPercent / 100;
  const fixedPerBucket =
    buckets.length > 0 ? distribution.totalFixedCostAmount / buckets.length : 0;
  const operationalSeries = buckets.map((b) =>
    Math.round(b.paidAmount * opPctRatio + fixedPerBucket)
  );
  const netProfitSeries = buckets.map((b, idx) =>
    Math.max(0, b.paidAmount - (operationalSeries[idx] ?? 0))
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border bg-paper px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-[0.12em] text-muted uppercase">
            Periode Laporan
          </p>
          <p className="truncate text-sm font-semibold text-charcoal">{rangeLabel}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <FilterPopover
            label="Filter periode pembayaran"
            title="Filter Periode Pembayaran"
            activeCount={period !== "semua" ? 1 : 0}
            widthClassName="w-[min(calc(100vw-2.5rem),340px)]"
          >
            {(close) => (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                    Pilihan Cepat
                  </p>
                  <nav
                    aria-label="Filter periode pembayaran"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {PERIOD_OPTIONS.map((opt) => {
                      const active = period === opt.key;
                      return (
                        <Link
                          key={opt.key}
                          href={buildPeriodHref(opt.key)}
                          onClick={close}
                          aria-current={active ? "page" : undefined}
                          className={`inline-flex min-h-[36px] items-center rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                            active
                              ? "border-deep-sage bg-deep-sage text-paper"
                              : "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
                          }`}
                        >
                          {opt.label}
                        </Link>
                      );
                    })}
                  </nav>
                </div>

                <form
                  method="GET"
                  action="/admin/pembayaran"
                  onSubmit={close}
                  className="space-y-3 border-t border-border pt-3"
                >
                  <p className="text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                    Rentang Tanggal Kustom
                  </p>
                  <input type="hidden" name="periode" value="kustom" />
                  {statusFilter && statusFilter !== "semua" ? (
                    <input type="hidden" name="status" value={statusFilter} />
                  ) : null}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pay-from" className="mb-1 block text-xs font-medium text-muted">
                        Dari tanggal
                      </label>
                      <input
                        id="pay-from"
                        name="from"
                        type="date"
                        defaultValue={startDateIso}
                        className="form-field sm:!min-h-[40px] sm:!py-1.5 sm:!text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="pay-to" className="mb-1 block text-xs font-medium text-muted">
                        Sampai tanggal
                      </label>
                      <input
                        id="pay-to"
                        name="to"
                        type="date"
                        defaultValue={endDateIso}
                        className="form-field sm:!min-h-[40px] sm:!py-1.5 sm:!text-sm"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {period !== "semua" ? (
                      <Link
                        href={buildPeriodHref("semua")}
                        onClick={close}
                        className="inline-flex min-h-[44px] items-center text-xs font-medium text-muted underline underline-offset-4 hover:text-charcoal"
                      >
                        Reset
                      </Link>
                    ) : (
                      <span />
                    )}
                    <button type="submit" className="button-primary text-xs sm:!min-h-[38px] sm:!py-1.5">
                      Terapkan
                    </button>
                  </div>
                </form>
              </div>
            )}
          </FilterPopover>

          <button
            type="button"
            onClick={() => openManager("partners")}
            className="button-secondary shrink-0"
          >
            <Sliders className="h-4 w-4" aria-hidden="true" />
            <span>Atur Bagi Hasil</span>
          </button>

          <button
            type="button"
            disabled={exportingPdf || Boolean(revenueConfig.loadError)}
            onClick={handleDownloadPdf}
            className="button-primary shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exportingPdf ? "Menyiapkan PDF..." : "Unduh Laporan PDF"}</span>
          </button>
        </div>
      </div>

      <section
        aria-label="Ringkasan keuangan periode"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="flex items-end justify-between gap-2 rounded-[14px] border border-border bg-paper p-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Omzet Lunas</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums text-charcoal">
              {formatRupiah(totals.paidAmount)}
            </p>
            <p className="mt-1 text-xs text-muted">
              {totals.paidCount} lunas · {totals.unpaidCount} belum
            </p>
          </div>
          <Sparkline
            id="pay-kpi-paid"
            values={paidAmountSeries}
            stroke="#58634f"
            width={72}
            height={32}
            ariaLabel="Sparkline omzet lunas"
          />
        </div>

        <div className="flex items-end justify-between gap-2 rounded-[14px] border border-border bg-paper p-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Biaya Operasional</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums text-charcoal">
              {formatRupiah(distribution.totalOperationalAmount)}
            </p>
            <p className="mt-1 text-xs text-muted">
              {distribution.totalFixedCostAmount > 0
                ? `${formatPercentId(distribution.effectiveOperationalPercent)} (termasuk tetap ${formatRupiah(distribution.totalFixedCostAmount)})`
                : `${formatPercentId(distribution.effectiveOperationalPercent)} dari omzet lunas`}
            </p>
          </div>
          <Sparkline
            id="pay-kpi-ops"
            values={operationalSeries}
            stroke="#8a5146"
            width={72}
            height={32}
            ariaLabel="Sparkline biaya operasional"
          />
        </div>

        <div className="flex items-end justify-between gap-2 rounded-[14px] border border-border bg-paper p-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Laba Bersih</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums text-deep-sage">
              {formatRupiah(distribution.netProfit)}
            </p>
            {distribution.deficitAmount > 0 ? (
              <p className="mt-1 text-xs font-medium text-danger-ink">
                Defisit operasional {formatRupiah(distribution.deficitAmount)}
              </p>
            ) : distribution.performanceDeficitAmount > 0 ? (
              <p className="mt-1 text-xs font-medium text-danger-ink">
                Terserap bonus gaji (kurang {formatRupiah(distribution.performanceDeficitAmount)})
              </p>
            ) : distribution.totalPerformanceBonus > 0 ? (
              <p className="mt-1 text-xs text-muted">
                Sisa bagi hasil {formatRupiah(distribution.distributableProfit)}
              </p>
            ) : (
              <p className="mt-1 text-xs text-muted">
                Siap dibagi ({distribution.partnerBreakdown.length} orang aktif)
              </p>
            )}
          </div>
          <Sparkline
            id="pay-kpi-net"
            values={netProfitSeries}
            stroke="#58634f"
            width={72}
            height={32}
            ariaLabel="Sparkline laba bersih"
          />
        </div>

        <div className="flex items-end justify-between gap-2 rounded-[14px] border border-border bg-paper p-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Belum Terbayar</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums text-charcoal">
              {formatRupiah(totals.unpaidAmount)}
            </p>
            <p className="mt-1 text-xs text-muted">
              {totals.unpaidCount} transaksi menunggu
            </p>
          </div>
          <Sparkline
            id="pay-kpi-unpaid"
            values={unpaidAmountSeries}
            stroke="#8a5146"
            width={72}
            height={32}
            ariaLabel="Sparkline nominal belum terbayar"
          />
        </div>
      </section>

      <section className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="editorial-heading text-2xl">
            Tren Jumlah Transaksi ({rangeLabel})
          </h2>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-full bg-deep-sage" aria-hidden="true" />
              Lunas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-0 w-4 border-t-2 border-dashed border-clay"
                aria-hidden="true"
              />
              Belum Lunas
            </span>
          </div>
        </div>

        {totals.totalCount === 0 ? (
          <p className="mt-6 rounded-xl bg-ivory px-4 py-8 text-center text-sm text-muted">
            Tidak ada transaksi pada periode {rangeLabel}. Pilih rentang waktu lain untuk melihat
            grafik.
          </p>
        ) : (
          <div className="mt-4 w-full overflow-x-auto">
            <SparklineAreaChart
              id="payment-trend-sparkline"
              labels={buckets.map((b) => b.label)}
              primary={{
                label: "lunas",
                values: paidCountSeries,
                stroke: "#58634f",
                formatTooltip: (val, label) => {
                  const match = buckets.find((b) => b.label === label);
                  return `${label}: ${val} lunas (${formatRupiah(match?.paidAmount ?? 0)})`;
                },
              }}
              secondary={{
                label: "belum lunas",
                values: unpaidCountSeries,
                stroke: "#8a5146",
                dashed: true,
              }}
              ariaLabel={`Grafik sparkline jumlah transaksi periode ${rangeLabel}: ${totals.totalCount} total transaksi.`}
            />
          </div>
        )}
      </section>

      <section
        aria-label="Rincian operasional dan bagi hasil"
        className="space-y-4 rounded-[14px] border border-border bg-paper p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="editorial-heading text-2xl">
              Operasional &amp; Bagi Hasil ({rangeLabel})
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Omzet Lunas {formatRupiah(distribution.grossPaidRevenue)} - Operasional{" "}
              {formatPercentId(distribution.effectiveOperationalPercent)} (
              {formatRupiah(distribution.totalOperationalAmount)}) = Laba Bersih{" "}
              <strong className="text-charcoal">{formatRupiah(distribution.netProfit)}</strong>
              {distribution.deficitAmount > 0 ? (
                <span className="ml-1 font-medium text-danger-ink">
                  (Defisit operasional {formatRupiah(distribution.deficitAmount)})
                </span>
              ) : null}
              {distribution.totalPerformanceBonus > 0 ? (
                <>
                  {" "}
                  · Bonus Gaji{" "}
                  <strong className="text-charcoal">
                    {formatRupiah(distribution.totalPerformanceBonus)}
                  </strong>{" "}
                  · Sisa Bagi Hasil{" "}
                  <strong className="text-deep-sage">
                    {formatRupiah(distribution.distributableProfit)}
                  </strong>
                </>
              ) : null}
              {distribution.totalInitialCapital > 0 ? (
                <>
                  {" "}
                  · Total Modal Awal{" "}
                  <strong className="text-charcoal">
                    {formatRupiah(distribution.totalInitialCapital)}
                  </strong>
                </>
              ) : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {capitalEligibleCount > 0 &&
            !revenueConfig.migrationRequired &&
            !revenueConfig.loadError ? (
              <button
                type="button"
                disabled={isPendingAction}
                onClick={() => setConfirmCapitalOpen(true)}
                className="button-secondary text-xs sm:!min-h-[38px] sm:!px-3.5 sm:!py-1.5"
              >
                Bagi Sesuai Modal
              </button>
            ) : null}
            {distribution.partnerBreakdown.length >= 2 &&
            !revenueConfig.migrationRequired &&
            !revenueConfig.loadError ? (
              <button
                type="button"
                disabled={isPendingAction}
                onClick={() => setConfirmDistributeOpen(true)}
                className="button-secondary text-xs sm:!min-h-[38px] sm:!px-3.5 sm:!py-1.5"
              >
                Bagi Rata
              </button>
            ) : null}
            {distribution.partnerBreakdown.length > 0 &&
            !revenueConfig.migrationRequired &&
            !revenueConfig.loadError ? (
              <button
                type="button"
                disabled={isPendingAction || Boolean(revenueConfig.payoutHistoryMigrationRequired)}
                onClick={() => setConfirmLockOpen(true)}
                className="button-primary text-xs sm:!min-h-[38px] sm:!px-3.5 sm:!py-1.5"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kunci Periode</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => openManager("costs")}
              className="button-secondary text-xs sm:!min-h-[38px] sm:!px-3.5 sm:!py-1.5"
            >
              Atur Operasional
            </button>
          </div>
        </div>

        {hasFixedCycleItems && isNonMonthlyPeriod ? (
          <div
            role="status"
            className="rounded-xl border border-warning bg-warning-bg px-4 py-2.5 text-xs leading-relaxed text-warning-ink"
          >
            Biaya operasional tetap dan bonus gaji dihitung <strong>1 siklus</strong> untuk periode{" "}
            <strong>{rangeLabel}</strong>. Untuk perhitungan yang akurat, gunakan filter{" "}
            <strong>Bulan Ini</strong>, <strong>30 Hari</strong>, atau{" "}
            <strong>Rentang Tanggal Kustom</strong> 1 siklus.
          </div>
        ) : null}

        {revenueConfig.loadError ? (
          <div
            role="alert"
            className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-xs leading-relaxed text-danger-ink"
          >
            {revenueConfig.loadError} Ekspor PDF dinonaktifkan sementara agar angka laporan tidak
            keliru.
          </div>
        ) : null}

        {revenueConfig.migrationRequired ? (
          <div
            role="alert"
            className="rounded-xl border border-warning bg-warning-bg px-4 py-3 text-xs leading-relaxed text-warning-ink"
          >
            Untuk menyimpan daftar pengelola/investor dan pos operasional ke database, jalankan{" "}
            <code className="font-semibold">supabase/migrations/0007_revenue_sharing.sql</code> di
            SQL Editor Supabase. Saat ini ditampilkan simulasi default operasional 20%.
          </div>
        ) : null}

        {distribution.performanceDeficitAmount > 0 ? (
          <div
            role="alert"
            className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-xs leading-relaxed text-danger-ink"
          >
            Total Bonus Gaji ({formatRupiah(distribution.totalPerformanceBonus)}) melebihi Laba
            Bersih ({formatRupiah(distribution.netProfit)}) sebesar{" "}
            <strong>{formatRupiah(distribution.performanceDeficitAmount)}</strong>. Sisa laba bagi
            hasil (%) periode ini menjadi Rp0.
          </div>
        ) : null}

        {distribution.costBreakdown.length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {distribution.costBreakdown.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-[10px] bg-ivory px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-charcoal">{item.name}</p>
                  <p className="text-[11px] text-muted">
                    {item.amountType === "fixed"
                      ? `Tetap${distribution.grossPaidRevenue > 0 ? ` · ~${formatPercentId(item.effectivePercent)}` : ""}`
                      : formatPercentId(item.percent)}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-charcoal">
                  {formatRupiah(item.amount)}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {distribution.partnerBreakdown.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-ivory/60 px-5 py-8 text-center">
            <Users className="h-6 w-6 text-deep-sage" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-charcoal">
              Belum ada pengelola atau investor aktif
            </p>
            <p className="mt-1 max-w-md text-xs text-muted">
              Tambahkan nama, peran, modal awal, gaji/bonus, persentase bagi hasil, serta rekening
              atau e-wallet agar pembagian otomatis terhitung dan masuk ke laporan PDF.
            </p>
            <button
              type="button"
              onClick={() => openManager("partners")}
              className="button-primary mt-4 !min-h-[40px] text-xs"
            >
              Tambah Pengelola / Investor
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-2.5 md:hidden">
              {distribution.partnerBreakdown.map((partner) => {
                const paidCumulative = cumulativePaidByPartner[partner.id] ?? 0;
                const roiPct =
                  partner.initialCapital > 0 && paidCumulative > 0
                    ? roundPercent((paidCumulative / partner.initialCapital) * 100)
                    : 0;
                return (
                  <div
                    key={partner.id}
                    className="rounded-[12px] border border-border bg-paper p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-charcoal">{partner.name}</p>
                        <p className="text-xs text-muted">
                          {PARTNER_ROLE_LABELS[partner.role]}
                          {partner.note ? ` · ${partner.note}` : ""}
                        </p>
                      </div>
                      <span className="status-badge shrink-0 bg-ivory text-deep-sage tabular-nums">
                        {formatPercentId(partner.sharePercent)}
                      </span>
                    </div>
                    <div className="mt-2.5 space-y-1 border-t border-border pt-2.5 text-xs">
                      {partner.initialCapital > 0 ? (
                        <div className="flex items-center justify-between text-muted">
                          <span>Modal Awal</span>
                          <span className="text-right font-medium tabular-nums text-charcoal">
                            {formatRupiah(partner.initialCapital)}
                            {partner.capitalRatioPercent > 0
                              ? ` (${formatPercentId(partner.capitalRatioPercent)})`
                              : ""}
                            {roiPct > 0 ? (
                              <span className="block text-[11px] text-deep-sage">
                                Balik modal {formatPercentId(roiPct)}
                              </span>
                            ) : null}
                          </span>
                        </div>
                      ) : null}
                      {partner.performanceBonus > 0 ? (
                        <div className="flex items-center justify-between text-muted">
                          <span>Bonus Gaji</span>
                          <span className="font-medium tabular-nums text-charcoal">
                            {formatRupiah(partner.performanceBonus)}
                          </span>
                        </div>
                      ) : null}
                      <div className="flex items-center justify-between text-muted">
                        <span>Bagi Hasil ({formatPercentId(partner.sharePercent)})</span>
                        <span className="font-medium tabular-nums text-charcoal">
                          {formatRupiah(partner.shareAmount)}
                        </span>
                      </div>
                      <div className="flex items-end justify-between gap-2 pt-1">
                        <p className="min-w-0 truncate text-muted">
                          {formatPayoutDestination(partner)}
                        </p>
                        <p className="shrink-0 text-sm font-semibold tabular-nums text-deep-sage">
                          {formatRupiah(partner.amount)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
              {showUnallocatedRow ? (
                <div className="rounded-[12px] border border-border bg-ivory/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-charcoal">
                      Kas Cadangan / Belum Dialokasikan
                    </p>
                    <span className="text-xs font-medium tabular-nums text-muted">
                      {formatPercentId(distribution.unallocatedPercent)}
                    </span>
                  </div>
                  <p className="mt-1 text-right text-sm font-semibold tabular-nums text-charcoal">
                    {formatRupiah(distribution.unallocatedAmount)}
                  </p>
                </div>
              ) : null}
              <div className="flex items-center justify-between rounded-[12px] bg-linen px-4 py-3 text-sm font-semibold text-charcoal">
                <span>
                  {distribution.performanceDeficitAmount > 0
                    ? "Total Hak Diterima"
                    : `Total Laba Bersih (${footerPercentLabel})`}
                </span>
                <span className="tabular-nums">
                  {formatRupiah(
                    distribution.performanceDeficitAmount > 0
                      ? distribution.totalDistributedAmount
                      : distribution.netProfit
                  )}
                </span>
              </div>
            </div>

            <div className="hidden overflow-x-auto rounded-[12px] border border-border md:block">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-ivory text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                    <th className="px-4 py-3">Nama &amp; Peran</th>
                    <th className="px-4 py-3">Rekening / E-Wallet</th>
                    <th className="px-4 py-3 text-right">Modal Awal</th>
                    <th className="px-4 py-3 text-right">Bonus Gaji</th>
                    <th className="px-4 py-3 text-right">Porsi</th>
                    <th className="px-4 py-3 text-right">Bagi Hasil</th>
                    <th className="px-4 py-3 text-right">Total Diterima</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {distribution.partnerBreakdown.map((partner) => {
                    const paidCumulative = cumulativePaidByPartner[partner.id] ?? 0;
                    const roiPct =
                      partner.initialCapital > 0 && paidCumulative > 0
                        ? roundPercent((paidCumulative / partner.initialCapital) * 100)
                        : 0;
                    return (
                      <tr key={partner.id} className="bg-paper">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-charcoal">{partner.name}</p>
                          <p className="text-xs text-muted">
                            {PARTNER_ROLE_LABELS[partner.role]}
                            {partner.note ? ` · ${partner.note}` : ""}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-charcoal">
                          {formatPayoutDestination(partner)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-charcoal">
                          {partner.initialCapital > 0 ? (
                            <>
                              <p>{formatRupiah(partner.initialCapital)}</p>
                              <p className="text-[11px] text-muted">
                                {formatPercentId(partner.capitalRatioPercent)} modal
                                {roiPct > 0 ? ` · ROI ${formatPercentId(roiPct)}` : ""}
                              </p>
                            </>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-charcoal">
                          {partner.performanceBonus > 0
                            ? formatRupiah(partner.performanceBonus)
                            : "-"}
                        </td>
                        <td className="px-4 py-3 text-right font-medium tabular-nums text-charcoal">
                          {formatPercentId(partner.sharePercent)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-charcoal">
                          {formatRupiah(partner.shareAmount)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-deep-sage">
                          {formatRupiah(partner.amount)}
                        </td>
                      </tr>
                    );
                  })}

                  {showUnallocatedRow ? (
                    <tr className="bg-ivory/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-charcoal">
                          Kas Cadangan / Belum Dialokasikan
                        </p>
                        <p className="text-xs text-muted">Tersimpan di kas usaha</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">Saldo kas</td>
                      <td className="px-4 py-3 text-right text-muted">-</td>
                      <td className="px-4 py-3 text-right text-muted">-</td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums text-muted">
                        {formatPercentId(distribution.unallocatedPercent)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-charcoal">
                        {formatRupiah(distribution.unallocatedAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-charcoal">
                        {formatRupiah(distribution.unallocatedAmount)}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border bg-linen text-sm font-semibold text-charcoal">
                    <td className="px-4 py-3" colSpan={2}>
                      {distribution.performanceDeficitAmount > 0
                        ? "Total Hak Diterima"
                        : "Total Laba Bersih"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatRupiah(distribution.totalInitialCapital)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatRupiah(distribution.totalPerformanceBonus)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{footerPercentLabel}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatRupiah(distribution.distributableProfit)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatRupiah(
                        distribution.performanceDeficitAmount > 0
                          ? distribution.totalDistributedAmount
                          : distribution.netProfit
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}

        {distribution.inactivePartnerCount > 0 ? (
          <p className="text-xs text-muted">
            {distribution.inactivePartnerCount} orang berstatus nonaktif tidak diikutkan dalam
            pembagian periode ini.
          </p>
        ) : null}
      </section>

      <section
        aria-label="Riwayat pencairan dan status transfer"
        className="space-y-4 rounded-[14px] border border-border bg-paper p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="editorial-heading text-2xl">Riwayat Pencairan &amp; Status Transfer</h2>
            <p className="mt-1 text-xs text-muted">
              Arsip periode yang dikunci agar angka historis tidak berubah saat komposisi investor
              atau gaji diperbarui di bulan berikutnya.
            </p>
          </div>
          <span className="status-badge bg-ivory text-charcoal tabular-nums">
            {payoutBatches.length} arsip
          </span>
        </div>

        {revenueConfig.payoutHistoryMigrationRequired ? (
          <div
            role="alert"
            className="rounded-xl border border-warning bg-warning-bg px-4 py-3 text-xs leading-relaxed text-warning-ink"
          >
            Untuk mengaktifkan fitur <strong>Riwayat Pencairan &amp; Status Transfer</strong>,
            jalankan{" "}
            <code className="font-semibold">
              supabase/migrations/0011_payroll_bonuses_and_payouts.sql
            </code>{" "}
            di SQL Editor Supabase.
          </div>
        ) : payoutBatches.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border-strong bg-ivory/60 px-4 py-6 text-center text-xs text-muted">
            Belum ada periode pencairan yang dikunci. Klik tombol{" "}
            <strong className="text-charcoal">Kunci Periode</strong> di atas setelah angka sudah
            sesuai.
          </p>
        ) : (
          <div className="space-y-3">
            {payoutBatches.map((batch) => {
              const expanded = expandedBatchIds.includes(batch.id);
              const paidCount = batch.items.filter((i) => i.transferStatus === "paid").length;
              const allPaid = batch.items.length > 0 && paidCount === batch.items.length;
              return (
                <article
                  key={batch.id}
                  className="overflow-hidden rounded-[12px] border border-border bg-paper"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-ivory/70 px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-charcoal">{batch.periodLabel}</p>
                        <span
                          className={`status-badge ${
                            allPaid
                              ? "bg-success-bg text-success-ink"
                              : "bg-warning-bg text-warning-ink"
                          }`}
                        >
                          {paidCount}/{batch.items.length} sudah transfer
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        Dikunci {formatDateId(batch.createdAt, true)} · Total dibagikan{" "}
                        <strong className="text-charcoal tabular-nums">
                          {formatRupiah(batch.totalDistributed)}
                        </strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={exportingBatchId === batch.id}
                        onClick={() => handleDownloadBatchPdf(batch)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-button-secondary-border bg-button-secondary px-3 text-xs font-medium text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{exportingBatchId === batch.id ? "PDF..." : "PDF Arsip"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPendingAction}
                        onClick={() => setDeleteBatchTarget(batch)}
                        aria-label={`Hapus arsip ${batch.periodLabel}`}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-danger/70 bg-danger-bg px-3 text-xs font-medium text-danger-ink hover:border-danger hover:bg-danger-bg-hover"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleBatchExpanded(batch.id)}
                        aria-expanded={expanded}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-border bg-paper px-3 text-xs font-medium text-charcoal hover:bg-ivory"
                      >
                        <span>{expanded ? "Tutup" : "Rincian"}</span>
                        {expanded ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {expanded ? (
                    <ul className="divide-y divide-border px-4">
                      {batch.items.map((item) => {
                        const isPaid = item.transferStatus === "paid";
                        return (
                          <li
                            key={item.id}
                            className="flex flex-col gap-2.5 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-charcoal">
                                {item.partnerName}{" "}
                                <span className="text-xs font-normal text-muted">
                                  ({PARTNER_ROLE_LABELS[item.partnerRole]})
                                </span>
                              </p>
                              <p className="mt-0.5 text-muted">
                                {item.payoutDestination}
                                {item.bonusAmount > 0
                                  ? ` · Bonus Gaji ${formatRupiah(item.bonusAmount)}`
                                  : ""}
                                {item.sharePercent > 0
                                  ? ` · Bagi hasil ${formatPercentId(item.sharePercent)} (${formatRupiah(item.shareAmount)})`
                                  : ""}
                              </p>
                              {isPaid && item.paidAt ? (
                                <p className="mt-0.5 text-[11px] text-success-ink">
                                  Ditransfer {formatDateId(item.paidAt, true)}
                                </p>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
                              <span className="text-sm font-semibold tabular-nums text-deep-sage">
                                {formatRupiah(item.totalAmount)}
                              </span>
                              <button
                                type="button"
                                disabled={isPendingAction}
                                onClick={() =>
                                  handleToggleItemStatus(item.id, isPaid ? "pending" : "paid")
                                }
                                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                                  isPaid
                                    ? "border-success bg-success-bg text-success-ink hover:opacity-90"
                                    : "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
                                }`}
                              >
                                {isPaid ? (
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                <span>{isPaid ? "Sudah Transfer" : "Tandai Transfer"}</span>
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <RevenueSharingManager
        open={managerOpen}
        initialTab={managerTab}
        onClose={() => setManagerOpen(false)}
        costItems={revenueConfig.costItems}
        partners={revenueConfig.partners}
        rangeLabel={rangeLabel}
        distribution={distribution}
        migrationRequired={revenueConfig.migrationRequired}
        fixedCostMigrationRequired={Boolean(revenueConfig.fixedCostMigrationRequired)}
        partnerBonusMigrationRequired={Boolean(revenueConfig.partnerBonusMigrationRequired)}
        partnerCapitalMigrationRequired={Boolean(revenueConfig.partnerCapitalMigrationRequired)}
      />

      <ConfirmDialog
        open={confirmCapitalOpen}
        title="Sesuaikan porsi sesuai modal awal?"
        description={`Porsi bagi hasil (%) untuk ${capitalEligibleCount} orang bermodal akan dihitung ulang proporsional terhadap Modal Awal (total tepat 100%). Penerima tanpa modal menjadi 0%. Bonus gaji tidak berubah.`}
        confirmLabel="Ya, Bagi Sesuai Modal"
        cancelLabel="Batal"
        pending={isPendingAction}
        onConfirm={handleQuickDistributeByCapital}
        onCancel={() => {
          if (!isPendingAction) setConfirmCapitalOpen(false);
        }}
      />

      <ConfirmDialog
        open={confirmDistributeOpen}
        title="Bagi rata porsi sekarang?"
        description={
          evenSkippedCount > 0
            ? `Porsi persentase (%) untuk ${evenTargetIds.length} pemegang porsi akan dibagi rata (total tepat 100%). ${evenSkippedCount} pekerja khusus bonus gaji tetap 0%. Bonus gaji tidak berubah.`
            : `Hanya porsi persentase (%) untuk ${evenTargetIds.length} orang aktif yang diubah menjadi pembagian rata (total tepat 100%). Bonus gaji tidak berubah.`
        }
        confirmLabel="Ya, Bagi Rata"
        cancelLabel="Batal"
        pending={isPendingAction}
        onConfirm={handleQuickDistributeEvenly}
        onCancel={() => {
          if (!isPendingAction) setConfirmDistributeOpen(false);
        }}
      />

      <ConfirmDialog
        open={confirmLockOpen}
        title="Kunci & simpan arsip pencairan?"
        description={`Ringkasan periode "${rangeLabel}" (${distribution.partnerBreakdown.length} penerima, total dibagikan ${formatRupiah(distribution.totalDistributedAmount)}) akan disimpan sebagai arsip tetap sehingga Anda bisa menandai status transfer tiap orang.`}
        confirmLabel="Ya, Kunci Periode"
        cancelLabel="Batal"
        pending={isPendingAction}
        onConfirm={handleLockPayoutBatch}
        onCancel={() => {
          if (!isPendingAction) setConfirmLockOpen(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteBatchTarget)}
        title="Hapus arsip pencairan?"
        description={`Arsip "${deleteBatchTarget?.periodLabel || ""}" beserta status transfer di dalamnya akan dihapus.`}
        confirmLabel="Ya, Hapus Arsip"
        cancelLabel="Batal"
        destructive
        pending={isPendingAction}
        onConfirm={handleDeleteBatch}
        onCancel={() => {
          if (!isPendingAction) setDeleteBatchTarget(null);
        }}
      />
    </div>
  );
}
