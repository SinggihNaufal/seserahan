export type PartnerRole = "pengelola" | "investor" | "partner";
export type CostAmountType = "percent" | "fixed";
export type PayoutTransferStatus = "pending" | "paid";

export interface RevenueCostItem {
  id: string;
  name: string;
  amountType: CostAmountType;
  percent: number;
  fixedAmount: number;
  note: string;
  isActive: boolean;
  sortOrder: number;
}

export interface RevenuePartner {
  id: string;
  name: string;
  role: PartnerRole;
  sharePercent: number;
  performanceBonus: number;
  initialCapital: number;
  payoutMethod: string;
  payoutAccountNumber: string;
  payoutAccountName: string;
  note: string;
  isActive: boolean;
  sortOrder: number;
}

export interface RevenuePayoutItem {
  id: string;
  batchId: string;
  partnerId: string | null;
  partnerName: string;
  partnerRole: PartnerRole;
  initialCapital: number;
  capitalRatioPercent: number;
  bonusAmount: number;
  sharePercent: number;
  shareAmount: number;
  totalAmount: number;
  payoutDestination: string;
  transferStatus: PayoutTransferStatus;
  paidAt: string | null;
}

export interface RevenuePayoutBatch {
  id: string;
  periodKey: string;
  periodLabel: string;
  startDate: string;
  endDate: string;
  grossRevenue: number;
  operationalAmount: number;
  netProfit: number;
  totalBonus: number;
  distributableProfit: number;
  totalDistributed: number;
  unallocatedAmount: number;
  note: string;
  createdAt: string;
  items: RevenuePayoutItem[];
}

export interface OperationalCostBreakdownItem extends RevenueCostItem {
  amount: number;
  effectivePercent: number;
}

export interface PartnerPayoutBreakdownItem extends RevenuePartner {
  capitalRatioPercent: number;
  performanceBonus: number;
  shareAmount: number;
  amount: number;
}

export interface RevenueDistributionSummary {
  grossPaidRevenue: number;
  costBreakdown: OperationalCostBreakdownItem[];
  totalOperationalPercent: number;
  totalPercentCostPercent: number;
  totalFixedCostAmount: number;
  effectiveOperationalPercent: number;
  totalOperationalAmount: number;
  netProfit: number;
  deficitAmount: number;
  totalInitialCapital: number;
  totalPerformanceBonus: number;
  distributableProfit: number;
  performanceDeficitAmount: number;
  partnerBreakdown: PartnerPayoutBreakdownItem[];
  totalPartnerPercent: number;
  totalShareDistributedAmount: number;
  totalDistributedAmount: number;
  unallocatedPercent: number;
  unallocatedAmount: number;
  inactivePartnerCount: number;
  inactiveCostCount: number;
}

export const PARTNER_ROLE_LABELS: Record<PartnerRole, string> = {
  pengelola: "Pengelola",
  investor: "Investor",
  partner: "Partner",
};

export const PAYOUT_METHODS = [
  "BCA",
  "BRI",
  "BNI",
  "Mandiri",
  "BSI",
  "CIMB Niaga",
  "Bank Jago",
  "SeaBank",
  "GoPay",
  "OVO",
  "DANA",
  "ShopeePay",
  "LinkAja",
  "Tunai / Lainnya",
] as const;

export const MAX_OPERATIONAL_PERCENT = 95;

export const DEFAULT_OPERATIONAL_COSTS: RevenueCostItem[] = [
  {
    id: "default-bahan",
    name: "Bahan & Dekorasi",
    amountType: "percent",
    percent: 10,
    fixedAmount: 0,
    note: "Pita, bunga, perawatan box & nampan",
    isActive: true,
    sortOrder: 1,
  },
  {
    id: "default-transport",
    name: "Transport & Hias Lokasi",
    amountType: "percent",
    percent: 5,
    fixedAmount: 0,
    note: "BBM, akomodasi & perjalanan tim ke lokasi",
    isActive: true,
    sortOrder: 2,
  },
  {
    id: "default-hosting",
    name: "Hosting & Operasional Studio",
    amountType: "percent",
    percent: 5,
    fixedAmount: 0,
    note: "Server undangan digital, internet & operasional",
    isActive: true,
    sortOrder: 3,
  },
];

