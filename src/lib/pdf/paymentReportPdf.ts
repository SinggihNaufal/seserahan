"use client";

import type { jsPDF as JsPdfInstance } from "jspdf";
import type { PaymentAnalyticsInput, PaymentPeriodReport } from "@/lib/domain/analytics";
import {
  formatDateId,
  formatRupiah,
  PAYMENT_STATUS_LABELS,
  slugify,
} from "@/lib/domain/orders";
import {
  formatPercentId,
  formatPayoutDestination,
  PARTNER_ROLE_LABELS,
  roundPercent,
  type RevenueDistributionSummary,
  type RevenuePayoutBatch,
} from "@/lib/domain/revenueSharing";
import type { PaymentStatus } from "@/types/database";

type JsPdfWithTable = JsPdfInstance & {
  lastAutoTable?: { finalY?: number };
};

const SAGE_RGB: [number, number, number] = [88, 99, 79];
const CHARCOAL_RGB: [number, number, number] = [41, 43, 39];
const MUTED_RGB: [number, number, number] = [92, 94, 85];
const IVORY_RGB: [number, number, number] = [247, 244, 236];
const LINEN_RGB: [number, number, number] = [233, 235, 227];
const BORDER_RGB: [number, number, number] = [214, 209, 198];

function getNextY(doc: JsPdfWithTable, fallback: number): number {
  return (doc.lastAutoTable?.finalY ?? fallback) + 8;
}

function drawSectionHeading(doc: JsPdfWithTable, title: string, y: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  let startY = y;
  if (startY > pageHeight - 48) {
    doc.addPage();
    startY = 18;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...CHARCOAL_RGB);
  doc.text(title, 14, startY);
  return startY + 3.5;
}

function stampPdfFooters(doc: JsPdfWithTable, businessName: string, subtitle: string) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setDrawColor(...BORDER_RGB);
    doc.setLineWidth(0.2);
    doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_RGB);
    doc.text(`${businessName} · ${subtitle}`, marginX, pageHeight - 7.5);
    doc.text(`Halaman ${i} dari ${pageCount}`, pageWidth - marginX, pageHeight - 7.5, {
      align: "right",
    });
  }
}

