import "server-only";

import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  DEFAULT_OPERATIONAL_COSTS,
  isMissingColumnError,
  isMissingTableError,
  type CostAmountType,
  type PartnerRole,
  type PayoutTransferStatus,
  type RevenueCostItem,
  type RevenuePartner,
  type RevenuePayoutBatch,
  type RevenuePayoutItem,
} from "@/lib/domain/revenueSharing";

export interface RevenueSharingConfig {
  costItems: RevenueCostItem[];
  partners: RevenuePartner[];
  payoutBatches: RevenuePayoutBatch[];
  migrationRequired: boolean;
  fixedCostMigrationRequired: boolean;
  partnerBonusMigrationRequired: boolean;
  partnerCapitalMigrationRequired: boolean;
  payoutHistoryMigrationRequired: boolean;
  loadError: string | null;
}

function normalizePartnerRole(value: unknown): PartnerRole {
  if (value === "pengelola" || value === "investor" || value === "partner") {
    return value;
  }
  return "partner";
}

function normalizeCostAmountType(value: unknown): CostAmountType {
  return value === "fixed" ? "fixed" : "percent";
}

function normalizeTransferStatus(value: unknown): PayoutTransferStatus {
  return value === "paid" ? "paid" : "pending";
}

export async function getRevenueSharingConfig(): Promise<RevenueSharingConfig> {
  if (!isSupabaseConfigured()) {
    return {
      costItems: DEFAULT_OPERATIONAL_COSTS,
      partners: [],
      payoutBatches: [],
      migrationRequired: true,
      fixedCostMigrationRequired: false,
      partnerBonusMigrationRequired: false,
      partnerCapitalMigrationRequired: false,
      payoutHistoryMigrationRequired: false,
      loadError: null,
    };
  }

  const supabase = await createClient();
  const [initialCostRes, initialPartnerRes, batchRes] = await Promise.all([
    supabase
      .from("revenue_cost_items")
      .select("id, name, percent, amount_type, fixed_amount, note, is_active, sort_order, created_at")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("revenue_partners")
      .select(
        "id, name, role, share_percent, performance_bonus, salary_bonus, initial_capital, payout_method, payout_account_number, payout_account_name, note, is_active, sort_order, created_at"
      )
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("revenue_payout_batches")
      .select(
        "id, period_key, period_label, start_date, end_date, gross_revenue, operational_amount, net_profit, total_base_honor, total_salary_bonus, distributable_profit, total_distributed, unallocated_amount, note, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(24),
  ]);

  let costRows: Record<string, unknown>[] = (initialCostRes.data ?? []) as Record<string, unknown>[];
  let costError = initialCostRes.error;
  let fixedCostMigrationRequired = false;

  if (isMissingColumnError(costError)) {
    fixedCostMigrationRequired = true;
    const legacyCostRes = await supabase
      .from("revenue_cost_items")
      .select("id, name, percent, note, is_active, sort_order, created_at")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    costRows = (legacyCostRes.data ?? []) as Record<string, unknown>[];
    costError = legacyCostRes.error;
  }

  let partnerRows: Record<string, unknown>[] = (initialPartnerRes.data ?? []) as Record<string, unknown>[];
  let partnerError = initialPartnerRes.error;
  let partnerBonusMigrationRequired = false;
  let partnerCapitalMigrationRequired = false;

  if (isMissingColumnError(partnerError)) {
    // Gracefully read without legacy salary_bonus column without surfacing a migration prompt.
    const withoutSalaryBonusRes = await supabase
      .from("revenue_partners")
      .select(
        "id, name, role, share_percent, performance_bonus, initial_capital, payout_method, payout_account_number, payout_account_name, note, is_active, sort_order, created_at"
      )
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    partnerRows = (withoutSalaryBonusRes.data ?? []) as Record<string, unknown>[];
    partnerError = withoutSalaryBonusRes.error;
  }

  if (isMissingColumnError(partnerError)) {
    partnerCapitalMigrationRequired = true;
    const withoutCapitalRes = await supabase
      .from("revenue_partners")
      .select(
        "id, name, role, share_percent, performance_bonus, payout_method, payout_account_number, payout_account_name, note, is_active, sort_order, created_at"
      )
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    partnerRows = (withoutCapitalRes.data ?? []) as Record<string, unknown>[];
    partnerError = withoutCapitalRes.error;
  }

  if (isMissingColumnError(partnerError)) {
    partnerBonusMigrationRequired = true;
    const legacyPartnerRes = await supabase
      .from("revenue_partners")
      .select(
        "id, name, role, share_percent, payout_method, payout_account_number, payout_account_name, note, is_active, sort_order, created_at"
      )
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    partnerRows = (legacyPartnerRes.data ?? []) as Record<string, unknown>[];
    partnerError = legacyPartnerRes.error;
  }

  if (isMissingTableError(costError) || isMissingTableError(partnerError)) {
    return {
      costItems: DEFAULT_OPERATIONAL_COSTS,
      partners: [],
      payoutBatches: [],
      migrationRequired: true,
      fixedCostMigrationRequired: false,
      partnerBonusMigrationRequired: false,
      partnerCapitalMigrationRequired: false,
      payoutHistoryMigrationRequired: false,
      loadError: null,
    };
  }

  if (costError || partnerError) {
    return {
      costItems: [],
      partners: [],
      payoutBatches: [],
      migrationRequired: false,
      fixedCostMigrationRequired,
      partnerBonusMigrationRequired,
      partnerCapitalMigrationRequired,
      payoutHistoryMigrationRequired: false,
      loadError: "Gagal memuat konfigurasi biaya operasional dan bagi hasil dari database.",
    };
  }

  const costItems: RevenueCostItem[] = costRows.map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ""),
    amountType: normalizeCostAmountType(row.amount_type),
    percent: Number(row.percent ?? 0),
    fixedAmount: Number(row.fixed_amount ?? 0),
    note: String(row.note ?? ""),
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order ?? 0),
  }));

  const partners: RevenuePartner[] = partnerRows.map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ""),
    role: normalizePartnerRole(row.role),
    sharePercent: Number(row.share_percent ?? 0),
    performanceBonus: Number(row.performance_bonus ?? 0) + Number(row.salary_bonus ?? 0),
    initialCapital: Number(row.initial_capital ?? 0),
    payoutMethod: String(row.payout_method ?? ""),
    payoutAccountNumber: String(row.payout_account_number ?? ""),
    payoutAccountName: String(row.payout_account_name ?? ""),
    note: String(row.note ?? ""),
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order ?? 0),
  }));

  let payoutHistoryMigrationRequired = false;
  let payoutBatches: RevenuePayoutBatch[] = [];

  if (isMissingTableError(batchRes.error)) {
    payoutHistoryMigrationRequired = true;
  } else if (!batchRes.error && (batchRes.data ?? []).length > 0) {
    const batchRows = batchRes.data ?? [];
    const batchIds = batchRows.map((b) => String(b.id));
    const { data: itemRows, error: itemError } = await supabase
      .from("revenue_payout_items")
      .select(
        "id, batch_id, partner_id, partner_name, partner_role, initial_capital, capital_ratio_percent, base_honor, salary_bonus, share_percent, share_amount, total_amount, payout_destination, transfer_status, paid_at, created_at"
      )
      .in("batch_id", batchIds)
      .order("created_at", { ascending: true });

    if (isMissingTableError(itemError)) {
      payoutHistoryMigrationRequired = true;
    } else if (!itemError) {
      const itemsByBatch = new Map<string, RevenuePayoutItem[]>();
      for (const row of itemRows ?? []) {
        const bId = String(row.batch_id);
        const list = itemsByBatch.get(bId) ?? [];
        list.push({
          id: String(row.id),
          batchId: bId,
          partnerId: row.partner_id ? String(row.partner_id) : null,
          partnerName: String(row.partner_name ?? ""),
          partnerRole: normalizePartnerRole(row.partner_role),
          initialCapital: Number(row.initial_capital ?? 0),
          capitalRatioPercent: Number(row.capital_ratio_percent ?? 0),
          bonusAmount: Number(row.base_honor ?? 0) + Number(row.salary_bonus ?? 0),
          sharePercent: Number(row.share_percent ?? 0),
          shareAmount: Number(row.share_amount ?? 0),
          totalAmount: Number(row.total_amount ?? 0),
          payoutDestination: String(row.payout_destination ?? ""),
          transferStatus: normalizeTransferStatus(row.transfer_status),
          paidAt: row.paid_at ? String(row.paid_at) : null,
        });
        itemsByBatch.set(bId, list);
      }

      payoutBatches = batchRows.map((row) => ({
        id: String(row.id),
        periodKey: String(row.period_key ?? ""),
        periodLabel: String(row.period_label ?? ""),
        startDate: String(row.start_date ?? ""),
        endDate: String(row.end_date ?? ""),
        grossRevenue: Number(row.gross_revenue ?? 0),
        operationalAmount: Number(row.operational_amount ?? 0),
        netProfit: Number(row.net_profit ?? 0),
        totalBonus: Number(row.total_base_honor ?? 0) + Number(row.total_salary_bonus ?? 0),
        distributableProfit: Number(row.distributable_profit ?? 0),
        totalDistributed: Number(row.total_distributed ?? 0),
        unallocatedAmount: Number(row.unallocated_amount ?? 0),
        note: String(row.note ?? ""),
        createdAt: String(row.created_at ?? ""),
        items: itemsByBatch.get(String(row.id)) ?? [],
      }));
    }
  }

  return {
    costItems,
    partners,
    payoutBatches,
    migrationRequired: false,
    fixedCostMigrationRequired,
    partnerBonusMigrationRequired,
    partnerCapitalMigrationRequired,
    payoutHistoryMigrationRequired,
    loadError: null,
  };
}