export function roundPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function percentToAmount(percent: number, baseAmount: number): number {
  if (!Number.isFinite(percent) || !Number.isFinite(baseAmount)) return 0;
  if (percent <= 0 || baseAmount <= 0) return 0;
  return Math.max(0, Math.round(baseAmount * (percent / 100)));
}

export function amountToPercent(amount: number, baseAmount: number, maxPercent = 100): number {
  if (!Number.isFinite(amount) || !Number.isFinite(baseAmount)) return 0;
  if (amount <= 0 || baseAmount <= 0) return 0;
  const pct = roundPercent((amount / baseAmount) * 100);
  return Math.min(maxPercent, Math.max(0, pct));
}

export function formatRibuanInput(raw: string | number): string {
  const digits =
    typeof raw === "number"
      ? Number.isFinite(raw)
        ? String(Math.max(0, Math.round(raw)))
        : ""
      : raw.replace(/[^\d]/g, "");
  if (!digits) return "";
  const normalized = digits.replace(/^0+(?=\d)/, "");
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function parseRibuanInput(raw: string): number | null {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return null;
  const num = Number(digits);
  return Number.isFinite(num) ? num : null;
}

export function formatPercentId(value: number): string {
  const rounded = roundPercent(value);
  if (Number.isInteger(rounded)) return `${rounded}%`;
  const formatted = rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return `${formatted.replace(".", ",")}%`;
}

export function formatPayoutDestination(
  partner: Pick<RevenuePartner, "payoutMethod" | "payoutAccountNumber" | "payoutAccountName">
): string {
  const method = partner.payoutMethod.trim();
  const number = partner.payoutAccountNumber.trim();
  const name = partner.payoutAccountName.trim();
  if (!method && !number && !name) return "Belum diisi";
  const head = [method, number].filter(Boolean).join(" · ");
  if (head && name) return `${head} (a.n. ${name})`;
  return head || `a.n. ${name}`;
}

export function distributeEvenPercents(count: number): number[] {
  if (!Number.isInteger(count) || count <= 0) return [];
  const totalBps = 10000;
  const base = Math.floor(totalBps / count);
  const remainder = totalBps % count;
  return Array.from({ length: count }, (_, idx) => (base + (idx < remainder ? 1 : 0)) / 100);
}

// Allocate 100.00% (10000 bps) strictly proportional to positive capital using Largest-Remainder.
export function distributePercentsByCapital(capitals: readonly number[]): number[] {
  const clean = capitals.map((v) =>
    Number.isFinite(v) && v > 0 ? Math.round(v) : 0
  );
  const total = clean.reduce((sum, v) => sum + v, 0);
  if (total <= 0) return clean.map(() => 0);

  const totalBps = 10000;
  const entries = clean.map((cap, index) => {
    if (cap <= 0) return { index, cap, floored: 0, fraction: 0 };
    const exact = (cap / total) * totalBps;
    const floored = Math.floor(exact);
    return { index, cap, floored, fraction: exact - floored };
  });

  const floorSum = entries.reduce((sum, e) => sum + e.floored, 0);
  let remaining = Math.max(0, totalBps - floorSum);

  const eligible = entries
    .filter((e) => e.cap > 0)
    .sort((a, b) => {
      if (b.fraction !== a.fraction) return b.fraction - a.fraction;
      return a.index - b.index;
    });

  const bps = entries.map((e) => e.floored);
  for (let i = 0; i < eligible.length && remaining > 0; i += 1) {
    bps[eligible[i].index] += 1;
    remaining -= 1;
  }

  return bps.map((value) => value / 100);
}

// Exclude bonus-only staff (0% share, Rp0 capital) from even share splits when shareholders exist.
export function selectEvenShareTargetIds(
  partners: readonly Pick<
    RevenuePartner,
    "id" | "isActive" | "sharePercent" | "initialCapital" | "performanceBonus"
  >[]
): string[] {
  const active = partners.filter((p) => p.isActive);
  if (active.length === 0) return [];
  const shareholders = active.filter((p) => {
    const isBonusOnly =
      p.sharePercent <= 0 &&
      p.initialCapital <= 0 &&
      p.performanceBonus > 0;
    return !isBonusOnly;
  });
  return (shareholders.length > 0 ? shareholders : active).map((p) => p.id);
}

export function computePartnerCumulativePayouts(
  batches: readonly RevenuePayoutBatch[]
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const batch of batches) {
    for (const item of batch.items) {
      if (item.transferStatus !== "paid" || !item.partnerId) continue;
      totals[item.partnerId] = (totals[item.partnerId] ?? 0) + Math.max(0, Math.round(item.totalAmount || 0));
    }
  }
  return totals;
}

