export type PaymentPeriodKey = "7d" | "30d" | "bulan" | "tahun" | "semua" | "kustom";

export interface PaymentAnalyticsInput {
  id: string;
  amount: number;
  payment_status: string;
  orderStatus?: string | null;
  created_at: string;
  paid_at?: string | null;
  orderNumber?: string;
  customerName?: string;
  method?: string;
}

export interface PaymentBucket {
  key: string;
  label: string;
  totalCount: number;
  paidCount: number;
  unpaidCount: number;
  paidAmount: number;
  unpaidAmount: number;
  totalAmount: number;
}

export interface PaymentPeriodReport<T extends PaymentAnalyticsInput = PaymentAnalyticsInput> {
  period: PaymentPeriodKey;
  rangeLabel: string;
  startDateIso: string;
  endDateIso: string;
  filteredPayments: T[];
  buckets: PaymentBucket[];
  totals: {
    totalCount: number;
    paidCount: number;
    unpaidCount: number;
    totalAmount: number;
    paidAmount: number;
    unpaidAmount: number;
    estimatedTaxHalfPercent: number;
  };
}

export interface DashboardOrderInput {
  id: string;
  user_id?: string | null;
  customer_email?: string | null;
  total: number;
  order_status: string;
  created_at: string;
  order_items?: { quantity?: number; product_type_snapshot?: string | null }[] | null;
  payments?: { payment_status?: string | null; amount?: number | null }[] | null;
}

export interface DashboardAudit {
  monthlyTrend: {
    key: string;
    label: string;
    orderCount: number;
    unpaidCount: number;
    uniqueBuyers: number;
    paidRevenue: number;
  }[];
  statusBreakdown: {
    key: string;
    label: string;
    count: number;
    percent: number;
    color: string;
  }[];
  serviceMix: {
    seserahanUnits: number;
    digitalUnits: number;
    totalUnits: number;
    seserahanPercent: number;
    digitalPercent: number;
  };
  buyerAudit: {
    registeredBuyers: number;
    orderingBuyers: number;
    repeatBuyers: number;
    settlementRatePercent: number;
  };
}

const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

export function isPaymentSettled(status: string | null | undefined): boolean {
  return status === "paid_demo" || status === "paid_manual";
}