export async function exportPaymentReportPdf({
  businessName,
  printedAtLabel,
  report,
  distribution,
}: {
  businessName: string;
  printedAtLabel: string;
  report: PaymentPeriodReport<PaymentAnalyticsInput>;
  distribution: RevenueDistributionSummary;
}): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  }) as JsPdfWithTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  doc.setFont("times", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...CHARCOAL_RGB);
  doc.text(businessName, marginX, 19);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...SAGE_RGB);
  doc.text("LAPORAN KEUANGAN & BAGI HASIL", marginX, 25);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED_RGB);
  doc.text(`Periode: ${report.rangeLabel}`, marginX, 30);

  doc.text("Tanggal cetak", pageWidth - marginX, 21, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...CHARCOAL_RGB);
  doc.text(printedAtLabel, pageWidth - marginX, 26, { align: "right" });

  doc.setDrawColor(...SAGE_RGB);
  doc.setLineWidth(0.7);
  doc.line(marginX, 33.5, pageWidth - marginX, 33.5);

  let cursorY = drawSectionHeading(doc, "1. Ringkasan Keuangan Periode", 41);

  const summaryRows: [string, string, string, string][] = [
    [
      "Jumlah Transaksi",
      `${report.totals.totalCount} (${report.totals.paidCount} lunas, ${report.totals.unpaidCount} belum)`,
      "Omzet Lunas",
      formatRupiah(report.totals.paidAmount),
    ],
    [
      `Biaya Operasional (${formatPercentId(distribution.effectiveOperationalPercent)})`,
      formatRupiah(distribution.totalOperationalAmount),
      "Laba Bersih Siap Bagi",
      formatRupiah(distribution.netProfit),
    ],
    [
      "Total Dibagikan",
      formatRupiah(distribution.totalDistributedAmount),
      "Belum Terbayar",
      formatRupiah(report.totals.unpaidAmount),
    ],
  ];

  if (distribution.totalInitialCapital > 0) {
    summaryRows.push([
      "Total Modal Awal",
      formatRupiah(distribution.totalInitialCapital),
      "Penerima Aktif",
      `${distribution.partnerBreakdown.length} orang`,
    ]);
  }

  if (distribution.totalPerformanceBonus > 0) {
    summaryRows.push([
      "Total Bonus Gaji",
      formatRupiah(distribution.totalPerformanceBonus),
      "Sisa Laba Bagi Hasil (%)",
      formatRupiah(distribution.distributableProfit),
    ]);
  }

  if (distribution.performanceDeficitAmount > 0) {
    summaryRows.push([
      "Defisit Bonus Gaji",
      formatRupiah(distribution.performanceDeficitAmount),
      "Status Bagi Hasil (%)",
      "Rp0 (laba terserap bonus)",
    ]);
  }

  if (distribution.unallocatedAmount > 0 || distribution.unallocatedPercent > 0) {
    summaryRows.push([
      `Sisa Kas Cadangan (${formatPercentId(distribution.unallocatedPercent)})`,
      formatRupiah(distribution.unallocatedAmount),
      "Sisa Laba Bagi Hasil",
      formatRupiah(distribution.distributableProfit),
    ]);
  }

  if (distribution.deficitAmount > 0) {
    summaryRows.push([
      "Defisit Operasional",
      formatRupiah(distribution.deficitAmount),
      "Status Laba",
      "Belum cukup menutup biaya",
    ]);
  }

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 18 },
    theme: "grid",
    body: summaryRows,
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 3,
      lineColor: BORDER_RGB,
      lineWidth: 0.2,
      textColor: CHARCOAL_RGB,
    },
    columnStyles: {
      0: { fillColor: IVORY_RGB, fontStyle: "bold", textColor: MUTED_RGB, cellWidth: 46 },
      1: { fontStyle: "bold", halign: "right", cellWidth: 45 },
      2: { fillColor: IVORY_RGB, fontStyle: "bold", textColor: MUTED_RGB, cellWidth: 46 },
      3: { fontStyle: "bold", halign: "right", cellWidth: 45 },
    },
  });

  if (distribution.totalFixedCostAmount > 0 || distribution.totalPerformanceBonus > 0) {
    const noteY = getNextY(doc, cursorY) - 4;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_RGB);
    doc.text(
      "Catatan: Biaya operasional tetap dan bonus gaji dihitung 1 siklus untuk periode yang tertera di atas.",
      marginX,
      noteY
    );
    cursorY = drawSectionHeading(doc, "2. Rincian Biaya Operasional", noteY + 7);
  } else {
    cursorY = drawSectionHeading(doc, "2. Rincian Biaya Operasional", getNextY(doc, cursorY));
  }

  const costBody =
    distribution.costBreakdown.length === 0
      ? [["-", "Tidak ada pos biaya operasional aktif", "-", "-", "0%", formatRupiah(0)]]
      : distribution.costBreakdown.map((item, idx) => [
          String(idx + 1),
          item.name,
          item.amountType === "fixed" ? "Tetap" : "Persen",
          item.note || "-",
          item.amountType === "fixed"
            ? distribution.grossPaidRevenue > 0
              ? `~${formatPercentId(item.effectivePercent)}`
              : "-"
            : formatPercentId(item.percent),
          formatRupiah(item.amount),
        ]);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 18 },
    head: [["No", "Pos Operasional", "Tipe", "Keterangan", "Porsi", "Nominal"]],
    body: costBody,
    foot: [
      [
        { content: "Total Biaya Operasional", colSpan: 4 },
        formatPercentId(distribution.effectiveOperationalPercent),
        formatRupiah(distribution.totalOperationalAmount),
      ],
    ],
    styles: {
      font: "helvetica",
      fontSize: 8.2,
      cellPadding: 2.6,
      lineColor: BORDER_RGB,
      lineWidth: 0.2,
      textColor: CHARCOAL_RGB,
    },
    headStyles: { fillColor: SAGE_RGB, textColor: [255, 254, 250], fontStyle: "bold" },
    footStyles: { fillColor: LINEN_RGB, textColor: CHARCOAL_RGB, fontStyle: "bold" },
    alternateRowStyles: { fillColor: IVORY_RGB },
    columnStyles: {
      0: { cellWidth: 9, halign: "center" },
      1: { cellWidth: 46, fontStyle: "bold" },
      2: { cellWidth: 16, halign: "center" },
      3: { cellWidth: 57 },
      4: { cellWidth: 18, halign: "right" },
      5: { cellWidth: 36, halign: "right" },
    },
  });

  cursorY = drawSectionHeading(
    doc,
    "3. Rincian Bonus Gaji & Bagi Hasil",
    getNextY(doc, cursorY)
  );

  const showUnallocated =
    distribution.unallocatedAmount > 0 || distribution.unallocatedPercent > 0;
  const footerPercentLabel = formatPercentId(
    showUnallocated
      ? Math.min(100, roundPercent(distribution.totalPartnerPercent + distribution.unallocatedPercent))
      : distribution.totalPartnerPercent
  );

  const partnerBody: string[][] = distribution.partnerBreakdown.map((partner, idx) => [
    String(idx + 1),
    `${partner.name}\n${PARTNER_ROLE_LABELS[partner.role]}`,
    formatPayoutDestination(partner),
    partner.initialCapital > 0
      ? `${formatRupiah(partner.initialCapital)}\n(${formatPercentId(partner.capitalRatioPercent)} modal)`
      : "-",
    partner.performanceBonus > 0 ? formatRupiah(partner.performanceBonus) : "-",
    formatPercentId(partner.sharePercent),
    formatRupiah(partner.shareAmount),
    formatRupiah(partner.amount),
  ]);

  if (partnerBody.length === 0) {
    partnerBody.push([
      "-",
      "Belum ada pengelola/investor aktif",
      "-",
      "-",
      "-",
      "0%",
      formatRupiah(0),
      formatRupiah(0),
    ]);
  }

  if (showUnallocated) {
    partnerBody.push([
      "",
      "Kas Cadangan / Belum Dialokasikan\nSaldo",
      "Tersimpan di kas usaha",
      "-",
      "-",
      formatPercentId(distribution.unallocatedPercent),
      formatRupiah(distribution.unallocatedAmount),
      formatRupiah(distribution.unallocatedAmount),
    ]);
  }

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 18 },
    head: [
      [
        "No",
        "Nama & Peran",
        "Rekening / E-Wallet",
        "Modal Awal",
        "Bonus Gaji",
        "Porsi",
        "Bagi Hasil",
        "Total Diterima",
      ],
    ],
    body: partnerBody,
    foot: [
      [
        {
          content:
            distribution.performanceDeficitAmount > 0
              ? "Total Hak Diterima"
              : "Total Laba Bersih",
          colSpan: 3,
        },
        formatRupiah(distribution.totalInitialCapital),
        formatRupiah(distribution.totalPerformanceBonus),
        footerPercentLabel,
        formatRupiah(distribution.distributableProfit),
        formatRupiah(
          distribution.performanceDeficitAmount > 0
            ? distribution.totalDistributedAmount
            : distribution.netProfit
        ),
      ],
    ],
    styles: {
      font: "helvetica",
      fontSize: 7.2,
      cellPadding: 2,
      lineColor: BORDER_RGB,
      lineWidth: 0.2,
      textColor: CHARCOAL_RGB,
    },
    headStyles: { fillColor: SAGE_RGB, textColor: [255, 254, 250], fontStyle: "bold" },
    footStyles: { fillColor: LINEN_RGB, textColor: CHARCOAL_RGB, fontStyle: "bold" },
    alternateRowStyles: { fillColor: IVORY_RGB },
    columnStyles: {
      0: { cellWidth: 7, halign: "center" },
      1: { cellWidth: 28, fontStyle: "bold" },
      2: { cellWidth: 35 },
      3: { cellWidth: 24, halign: "right" },
      4: { cellWidth: 26, halign: "right" },
      5: { cellWidth: 13, halign: "right" },
      6: { cellWidth: 23, halign: "right" },
      7: { cellWidth: 26, halign: "right", fontStyle: "bold" },
    },
  });

  cursorY = drawSectionHeading(
    doc,
    `4. Rincian Transaksi Periode (${report.filteredPayments.length} data)`,
    getNextY(doc, cursorY)
  );

  const txBody =
    report.filteredPayments.length === 0
      ? [["-", "-", "-", "Tidak ada transaksi pada periode ini", "-", "-", formatRupiah(0)]]
      : report.filteredPayments.map((pay, idx) => {
          const statusLabel =
            pay.orderStatus === "cancelled"
              ? "Dibatalkan"
              : PAYMENT_STATUS_LABELS[pay.payment_status as PaymentStatus] || pay.payment_status;
          return [
            String(idx + 1),
            formatDateId(pay.paid_at || pay.created_at),
            pay.orderNumber || "-",
            pay.customerName || "-",
            pay.method || "QRIS",
            statusLabel,
            formatRupiah(Number(pay.amount || 0)),
          ];
        });

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 18 },
    head: [["No", "Tanggal", "No. Pesanan", "Pembeli", "Metode", "Status", "Nominal"]],
    body: txBody,
    foot: [
      [
        { content: `Total Omzet Lunas (${report.totals.paidCount} transaksi)`, colSpan: 6 },
        formatRupiah(report.totals.paidAmount),
      ],
    ],
    styles: {
      font: "helvetica",
      fontSize: 7.8,
      cellPadding: 2.3,
      lineColor: BORDER_RGB,
      lineWidth: 0.2,
      textColor: CHARCOAL_RGB,
    },
    headStyles: { fillColor: SAGE_RGB, textColor: [255, 254, 250], fontStyle: "bold" },
    footStyles: { fillColor: LINEN_RGB, textColor: CHARCOAL_RGB, fontStyle: "bold" },
    alternateRowStyles: { fillColor: IVORY_RGB },
    columnStyles: {
      0: { cellWidth: 9, halign: "center" },
      1: { cellWidth: 27 },
      2: { cellWidth: 33 },
      3: { cellWidth: 42 },
      4: { cellWidth: 16, halign: "center" },
      5: { cellWidth: 23 },
      6: { cellWidth: 32, halign: "right" },
    },
  });

  stampPdfFooters(doc, businessName, "Laporan Keuangan & Bagi Hasil");

  const safeBrand = slugify(businessName) || "serah-in";
  const periodSuffix =
    report.period === "kustom"
      ? `kustom-${report.startDateIso || "awal"}-${report.endDateIso || "akhir"}`
      : report.period;
  doc.save(`Laporan-Keuangan-${safeBrand}-${periodSuffix}.pdf`);
}

