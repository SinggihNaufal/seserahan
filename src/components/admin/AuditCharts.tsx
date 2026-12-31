import { formatRupiah } from "@/lib/domain/orders";
import { SparklineAreaChart } from "@/components/admin/Sparkline";
import type { DashboardAudit } from "@/lib/domain/analytics";

export function AuditCharts({ audit }: { audit: DashboardAudit }) {
  const trend = audit.monthlyTrend;
  const totalOrders6m = trend.reduce((sum, b) => sum + b.orderCount, 0);
  const peak = [...trend].sort((a, b) => b.orderCount - a.orderCount)[0];

  return (
    <section
      aria-label="Visualisasi audit pesanan dan pembeli"
      className="grid grid-cols-1 gap-5 xl:grid-cols-[1.35fr_0.95fr]"
    >
      <div className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="editorial-heading text-2xl">Tren Pesanan & Pembeli</h2>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-full bg-deep-sage" aria-hidden="true" />
              Pesanan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-0 w-4 border-t-2 border-dashed border-clay"
                aria-hidden="true"
              />
              Pembeli Unik
            </span>
          </div>
        </div>

        <div className="mt-4 w-full overflow-x-auto">
          <SparklineAreaChart
            id="audit-trend-sparkline"
            labels={trend.map((b) => b.label)}
            primary={{
              label: "pesanan",
              values: trend.map((b) => b.orderCount),
              stroke: "#58634f",
              formatTooltip: (val, label) => {
                const match = trend.find((b) => b.label === label);
                return `${label}: ${val} pesanan (${formatRupiah(match?.paidRevenue ?? 0)} lunas)`;
              },
            }}
            secondary={{
              label: "pembeli unik",
              values: trend.map((b) => b.uniqueBuyers),
              stroke: "#c99a92",
              dashed: true,
            }}
            ariaLabel={`Grafik sparkline tren pesanan dan pembeli unik 6 bulan terakhir. Total ${totalOrders6m} pesanan.`}
          />
        </div>

        {peak && peak.orderCount > 0 ? (
          <p className="mt-3 border-t border-border pt-3 text-xs text-muted">
            Puncak: <span className="font-semibold text-charcoal">{peak.label}</span> (
            {peak.orderCount} pesanan)
          </p>
        ) : null}
      </div>

      <div className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
        <h2 className="editorial-heading text-2xl">Status Pesanan & Audit Pembeli</h2>

        <div className="mt-4 space-y-3">
          {audit.statusBreakdown.map((item) => (
            <div key={item.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-charcoal">{item.label}</span>
                <span className="tabular-nums text-muted">
                  {item.count} ({item.percent}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${item.percent}%`, backgroundColor: item.color }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 border-t border-border pt-4">
          <p className="text-xs font-medium text-muted">Komposisi Layanan (Unit)</p>
          <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle">
            {audit.serviceMix.seserahanPercent > 0 ? (
              <div
                className="h-full bg-deep-sage"
                style={{ width: `${audit.serviceMix.seserahanPercent}%` }}
                title={`Hias dan Sewa Seserahan: ${audit.serviceMix.seserahanUnits} unit`}
              />
            ) : null}
            {audit.serviceMix.digitalPercent > 0 ? (
              <div
                className="h-full bg-clay"
                style={{ width: `${audit.serviceMix.digitalPercent}%` }}
                title={`Undangan Digital: ${audit.serviceMix.digitalUnits} unit`}
              />
            ) : null}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-deep-sage" aria-hidden="true" />
              Seserahan:{" "}
              <strong className="text-charcoal">{audit.serviceMix.seserahanUnits}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-clay" aria-hidden="true" />
              Undangan: <strong className="text-charcoal">{audit.serviceMix.digitalUnits}</strong>
            </span>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4 text-center">
          <div>
            <dt className="text-[11px] text-muted">Repeat Order</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums text-charcoal">
              {audit.buyerAudit.repeatBuyers}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-muted">Rasio Lunas</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums text-deep-sage">
              {audit.buyerAudit.settlementRatePercent}%
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