function parseLocalDate(raw: string | null | undefined, endOfDay = false): Date | null {
  if (!raw) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = endOfDay
    ? new Date(y, mo - 1, d, 23, 59, 59, 999)
    : new Date(y, mo - 1, d, 0, 0, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDayMonth(d: Date): string {
  return `${d.getDate()} ${MONTH_SHORT_ID[d.getMonth()]}`;
}

function formatMonthYear(d: Date): string {
  return `${MONTH_SHORT_ID[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
}

function normalizePeriodKey(raw: string | null | undefined): PaymentPeriodKey {
  if (
    raw === "7d" ||
    raw === "30d" ||
    raw === "bulan" ||
    raw === "tahun" ||
    raw === "semua" ||
    raw === "kustom"
  ) {
    return raw;
  }
  return "semua";
}

export function resolvePaymentDateRange(
  rawPeriod: string | null | undefined,
  customFrom?: string | null,
  customTo?: string | null,
  now = new Date()
): {
  period: PaymentPeriodKey;
  startDate: Date | null;
  endDate: Date | null;
  label: string;
} {
  const period = normalizePeriodKey(rawPeriod);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (period === "7d") {
    const start = new Date(todayStart);
    start.setDate(start.getDate() - 6);
    return {
      period,
      startDate: start,
      endDate: todayEnd,
      label: `7 Hari Terakhir (${formatDayMonth(start)} - ${formatDayMonth(todayEnd)} ${todayEnd.getFullYear()})`,
    };
  }

  if (period === "30d") {
    const start = new Date(todayStart);
    start.setDate(start.getDate() - 29);
    return {
      period,
      startDate: start,
      endDate: todayEnd,
      label: `30 Hari Terakhir (${formatDayMonth(start)} - ${formatDayMonth(todayEnd)} ${todayEnd.getFullYear()})`,
    };
  }

  if (period === "bulan") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    return {
      period,
      startDate: start,
      endDate: end,
      label: `${MONTH_SHORT_ID[now.getMonth()]} ${now.getFullYear()}`,
    };
  }

  if (period === "tahun") {
    const start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    return {
      period,
      startDate: start,
      endDate: end,
      label: `Tahun ${now.getFullYear()}`,
    };
  }

  if (period === "kustom") {
    let start = parseLocalDate(customFrom, false);
    let end = parseLocalDate(customTo, true);
    if (start && end && start > end) {
      const tmpStart = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 0, 0, 0, 0);
      end = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 59, 999);
      start = tmpStart;
    }
    const label =
      start && end
        ? `${formatDayMonth(start)} ${start.getFullYear()} - ${formatDayMonth(end)} ${end.getFullYear()}`
        : start
          ? `Sejak ${formatDayMonth(start)} ${start.getFullYear()}`
          : end
            ? `Sampai ${formatDayMonth(end)} ${end.getFullYear()}`
            : "Rentang Kustom (Semua Data)";
    return { period, startDate: start, endDate: end, label };
  }

  return {
    period: "semua",
    startDate: null,
    endDate: null,
    label: "Seluruh Periode",
  };
}

function getEffectiveDate(payment: PaymentAnalyticsInput): Date | null {
  const raw = payment.paid_at || payment.created_at;
  if (!raw) return null;
  const dt = new Date(raw);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function buildPaymentPeriodReport<T extends PaymentAnalyticsInput>(
  payments: T[],
  options: {
    period?: string | null;
    from?: string | null;
    to?: string | null;
    now?: Date;
  } = {}
): PaymentPeriodReport<T> {
  const now = options.now ?? new Date();
  const range = resolvePaymentDateRange(options.period, options.from, options.to, now);

  const filteredPayments: T[] = [];
  let paidCount = 0;
  let unpaidCount = 0;
  let paidAmount = 0;
  let unpaidAmount = 0;

  for (const pay of payments) {
    const dt = getEffectiveDate(pay);
    if (range.startDate && (!dt || dt < range.startDate)) continue;
    if (range.endDate && (!dt || dt > range.endDate)) continue;
    filteredPayments.push(pay);
    if (pay.orderStatus === "cancelled") continue;
    const amount = Number(pay.amount || 0);
    if (isPaymentSettled(pay.payment_status)) {
      paidCount += 1;
      paidAmount += amount;
    } else {
      unpaidCount += 1;
      unpaidAmount += amount;
    }
  }

  const buckets: PaymentBucket[] = [];
  const bucketIndex = new Map<string, PaymentBucket>();

  function addBucket(key: string, label: string): PaymentBucket {
    const existing = bucketIndex.get(key);
    if (existing) return existing;
    const b: PaymentBucket = {
      key,
      label,
      totalCount: 0,
      paidCount: 0,
      unpaidCount: 0,
      paidAmount: 0,
      unpaidAmount: 0,
      totalAmount: 0,
    };
    buckets.push(b);
    bucketIndex.set(key, b);
    return b;
  }

  const daySpan =
    range.startDate && range.endDate
      ? Math.round((range.endDate.getTime() - range.startDate.getTime()) / 86_400_000) + 1
      : null;

  if (range.period === "7d" && range.startDate) {
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(range.startDate);
      d.setDate(d.getDate() + i);
      addBucket(toIsoDate(d), formatDayMonth(d));
    }
    for (const pay of filteredPayments) {
      if (pay.orderStatus === "cancelled") continue;
      const dt = getEffectiveDate(pay);
      if (!dt) continue;
      const b = addBucket(toIsoDate(dt), formatDayMonth(dt));
      const amount = Number(pay.amount || 0);
      b.totalCount += 1;
      b.totalAmount += amount;
      if (isPaymentSettled(pay.payment_status)) {
        b.paidCount += 1;
        b.paidAmount += amount;
      } else {
        b.unpaidCount += 1;
        b.unpaidAmount += amount;
      }
    }
  } else if (
    range.startDate &&
    range.endDate &&
    daySpan !== null &&
    daySpan <= 31 &&
    (range.period === "30d" || range.period === "bulan" || range.period === "kustom")
  ) {
    // Group into up to ~7 even day intervals so labels stay readable on mobile and PDF.
    const step = daySpan <= 10 ? 1 : daySpan <= 20 ? 3 : 5;
    const ranges: { start: Date; end: Date; bucket: PaymentBucket }[] = [];
    for (let offset = 0; offset < daySpan; offset += step) {
      const s = new Date(range.startDate);
      s.setDate(s.getDate() + offset);
      const e = new Date(range.startDate);
      e.setDate(e.getDate() + Math.min(daySpan - 1, offset + step - 1));
      e.setHours(23, 59, 59, 999);
      const label =
        step === 1 || toIsoDate(s) === toIsoDate(e)
          ? formatDayMonth(s)
          : `${s.getDate()}-${e.getDate()} ${MONTH_SHORT_ID[e.getMonth()]}`;
      ranges.push({ start: s, end: e, bucket: addBucket(toIsoDate(s), label) });
    }
    for (const pay of filteredPayments) {
      if (pay.orderStatus === "cancelled") continue;
      const dt = getEffectiveDate(pay);
      if (!dt) continue;
      const slot = ranges.find((r) => dt >= r.start && dt <= r.end);
      if (!slot) continue;
      const amount = Number(pay.amount || 0);
      slot.bucket.totalCount += 1;
      slot.bucket.totalAmount += amount;
      if (isPaymentSettled(pay.payment_status)) {
        slot.bucket.paidCount += 1;
        slot.bucket.paidAmount += amount;
      } else {
        slot.bucket.unpaidCount += 1;
        slot.bucket.unpaidAmount += amount;
      }
    }
  } else if (range.period === "tahun") {
    const year = now.getFullYear();
    for (let m = 0; m < 12; m += 1) {
      addBucket(`${year}-${String(m + 1).padStart(2, "0")}`, MONTH_SHORT_ID[m]);
    }
    for (const pay of filteredPayments) {
      if (pay.orderStatus === "cancelled") continue;
      const dt = getEffectiveDate(pay);
      if (!dt) continue;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const b = addBucket(key, MONTH_SHORT_ID[dt.getMonth()]);
      const amount = Number(pay.amount || 0);
      b.totalCount += 1;
      b.totalAmount += amount;
      if (isPaymentSettled(pay.payment_status)) {
        b.paidCount += 1;
        b.paidAmount += amount;
      } else {
        b.unpaidCount += 1;
        b.unpaidAmount += amount;
      }
    }
  } else {
    // Monthly buckets across the last 6 months (or earlier if data exists).
    const startMonth = range.startDate
      ? new Date(range.startDate.getFullYear(), range.startDate.getMonth(), 1)
      : new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const endMonth = range.endDate
      ? new Date(range.endDate.getFullYear(), range.endDate.getMonth(), 1)
      : new Date(now.getFullYear(), now.getMonth(), 1);

    let earliest = startMonth;
    for (const pay of filteredPayments) {
      if (pay.orderStatus === "cancelled") continue;
      const dt = getEffectiveDate(pay);
      if (!dt) continue;
      const m = new Date(dt.getFullYear(), dt.getMonth(), 1);
      if (m < earliest) earliest = m;
    }

    const cursor = new Date(earliest);
    while (cursor <= endMonth && buckets.length < 18) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
      addBucket(key, formatMonthYear(cursor));
      cursor.setMonth(cursor.getMonth() + 1);
    }

    for (const pay of filteredPayments) {
      if (pay.orderStatus === "cancelled") continue;
      const dt = getEffectiveDate(pay);
      if (!dt) continue;
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const b = addBucket(key, formatMonthYear(dt));
      const amount = Number(pay.amount || 0);
      b.totalCount += 1;
      b.totalAmount += amount;
      if (isPaymentSettled(pay.payment_status)) {
        b.paidCount += 1;
        b.paidAmount += amount;
      } else {
        b.unpaidCount += 1;
        b.unpaidAmount += amount;
      }
    }

    buckets.sort((a, b) => a.key.localeCompare(b.key));
  }

  return {
    period: range.period,
    rangeLabel: range.label,
    startDateIso: range.startDate ? toIsoDate(range.startDate) : "",
    endDateIso: range.endDate ? toIsoDate(range.endDate) : "",
    filteredPayments,
    buckets,
    totals: {
      totalCount: paidCount + unpaidCount,
      paidCount,
      unpaidCount,
      totalAmount: Math.round(paidAmount + unpaidAmount),
      paidAmount: Math.round(paidAmount),
      unpaidAmount: Math.round(unpaidAmount),
      estimatedTaxHalfPercent: Math.round(paidAmount * 0.005),
    },
  };
}

export interface ExtraRevenueInput {
  amount: number;
  paidAt: string;
  orderStatus?: string | null;
}

export function buildDashboardAudit(
  orders: DashboardOrderInput[],
  registeredBuyers: number,
  now = new Date(),
  extraPaidRevenues: ExtraRevenueInput[] = []
): DashboardAudit {
  const monthBuckets: {
    key: string;
    label: string;
    orderCount: number;
    unpaidCount: number;
    buyers: Set<string>;
    paidRevenue: number;
  }[] = [];
  const monthMap = new Map<string, (typeof monthBuckets)[number]>();

  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const entry = {
      key,
      label: MONTH_SHORT_ID[d.getMonth()],
      orderCount: 0,
      unpaidCount: 0,
      buyers: new Set<string>(),
      paidRevenue: 0,
    };
    monthBuckets.push(entry);
    monthMap.set(key, entry);
  }

  let waiting = 0;
  let active = 0;
  let done = 0;
  let cancelled = 0;
  let settledOrders = 0;
  let seserahanUnits = 0;
  let digitalUnits = 0;
  const buyerOrderCounts = new Map<string, number>();

  for (const order of orders) {
    const buyerKey = (order.user_id || order.customer_email || order.id).toLowerCase();
    buyerOrderCounts.set(buyerKey, (buyerOrderCounts.get(buyerKey) ?? 0) + 1);

    const isCancelled = order.order_status === "cancelled";
    const payment = Array.isArray(order.payments) ? order.payments[0] : null;
    const settled = isPaymentSettled(payment?.payment_status);
    if (settled && !isCancelled) settledOrders += 1;

    if (order.order_status === "pending_payment" || order.order_status === "payment_submitted") {
      waiting += 1;
    } else if (order.order_status === "confirmed" || order.order_status === "in_progress") {
      active += 1;
    } else if (order.order_status === "ready" || order.order_status === "completed") {
      done += 1;
    } else if (isCancelled) {
      cancelled += 1;
    }

    const items = Array.isArray(order.order_items) ? order.order_items : [];
    for (const item of items) {
      const qty = Math.max(0, Number(item.quantity || 0));
      if (item.product_type_snapshot === "undangan_digital") {
        digitalUnits += qty;
      } else {
        seserahanUnits += qty;
      }
    }

    const dt = new Date(order.created_at);
    if (!Number.isNaN(dt.getTime())) {
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const bucket = monthMap.get(key);
      if (bucket) {
        bucket.orderCount += 1;
        bucket.buyers.add(buyerKey);
        if (!isCancelled) {
          if (settled) {
            bucket.paidRevenue += Number(order.total || 0);
          } else {
            bucket.unpaidCount += 1;
          }
        }
      }
    }
  }

  for (const extra of extraPaidRevenues) {
    if (extra.orderStatus === "cancelled") continue;
    const dt = new Date(extra.paidAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    const bucket = monthMap.get(key);
    if (!bucket) continue;
    bucket.paidRevenue += Math.max(0, Number(extra.amount || 0));
  }

  const totalOrders = orders.length;
  const nonCancelledOrders = totalOrders - cancelled;
  const pct = (count: number) => (totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0);
  const totalUnits = seserahanUnits + digitalUnits;
  const orderingBuyers = buyerOrderCounts.size;
  let repeatBuyers = 0;
  for (const count of buyerOrderCounts.values()) {
    if (count >= 2) repeatBuyers += 1;
  }

  return {
    monthlyTrend: monthBuckets.map((b) => ({
      key: b.key,
      label: b.label,
      orderCount: b.orderCount,
      unpaidCount: b.unpaidCount,
      uniqueBuyers: b.buyers.size,
      paidRevenue: Math.round(b.paidRevenue),
    })),
    statusBreakdown: [
      { key: "waiting", label: "Menunggu Bayar", count: waiting, percent: pct(waiting), color: "#c99a92" },
      { key: "active", label: "Diproses / Aktif", count: active, percent: pct(active), color: "#87917a" },
      { key: "done", label: "Siap / Selesai", count: done, percent: pct(done), color: "#58634f" },
      { key: "cancelled", label: "Dibatalkan", count: cancelled, percent: pct(cancelled), color: "#8a5146" },
    ],
    serviceMix: {
      seserahanUnits,
      digitalUnits,
      totalUnits,
      seserahanPercent: totalUnits > 0 ? Math.round((seserahanUnits / totalUnits) * 100) : 0,
      digitalPercent: totalUnits > 0 ? Math.round((digitalUnits / totalUnits) * 100) : 0,
    },
    buyerAudit: {
      registeredBuyers: Math.max(0, registeredBuyers),
      orderingBuyers,
      repeatBuyers,
      settlementRatePercent:
        nonCancelledOrders > 0 ? Math.round((settledOrders / nonCancelledOrders) * 100) : 0,
    },
  };
}

export interface OrderSummaryRowInput {
  orderStatus: string;
  digitalServiceStatus?: string | null;
  seserahanServiceStatus?: string | null;
  paymentStatus: string;
  orderTotal: number;
  revisionFee?: number;
  items: {
    product_name_snapshot?: string | null;
    product_type_snapshot?: string | null;
    quantity?: number | null;
    line_total?: number | null;
  }[];
}

export interface OrdersSummaryMetrics {
  topProduct: {
    name: string;
    units: number;
    orderCount: number;
    revenue: number;
  } | null;
  inProgressCount: number;
  waitingPaymentCount: number;
  readyConfirmCount: number;
  completedCount: number;
  cancelledCount: number;
  completionRatePercent: number;
  totalUnits: number;
  digitalUnits: number;
  seserahanUnits: number;
}

export function buildOrdersSummaryMetrics(
  rows: OrderSummaryRowInput[],
  tipe: "" | "seserahan" | "undangan_digital" = ""
): OrdersSummaryMetrics {
  let inProgressCount = 0;
  let waitingPaymentCount = 0;
  let readyConfirmCount = 0;
  let completedCount = 0;
  let cancelledCount = 0;
  let totalUnits = 0;
  let digitalUnits = 0;
  let seserahanUnits = 0;

  const productStats = new Map<
    string,
    { name: string; units: number; orderCount: number; revenue: number }
  >();

  for (const row of rows) {
    const effectiveStatus =
      tipe === "undangan_digital" && row.digitalServiceStatus
        ? row.digitalServiceStatus
        : tipe === "seserahan" && row.seserahanServiceStatus
          ? row.seserahanServiceStatus
          : row.orderStatus;

    const isCancelled =
      row.orderStatus === "cancelled" || effectiveStatus === "cancelled";

    if (isCancelled) {
      cancelledCount += 1;
      continue;
    }

    if (effectiveStatus === "pending_payment" || effectiveStatus === "payment_submitted") {
      waitingPaymentCount += 1;
    } else if (effectiveStatus === "completed") {
      completedCount += 1;
    } else {
      inProgressCount += 1;
      if (effectiveStatus === "ready") readyConfirmCount += 1;
    }

    const seenProductsInOrder = new Set<string>();
    for (const item of row.items) {
      const itemType =
        item.product_type_snapshot === "undangan_digital"
          ? "undangan_digital"
          : "seserahan";
      if (tipe && itemType !== tipe) continue;

      const qty = Math.max(0, Math.round(Number(item.quantity || 0)));
      const lineTotal = Math.max(0, Number(item.line_total || 0));
      totalUnits += qty;
      if (itemType === "undangan_digital") {
        digitalUnits += qty;
      } else {
        seserahanUnits += qty;
      }

      const rawName = (item.product_name_snapshot || "").trim();
      if (!rawName || qty <= 0) continue;
      const key = rawName.toLowerCase();
      const entry = productStats.get(key) ?? {
        name: rawName,
        units: 0,
        orderCount: 0,
        revenue: 0,
      };
      entry.units += qty;
      entry.revenue += lineTotal;
      if (!seenProductsInOrder.has(key)) {
        entry.orderCount += 1;
        seenProductsInOrder.add(key);
      }
      productStats.set(key, entry);
    }
  }

  const ranked = Array.from(productStats.values()).sort((a, b) => {
    if (b.units !== a.units) return b.units - a.units;
    if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
    if (b.revenue !== a.revenue) return b.revenue - a.revenue;
    return a.name.localeCompare(b.name, "id");
  });

  const nonCancelledCount = rows.length - cancelledCount;

  return {
    topProduct: ranked[0] ?? null,
    inProgressCount,
    waitingPaymentCount,
    readyConfirmCount,
    completedCount,
    cancelledCount,
    completionRatePercent:
      nonCancelledCount > 0 ? Math.round((completedCount / nonCancelledCount) * 100) : 0,
    totalUnits,
    digitalUnits,
    seserahanUnits,
  };
}

export interface ProductsSummaryInput {
  product_type?: string | null;
  base_price?: number | string | null;
  cover_image?: string | null;
  is_active?: boolean | null;
  is_featured?: boolean | null;
  variants?: { id?: string }[] | null;
  images?: { id?: string }[] | null;
}

export interface ProductsSummaryMetrics {
  totalProducts: number;
  activeCount: number;
  inactiveCount: number;
  featuredCount: number;
  digitalCount: number;
  seserahanCount: number;
  totalVariants: number;
  totalImages: number;
  minPrice: number | null;
  maxPrice: number | null;
}

export function buildProductsSummaryMetrics(
  products: ProductsSummaryInput[]
): ProductsSummaryMetrics {
  let activeCount = 0;
  let inactiveCount = 0;
  let featuredCount = 0;
  let digitalCount = 0;
  let seserahanCount = 0;
  let totalVariants = 0;
  let totalImages = 0;
  let minPrice: number | null = null;
  let maxPrice: number | null = null;

  for (const product of products) {
    if (product.is_active) activeCount += 1;
    else inactiveCount += 1;

    if (product.is_featured) featuredCount += 1;

    if (product.product_type === "undangan_digital") digitalCount += 1;
    else seserahanCount += 1;

    const variantCount = Array.isArray(product.variants) ? product.variants.length : 0;
    totalVariants += variantCount;

    const imageCount =
      Array.isArray(product.images) && product.images.length > 0
        ? product.images.length
        : product.cover_image
          ? 1
          : 0;
    totalImages += imageCount;

    const price = Number(product.base_price);
    if (Number.isFinite(price) && price >= 0) {
      if (minPrice === null || price < minPrice) minPrice = price;
      if (maxPrice === null || price > maxPrice) maxPrice = price;
    }
  }

  return {
    totalProducts: products.length,
    activeCount,
    inactiveCount,
    featuredCount,
    digitalCount,
    seserahanCount,
    totalVariants,
    totalImages,
    minPrice,
    maxPrice,
  };
}

export interface GallerySummaryInput {
  category: string;
  filterKey?: string | null;
  isActive?: boolean | null;
}

export interface GallerySummaryMetrics {
  totalItems: number;
  activeCount: number;
  hiddenCount: number;
  seserahanCount: number;
  digitalCount: number;
  linkedFilterCount: number;
  totalFiltersCount: number;
}

export function buildGallerySummaryMetrics(
  items: GallerySummaryInput[],
  totalFiltersCount: number
): GallerySummaryMetrics {
  let activeCount = 0;
  let hiddenCount = 0;
  let seserahanCount = 0;
  let digitalCount = 0;
  const linkedFilters = new Set<string>();

  for (const item of items) {
    if (item.isActive) activeCount += 1;
    else hiddenCount += 1;

    if (item.category === "undangan_digital") digitalCount += 1;
    else seserahanCount += 1;

    const cleanKey = (item.filterKey ?? "").trim().toLowerCase();
    if (cleanKey) {
      linkedFilters.add(`${item.category}:${cleanKey}`);
    }
  }

  return {
    totalItems: items.length,
    activeCount,
    hiddenCount,
    seserahanCount,
    digitalCount,
    linkedFilterCount: linkedFilters.size,
    totalFiltersCount: Math.max(0, totalFiltersCount),
  };
}

export interface SparklinePoint {
  x: number;
  y: number;
  value: number;
}

export interface SparklineGeometry {
  points: SparklinePoint[];
  linePath: string;
  areaPath: string;
}

export function buildSparklineGeometry(
  rawValues: number[],
  width: number,
  height: number,
  padX = 4,
  padY = 4
): SparklineGeometry {
  if (rawValues.length === 0) {
    return { points: [], linePath: "", areaPath: "" };
  }

  const values =
    rawValues.length === 1 ? [rawValues[0], rawValues[0]] : rawValues;
  const innerW = Math.max(1, width - padX * 2);
  const innerH = Math.max(1, height - padY * 2);
  const baselineY = height - padY;

  const min = Math.min(...values);
  const max = Math.max(...values);

  const points: SparklinePoint[] = values.map((val, idx) => {
    const x = padX + (innerW * idx) / (values.length - 1);
    let y: number;
    if (max <= 0) {
      y = baselineY - 1;
    } else if (max === min) {
      y = padY + innerH * 0.45;
    } else {
      y = padY + innerH - ((val - min) / (max - min)) * innerH;
    }
    return {
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      value: val,
    };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");
  const first = points[0];
  const last = points[points.length - 1];
  const areaPath = `${linePath} L ${last.x} ${baselineY} L ${first.x} ${baselineY} Z`;

  return { points, linePath, areaPath };
}
