"use client";

import Link from "next/link";
import { Printer } from "lucide-react";
import { Sparkline, SparklineAreaChart } from "@/components/admin/Sparkline";
import { formatDateId, formatRupiah, PAYMENT_STATUS_LABELS } from "@/lib/domain/orders";
import {
  type PaymentAnalyticsInput,
  type PaymentPeriodKey,
  type PaymentPeriodReport,
} from "@/lib/domain/analytics";
import type { PaymentStatus } from "@/types/database";

const PERIOD_OPTIONS: { key: PaymentPeriodKey; label: string }[] = [
  { key: "7d", label: "7 Hari" },
  { key: "30d", label: "30 Hari" },
  { key: "bulan", label: "Bulan Ini" },
  { key: "tahun", label: "Tahun Ini" },
  { key: "semua", label: "Semua" },
  { key: "kustom", label: "Kustom" },
];

export function PaymentAnalyticsReport({
  report,
  statusFilter,
  printedAtLabel,
  businessName,
}: {
  report: PaymentPeriodReport<PaymentAnalyticsInput>;
  statusFilter: string;
  printedAtLabel: string;
  businessName: string;
}) {
  const { buckets, totals, period, rangeLabel, startDateIso, endDateIso, filteredPayments } = report;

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

  const totalSeries = buckets.map((b) => b.totalCount);
  const paidCountSeries = buckets.map((b) => b.paidCount);
  const unpaidCountSeries = buckets.map((b) => b.unpaidCount);
  const paidAmountSeries = buckets.map((b) => b.paidAmount);
  const unpaidAmountSeries = buckets.map((b) => b.unpaidAmount);
  const taxSeries = buckets.map((b) => Math.round(b.paidAmount * 0.005));

  return (
    <div className="space-y-5">
      <div className="hidden border-b-2 border-charcoal pb-4 print:block">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-serif text-3xl font-medium text-charcoal">{businessName}</p>
            <h1 className="mt-1 text-lg font-semibold text-charcoal">
              Laporan Transaksi & Rekapitulasi Pajak
            </h1>
            <p className="mt-0.5 text-xs text-muted">Periode: {rangeLabel}</p>
          </div>
          <div className="text-right text-xs text-muted">
            <p>Tanggal cetak</p>
            <p className="font-medium text-charcoal">{printedAtLabel}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-paper p-4 sm:p-5 print:hidden">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label="Filter periode pembayaran" className="flex flex-wrap items-center gap-2">
            {PERIOD_OPTIONS.map((opt) => {
              const active = period === opt.key;
              return (
                <Link
                  key={opt.key}
                  href={buildPeriodHref(opt.key)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-[38px] items-center rounded-full border px-3.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? "border-deep-sage bg-deep-sage text-paper"
                      : "border-border-strong bg-paper text-charcoal hover:border-deep-sage"
                  }`}
                >
                  {opt.label}
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => window.print()}
            className="button-primary shrink-0"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Cetak PDF Pajak</span>
          </button>
        </div>

        {period === "kustom" ? (
          <form
            method="GET"
            action="/admin/pembayaran"
            className="flex flex-wrap items-end gap-3 border-t border-border pt-3"
          >
            <input type="hidden" name="periode" value="kustom" />
            {statusFilter && statusFilter !== "semua" ? (
              <input type="hidden" name="status" value={statusFilter} />
            ) : null}
            <div>
              <label htmlFor="pay-from" className="mb-1 block text-xs font-medium text-muted">
                Dari tanggal
              </label>
              <input
                id="pay-from"
                name="from"
                type="date"
                defaultValue={startDateIso}
                className="form-field !min-h-[40px] !py-1.5 !text-sm"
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
                className="form-field !min-h-[40px] !py-1.5 !text-sm"
              />
            </div>
            <button type="submit" className="button-secondary !min-h-[40px] !py-1.5">
              Terapkan
            </button>
          </form>
        ) : null}
      </div>

      <section
        aria-label="Ringkasan transaksi periode"
        className="print-avoid-break grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="flex items-end justify-between gap-2 rounded-[14px] border border-border bg-paper p-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Jumlah Transaksi</p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
              {totals.totalCount}
            </p>
            <p className="mt-1 text-xs text-muted">
              {totals.paidCount} lunas · {totals.unpaidCount} belum
            </p>
          </div>
          <Sparkline
            id="pay-kpi-count"
            values={totalSeries}
            stroke="#58634f"
            width={76}
            height={32}
            ariaLabel="Sparkline jumlah transaksi"
          />
        </div>

        <div className="flex items-end justify-between gap-2 rounded-[14px] border border-border bg-paper p-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Omzet Lunas</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums text-charcoal">
              {formatRupiah(totals.paidAmount)}
            </p>
            <p className="mt-1 text-xs text-muted">Dasar pajak</p>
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
            <p className="text-xs font-medium text-muted">Belum Terbayar</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums text-charcoal">
              {formatRupiah(totals.unpaidAmount)}
            </p>
            <p className="mt-1 text-xs text-muted">Belum lunas</p>
          </div>
          <Sparkline
            id="pay-kpi-unpaid"
            values={unpaidAmountSeries}
            stroke="#c99a92"
            width={72}
            height={32}
            ariaLabel="Sparkline nominal belum terbayar"
          />
        </div>

        <div className="flex items-end justify-between gap-2 rounded-[14px] border border-border bg-paper p-5">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted">Estimasi PPh (0,5%)</p>
            <p className="mt-1.5 text-xl font-semibold tabular-nums text-deep-sage">
              {formatRupiah(totals.estimatedTaxHalfPercent)}
            </p>
            <p className="mt-1 text-xs text-muted">PP 55/2022</p>
          </div>
          <Sparkline
            id="pay-kpi-tax"
            values={taxSeries}
            stroke="#87917a"
            width={72}
            height={32}
            ariaLabel="Sparkline estimasi PPh Final 0,5%"
          />
        </div>
      </section>

      <section className="print-avoid-break rounded-[14px] border border-border bg-paper p-5 sm:p-6">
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
            Tidak ada transaksi pada periode {rangeLabel}. Pilih rentang waktu lain untuk melihat grafik.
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
                stroke: "#c99a92",
                dashed: true,
              }}
              ariaLabel={`Grafik sparkline jumlah transaksi periode ${rangeLabel}: ${totals.totalCount} total transaksi.`}
            />
          </div>
        )}
      </section>

      <section className="hidden print:block">
        <h2 className="mb-3 text-sm font-semibold tracking-[0.06em] text-charcoal uppercase">
          Rincian Transaksi ({filteredPayments.length} data)
        </h2>
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-y border-charcoal bg-ivory">
              <th className="px-2 py-2 font-semibold">No</th>
              <th className="px-2 py-2 font-semibold">Tanggal</th>
              <th className="px-2 py-2 font-semibold">No. Pesanan</th>
              <th className="px-2 py-2 font-semibold">Pembeli</th>
              <th className="px-2 py-2 font-semibold">Metode</th>
              <th className="px-2 py-2 font-semibold">Status</th>
              <th className="px-2 py-2 text-right font-semibold">Nominal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredPayments.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-2 py-4 text-center text-muted">
                  Tidak ada transaksi pada periode ini.
                </td>
              </tr>
            ) : (
              filteredPayments.map((pay, idx) => {
                const statusLabel =
                  pay.orderStatus === "cancelled"
                    ? "Dibatalkan"
                    : PAYMENT_STATUS_LABELS[pay.payment_status as PaymentStatus] ||
                      pay.payment_status;
                return (
                  <tr key={pay.id} className="print-avoid-break">
                    <td className="px-2 py-1.5 tabular-nums">{idx + 1}</td>
                    <td className="px-2 py-1.5 whitespace-nowrap">
                      {formatDateId(pay.paid_at || pay.created_at)}
                    </td>
                    <td className="px-2 py-1.5 font-medium whitespace-nowrap">
                      {pay.orderNumber || "-"}
                    </td>
                    <td className="px-2 py-1.5">{pay.customerName || "Customer"}</td>
                    <td className="px-2 py-1.5 uppercase">{pay.method || "QRIS"}</td>
                    <td className="px-2 py-1.5">{statusLabel}</td>
                    <td className="px-2 py-1.5 text-right font-medium tabular-nums">
                      {formatRupiah(Number(pay.amount || 0))}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot className="border-t-2 border-charcoal text-xs">
            <tr>
              <td colSpan={6} className="px-2 py-2 text-right font-semibold">
                Total Omzet Lunas (Dasar Pajak)
              </td>
              <td className="px-2 py-2 text-right font-semibold tabular-nums">
                {formatRupiah(totals.paidAmount)}
              </td>
            </tr>
            <tr>
              <td colSpan={6} className="px-2 py-1.5 text-right font-semibold">
                Estimasi PPh Final UMKM (0,5%)
              </td>
              <td className="px-2 py-1.5 text-right font-semibold tabular-nums">
                {formatRupiah(totals.estimatedTaxHalfPercent)}
              </td>
            </tr>
          </tfoot>
        </table>

        <div className="print-avoid-break mt-10 flex justify-end">
          <div className="w-56 text-center text-xs">
            <p className="text-muted">{printedAtLabel}</p>
            <p className="mt-1 font-medium text-charcoal">Penanggung Jawab {businessName}</p>
            <div className="mt-14 border-t border-charcoal pt-1 text-muted">
              Tanda Tangan & Nama Terang
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