export async function exportPayoutBatchPdf({
  businessName,
  printedAtLabel,
  batch,
}: {
  businessName: string;
  printedAtLabel: string;
  batch: RevenuePayoutBatch;
}): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  }) as JsPdfWithTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  doc.setFont("times", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...CHARCOAL_RGB);
  doc.text(businessName, marginX, 19);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...SAGE_RGB);
  doc.text("ARSIP PENCAIRAN BONUS GAJI & BAGI HASIL", marginX, 25);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED_RGB);
  doc.text(`Periode: ${batch.periodLabel}`, marginX, 30);

  doc.text("Tanggal cetak", pageWidth - marginX, 21, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...CHARCOAL_RGB);
  doc.text(printedAtLabel, pageWidth - marginX, 26, { align: "right" });

  doc.setDrawColor(...SAGE_RGB);
  doc.setLineWidth(0.7);
  doc.line(marginX, 33.5, pageWidth - marginX, 33.5);

  const paidCount = batch.items.filter((i) => i.transferStatus === "paid").length;
  let cursorY = drawSectionHeading(doc, "1. Ringkasan Arsip Pencairan", 41);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 18 },
    theme: "grid",
    body: [
      [
        "Dikunci Pada",
        formatDateId(batch.createdAt, true),
        "Omzet Lunas",
        formatRupiah(batch.grossRevenue),
      ],
      [
        "Biaya Operasional",
        formatRupiah(batch.operationalAmount),
        "Laba Bersih",
        formatRupiah(batch.netProfit),
      ],
      [
        "Total Bonus Gaji",
        formatRupiah(batch.totalBonus),
        "Sisa Laba Bagi Hasil",
        formatRupiah(batch.distributableProfit),
      ],
      [
        "Total Dibagikan",
        formatRupiah(batch.totalDistributed),
        "Status Transfer",
        `${paidCount}/${batch.items.length} selesai`,
      ],
    ],
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 3,
      lineColor: BORDER_RGB,
      lineWidth: 0.2,
      textColor: CHARCOAL_RGB,
    },
    columnStyles: {
      0: { fillColor: IVORY_RGB, fontStyle: "bold", textColor: MUTED_RGB, cellWidth: 46 },
      1: { fontStyle: "bold", halign: "right", cellWidth: 45 },
      2: { fillColor: IVORY_RGB, fontStyle: "bold", textColor: MUTED_RGB, cellWidth: 46 },
      3: { fontStyle: "bold", halign: "right", cellWidth: 45 },
    },
  });

  cursorY = drawSectionHeading(doc, "2. Daftar Penerima & Status Transfer", getNextY(doc, cursorY));

  const body = batch.items.map((item, idx) => [
    String(idx + 1),
    `${item.partnerName}\n${PARTNER_ROLE_LABELS[item.partnerRole]}`,
    item.payoutDestination || "Belum diisi",
    item.bonusAmount > 0 ? formatRupiah(item.bonusAmount) : "-",
    `${formatPercentId(item.sharePercent)}\n${formatRupiah(item.shareAmount)}`,
    formatRupiah(item.totalAmount),
    item.transferStatus === "paid"
      ? `Sudah Transfer${item.paidAt ? `\n${formatDateId(item.paidAt)}` : ""}`
      : "Belum Transfer",
  ]);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 18 },
    head: [
      [
        "No",
        "Nama & Peran",
        "Rekening / E-Wallet",
        "Bonus Gaji",
        "Bagi Hasil",
        "Total",
        "Status Transfer",
      ],
    ],
    body,
    foot: [
      [
        { content: "Total Dibagikan", colSpan: 3 },
        formatRupiah(batch.totalBonus),
        formatRupiah(batch.distributableProfit),
        formatRupiah(batch.totalDistributed),
        `${paidCount}/${batch.items.length} lunas`,
      ],
    ],
    styles: {
      font: "helvetica",
      fontSize: 7.5,
      cellPadding: 2.3,
      lineColor: BORDER_RGB,
      lineWidth: 0.2,
      textColor: CHARCOAL_RGB,
    },
    headStyles: { fillColor: SAGE_RGB, textColor: [255, 254, 250], fontStyle: "bold" },
    footStyles: { fillColor: LINEN_RGB, textColor: CHARCOAL_RGB, fontStyle: "bold" },
    alternateRowStyles: { fillColor: IVORY_RGB },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: 29, fontStyle: "bold" },
      2: { cellWidth: 38 },
      3: { cellWidth: 26, halign: "right" },
      4: { cellWidth: 26, halign: "right" },
      5: { cellWidth: 26, halign: "right", fontStyle: "bold" },
      6: { cellWidth: 29, halign: "center" },
    },
  });

  const signY = getNextY(doc, cursorY) + 8;
  const pageHeight = doc.internal.pageSize.getHeight();
  const safeSignY = signY > pageHeight - 36 ? (doc.addPage(), 28) : signY;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...CHARCOAL_RGB);
  doc.text("Disiapkan oleh,", marginX + 12, safeSignY);
  doc.text("Disetujui oleh,", pageWidth - marginX - 42, safeSignY);
  doc.line(marginX + 6, safeSignY + 20, marginX + 54, safeSignY + 20);
  doc.line(pageWidth - marginX - 54, safeSignY + 20, pageWidth - marginX - 6, safeSignY + 20);
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED_RGB);
  doc.text("Pengelola / Admin", marginX + 16, safeSignY + 24);
  doc.text("Perwakilan Investor", pageWidth - marginX - 45, safeSignY + 24);

  stampPdfFooters(doc, businessName, "Arsip Pencairan Bonus Gaji & Bagi Hasil");

  const safeBrand = slugify(businessName) || "serah-in";
  const safePeriod = slugify(batch.periodLabel) || "periode";
  doc.save(`Arsip-Pencairan-${safeBrand}-${safePeriod}.pdf`);
}