export function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /does not exist/i.test(error.message ?? "") ||
    /could not find the table/i.test(error.message ?? "")
  );
}

export function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /column .* does not exist/i.test(error.message ?? "") ||
    /could not find the .* column/i.test(error.message ?? "")
  );
}

// Largest-Remainder (Hamilton) allocation guarantees integer Rupiah sums match the target with Rp0 drift.
export function allocateIntegerRupiah(totalAmount: number, percents: readonly number[]): number[] {
  const cleanTotal = Math.max(0, Math.round(Number.isFinite(totalAmount) ? totalAmount : 0));
  if (percents.length === 0 || cleanTotal === 0) {
    return percents.map(() => 0);
  }

  const cleanPercents = percents.map((p) => (Number.isFinite(p) && p > 0 ? p : 0));
  const rawTotalPercent = cleanPercents.reduce((sum, p) => sum + p, 0);
  if (rawTotalPercent <= 0) {
    return percents.map(() => 0);
  }

  const scale = rawTotalPercent > 100 ? 100 / rawTotalPercent : 1;
  const scaledPercents = cleanPercents.map((p) => p * scale);
  const effectiveTotalPercent = Math.min(100, rawTotalPercent);
  const targetSum = Math.min(
    cleanTotal,
    Math.max(0, Math.round(cleanTotal * (effectiveTotalPercent / 100)))
  );

  const entries = scaledPercents.map((p, index) => {
    const exact = cleanTotal * (p / 100);
    const floored = Math.floor(exact);
    return {
      index,
      floored,
      fraction: exact - floored,
    };
  });

  const floorSum = entries.reduce((sum, entry) => sum + entry.floored, 0);
  let remaining = Math.max(0, targetSum - floorSum);

  const sortedByRemainder = [...entries].sort((a, b) => {
    if (b.fraction !== a.fraction) return b.fraction - a.fraction;
    return a.index - b.index;
  });

  const allocations = entries.map((e) => e.floored);
  for (let i = 0; i < sortedByRemainder.length && remaining > 0; i += 1) {
    allocations[sortedByRemainder[i].index] += 1;
    remaining -= 1;
  }

  return allocations;
}

export function buildRevenueDistribution(
  grossPaidRevenue: number,
  costItems: readonly RevenueCostItem[],
  partners: readonly RevenuePartner[]
): RevenueDistributionSummary {
  const gross = Math.max(0, Math.round(Number.isFinite(grossPaidRevenue) ? grossPaidRevenue : 0));

  const sortedCosts = [...costItems].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name, "id");
  });
  const activeCosts = sortedCosts.filter((item) => {
    if (!item.isActive) return false;
    return item.amountType === "fixed" ? item.fixedAmount > 0 : item.percent > 0;
  });
  const inactiveCostCount = sortedCosts.filter((item) => !item.isActive).length;

  const percentCosts = activeCosts.filter((item) => item.amountType !== "fixed");
  const percentAllocations = allocateIntegerRupiah(
    gross,
    percentCosts.map((c) => c.percent)
  );
  const percentAmountMap = new Map<string, number>();
  percentCosts.forEach((item, idx) => {
    percentAmountMap.set(item.id, percentAllocations[idx] ?? 0);
  });

  const costBreakdown: OperationalCostBreakdownItem[] = activeCosts.map((item) => {
    const isFixed = item.amountType === "fixed";
    const amount = isFixed
      ? Math.max(0, Math.round(Number.isFinite(item.fixedAmount) ? item.fixedAmount : 0))
      : (percentAmountMap.get(item.id) ?? 0);
    const effectivePercent = isFixed
      ? gross > 0
        ? roundPercent((amount / gross) * 100)
        : 0
      : Math.max(0, Number.isFinite(item.percent) ? item.percent : 0);
    return {
      ...item,
      amount,
      effectivePercent,
    };
  });

  const totalPercentCostPercent = Math.min(
    100,
    roundPercent(
      percentCosts.reduce(
        (sum, item) => sum + (Number.isFinite(item.percent) && item.percent > 0 ? item.percent : 0),
        0
      )
    )
  );
  const totalFixedCostAmount = activeCosts
    .filter((item) => item.amountType === "fixed")
    .reduce(
      (sum, item) => sum + Math.max(0, Math.round(Number.isFinite(item.fixedAmount) ? item.fixedAmount : 0)),
      0
    );
  const totalOperationalAmount = costBreakdown.reduce((sum, item) => sum + item.amount, 0);
  const effectiveOperationalPercent =
    gross > 0 ? roundPercent((totalOperationalAmount / gross) * 100) : 0;
  const netProfit = Math.max(0, gross - totalOperationalAmount);
  const deficitAmount = Math.max(0, totalOperationalAmount - gross);

  const sortedPartners = [...partners].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name, "id");
  });
  const activePartners = sortedPartners.filter((p) => p.isActive);
  const inactivePartnerCount = sortedPartners.length - activePartners.length;

  const cleanCapitals = activePartners.map((p) =>
    Math.max(0, Math.round(Number.isFinite(p.initialCapital) ? p.initialCapital : 0))
  );
  const totalInitialCapital = cleanCapitals.reduce((sum, cap) => sum + cap, 0);
  const capitalRatios = distributePercentsByCapital(cleanCapitals);

  const cleanBonuses = activePartners.map((p) =>
    Math.max(0, Math.round(Number.isFinite(p.performanceBonus) ? p.performanceBonus : 0))
  );
  const totalPerformanceBonus = cleanBonuses.reduce((sum, bonus) => sum + bonus, 0);
  const distributableProfit = Math.max(0, netProfit - totalPerformanceBonus);
  const performanceDeficitAmount = Math.max(0, totalPerformanceBonus - netProfit);

  const shareAmounts = allocateIntegerRupiah(
    distributableProfit,
    activePartners.map((p) => p.sharePercent)
  );
  const partnerBreakdown: PartnerPayoutBreakdownItem[] = activePartners.map((partner, idx) => {
    const initialCapital = cleanCapitals[idx] ?? 0;
    const capitalRatioPercent = capitalRatios[idx] ?? 0;
    const performanceBonus = cleanBonuses[idx] ?? 0;
    const shareAmount = shareAmounts[idx] ?? 0;
    return {
      ...partner,
      initialCapital,
      capitalRatioPercent,
      performanceBonus,
      shareAmount,
      amount: performanceBonus + shareAmount,
    };
  });

  const totalPartnerPercent = roundPercent(
    activePartners.reduce(
      (sum, partner) => sum + (Number.isFinite(partner.sharePercent) && partner.sharePercent > 0 ? partner.sharePercent : 0),
      0
    )
  );
  const totalShareDistributedAmount = partnerBreakdown.reduce((sum, item) => sum + item.shareAmount, 0);
  const totalDistributedAmount = partnerBreakdown.reduce((sum, item) => sum + item.amount, 0);
  const unallocatedPercent = Math.max(0, roundPercent(100 - totalPartnerPercent));
  const unallocatedAmount = Math.max(0, distributableProfit - totalShareDistributedAmount);

  return {
    grossPaidRevenue: gross,
    costBreakdown,
    totalOperationalPercent: totalPercentCostPercent,
    totalPercentCostPercent,
    totalFixedCostAmount,
    effectiveOperationalPercent,
    totalOperationalAmount,
    netProfit,
    deficitAmount,
    totalInitialCapital,
    totalPerformanceBonus,
    distributableProfit,
    performanceDeficitAmount,
    partnerBreakdown,
    totalPartnerPercent,
    totalShareDistributedAmount,
    totalDistributedAmount,
    unallocatedPercent,
    unallocatedAmount,
    inactivePartnerCount,
    inactiveCostCount,
  };
}
