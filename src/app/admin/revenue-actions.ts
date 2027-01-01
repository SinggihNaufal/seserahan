"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import {
  distributeEvenPercents,
  distributePercentsByCapital,
  formatPercentId,
  isMissingColumnError,
  isMissingTableError,
  MAX_OPERATIONAL_PERCENT,
  roundPercent,
  selectEvenShareTargetIds,
} from "@/lib/domain/revenueSharing";
import { createClient } from "@/lib/supabase/server";

export interface RevenueActionResult {
  status: "success" | "error";
  message: string;
}

const operationalCostSchema = z
  .object({
    id: z.string().uuid().optional(),
    name: z
      .string()
      .trim()
      .min(2, "Nama pos minimal 2 karakter.")
      .max(80, "Nama pos maksimal 80 karakter."),
    amountType: z.enum(["percent", "fixed"]).default("percent"),
    percent: z
      .number({ invalid_type_error: "Persentase harus berupa angka." })
      .min(0, "Persentase tidak boleh kurang dari 0%.")
      .max(MAX_OPERATIONAL_PERCENT, `Persentase maksimal ${MAX_OPERATIONAL_PERCENT}%.`)
      .optional(),
    fixedAmount: z
      .number({ invalid_type_error: "Nominal rupiah harus berupa angka." })
      .min(0, "Nominal tidak boleh negatif.")
      .max(10_000_000_000, "Nominal melebihi batas maksimal.")
      .optional(),
    note: z.string().trim().max(160, "Keterangan maksimal 160 karakter.").default(""),
    isActive: z.boolean(),
  })
  .superRefine((val, ctx) => {
    if (val.amountType === "percent" && val.percent === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["percent"],
        message: "Persentase wajib diisi.",
      });
    }
    if (val.amountType === "fixed" && val.fixedAmount === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fixedAmount"],
        message: "Nominal tetap (Rp) wajib diisi.",
      });
    }
  });

const partnerSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80, "Nama maksimal 80 karakter."),
  role: z.enum(["pengelola", "investor", "partner"]),
  sharePercent: z
    .number({ invalid_type_error: "Porsi persentase harus berupa angka." })
    .min(0, "Porsi tidak boleh kurang dari 0%.")
    .max(100, "Porsi maksimal 100%."),
  performanceBonus: z
    .number({ invalid_type_error: "Bonus gaji harus berupa angka." })
    .min(0, "Bonus gaji tidak boleh negatif.")
    .max(10_000_000_000, "Bonus gaji melebihi batas maksimal.")
    .default(0),
  initialCapital: z
    .number({ invalid_type_error: "Modal awal harus berupa angka." })
    .min(0, "Modal awal tidak boleh negatif.")
    .max(10_000_000_000, "Modal awal melebihi batas maksimal.")
    .default(0),
  payoutMethod: z.string().trim().max(40, "Metode maksimal 40 karakter.").default(""),
  payoutAccountNumber: z.string().trim().max(50, "Nomor rekening/HP maksimal 50 karakter.").default(""),
  payoutAccountName: z.string().trim().max(80, "Atas nama maksimal 80 karakter.").default(""),
  note: z.string().trim().max(160, "Catatan maksimal 160 karakter.").default(""),
  isActive: z.boolean(),
});

const payoutBatchItemSchema = z.object({
  partnerId: z.string().uuid().nullable(),
  partnerName: z.string().trim().min(1).max(80),
  partnerRole: z.enum(["pengelola", "investor", "partner"]),
  initialCapital: z.number().min(0).max(100_000_000_000),
  capitalRatioPercent: z.number().min(0).max(100),
  bonusAmount: z.number().min(0).max(100_000_000_000),
  sharePercent: z.number().min(0).max(100),
  shareAmount: z.number().min(0).max(100_000_000_000),
  totalAmount: z.number().min(0).max(100_000_000_000),
  payoutDestination: z.string().trim().max(200),
});

const createPayoutBatchSchema = z.object({
  periodKey: z.string().trim().min(1).max(32),
  periodLabel: z.string().trim().min(1).max(120),
  startDate: z.string().trim().max(32).default(""),
  endDate: z.string().trim().max(32).default(""),
  grossRevenue: z.number().min(0).max(1_000_000_000_000),
  operationalAmount: z.number().min(0).max(1_000_000_000_000),
  netProfit: z.number().min(0).max(1_000_000_000_000),
  totalBonus: z.number().min(0).max(1_000_000_000_000),
  distributableProfit: z.number().min(0).max(1_000_000_000_000),
  totalDistributed: z.number().min(0).max(1_000_000_000_000),
  unallocatedAmount: z.number().min(0).max(1_000_000_000_000),
  note: z.string().trim().max(200).default(""),
  items: z.array(payoutBatchItemSchema).min(1, "Minimal 1 penerima aktif untuk mengunci pencairan."),
});

async function logAdminAction(
  adminId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  metadata: Record<string, unknown> = {}
) {
  const supabase = await createClient();
  await supabase.from("admin_logs").insert({
    admin_id: adminId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
  });
}

function parsePercentInput(raw: FormDataEntryValue | null): number | undefined {
  const cleaned = String(raw ?? "").trim().replace(",", ".");
  if (cleaned === "") return undefined;
  return Number(cleaned);
}

function parseRupiahInput(raw: FormDataEntryValue | null): number | undefined {
  const cleaned = String(raw ?? "").trim().replace(/[^\d-]/g, "");
  if (cleaned === "" || cleaned === "-") return undefined;
  return Number(cleaned);
}

export async function saveOperationalCostAction(formData: FormData): Promise<RevenueActionResult> {
  const { user } = await requireAdmin("/admin/pembayaran");

  const parsed = operationalCostSchema.safeParse({
    id: String(formData.get("id") || "").trim() || undefined,
    name: String(formData.get("name") || ""),
    amountType: String(formData.get("amountType") || "percent") === "fixed" ? "fixed" : "percent",
    percent: parsePercentInput(formData.get("percent")),
    fixedAmount: parseRupiahInput(formData.get("fixedAmount")),
    note: String(formData.get("note") || ""),
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Periksa kembali data pos operasional.",
    };
  }

  const data = parsed.data;
  const isFixed = data.amountType === "fixed";
  const percent = isFixed ? 0 : roundPercent(data.percent ?? 0);
  const fixedAmount = isFixed ? Math.round(data.fixedAmount ?? 0) : 0;
  const supabase = await createClient();

  let hasFixedColumns = true;
  let existingRows: {
    id: string;
    percent: number;
    amount_type?: string | null;
    is_active: boolean;
    sort_order: number;
  }[] = [];

  const initialListRes = await supabase
    .from("revenue_cost_items")
    .select("id, percent, amount_type, is_active, sort_order");

  if (initialListRes.error && isMissingColumnError(initialListRes.error)) {
    hasFixedColumns = false;
    if (isFixed) {
      return {
        status: "error",
        message:
          "Jalankan migrasi supabase/migrations/0008_operational_cost_fixed_amount.sql di SQL Editor Supabase untuk menyimpan biaya operasional nominal tetap.",
      };
    }
    const legacyListRes = await supabase
      .from("revenue_cost_items")
      .select("id, percent, is_active, sort_order");
    if (legacyListRes.error) {
      return {
        status: "error",
        message: isMissingTableError(legacyListRes.error)
          ? "Jalankan migrasi supabase/migrations/0007_revenue_sharing.sql terlebih dahulu di Supabase."
          : "Gagal membaca daftar biaya operasional.",
      };
    }
    existingRows = (legacyListRes.data ?? []).map((r) => ({ ...r, amount_type: "percent" }));
  } else if (initialListRes.error) {
    return {
      status: "error",
      message: isMissingTableError(initialListRes.error)
        ? "Jalankan migrasi supabase/migrations/0007_revenue_sharing.sql terlebih dahulu di Supabase."
        : "Gagal membaca daftar biaya operasional.",
    };
  } else {
    existingRows = initialListRes.data ?? [];
  }

  const otherActivePercentSum = roundPercent(
    existingRows
      .filter((r) => r.is_active && r.amount_type !== "fixed" && r.id !== data.id)
      .reduce((sum, r) => sum + Number(r.percent || 0), 0)
  );

  if (
    data.isActive &&
    !isFixed &&
    roundPercent(otherActivePercentSum + percent) > MAX_OPERATIONAL_PERCENT
  ) {
    const remaining = Math.max(0, roundPercent(MAX_OPERATIONAL_PERCENT - otherActivePercentSum));
    return {
      status: "error",
      message: `Total biaya operasional persentase melebihi ${MAX_OPERATIONAL_PERCENT}%. Sisa kapasitas tersedia: ${formatPercentId(remaining)}.`,
    };
  }

  if (data.id) {
    const payload = hasFixedColumns
      ? {
          name: data.name,
          amount_type: data.amountType,
          percent,
          fixed_amount: fixedAmount,
          note: data.note,
          is_active: data.isActive,
        }
      : {
          name: data.name,
          percent,
          note: data.note,
          is_active: data.isActive,
        };

    const { data: updated, error } = await supabase
      .from("revenue_cost_items")
      .update(payload)
      .eq("id", data.id)
      .select("id")
      .maybeSingle();

    if (error) {
      return { status: "error", message: "Gagal memperbarui pos biaya operasional." };
    }
    if (!updated?.id) {
      return {
        status: "error",
        message: "Pos biaya operasional tidak ditemukan atau sudah dihapus.",
      };
    }

    await logAdminAction(user.id, "revenue_cost_updated", "revenue_cost_item", data.id, {
      name: data.name,
      amountType: data.amountType,
      percent,
      fixedAmount,
      isActive: data.isActive,
    });
    revalidatePath("/admin/pembayaran");
    revalidatePath("/admin/log-aktivitas");
    return { status: "success", message: `Pos "${data.name}" berhasil diperbarui.` };
  }

  const maxSort = existingRows.reduce((max, r) => Math.max(max, Number(r.sort_order || 0)), 0);
  const insertResult = hasFixedColumns
    ? await supabase
        .from("revenue_cost_items")
        .insert({
          name: data.name,
          amount_type: data.amountType,
          percent,
          fixed_amount: fixedAmount,
          note: data.note,
          is_active: data.isActive,
          sort_order: maxSort + 1,
        })
        .select("id")
        .single()
    : await supabase
        .from("revenue_cost_items")
        .insert({
          name: data.name,
          percent,
          note: data.note,
          is_active: data.isActive,
          sort_order: maxSort + 1,
        })
        .select("id")
        .single();

  const { data: inserted, error } = insertResult;

  if (error) {
    return { status: "error", message: "Gagal menambahkan pos biaya operasional." };
  }

  await logAdminAction(
    user.id,
    "revenue_cost_created",
    "revenue_cost_item",
    inserted?.id ?? null,
    {
      name: data.name,
      amountType: data.amountType,
      percent,
      fixedAmount,
      isActive: data.isActive,
    }
  );
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/log-aktivitas");
  return { status: "success", message: `Pos "${data.name}" ditambahkan.` };
}

export async function deleteOperationalCostAction(id: string): Promise<RevenueActionResult> {
  const { user } = await requireAdmin("/admin/pembayaran");
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) {
    return { status: "error", message: "ID pos operasional tidak valid." };
  }

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("revenue_cost_items")
    .delete()
    .eq("id", validId.data)
    .select("id, name, percent")
    .maybeSingle();
  if (error) {
    return { status: "error", message: "Gagal menghapus pos biaya operasional." };
  }
  if (!deleted?.id) {
    return { status: "error", message: "Pos biaya operasional tidak ditemukan atau sudah dihapus." };
  }

  await logAdminAction(user.id, "revenue_cost_deleted", "revenue_cost_item", validId.data, {
    name: deleted.name,
    percent: Number(deleted.percent ?? 0),
  });
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/log-aktivitas");
  return { status: "success", message: `Pos "${deleted.name}" berhasil dihapus.` };
}

export async function savePartnerAction(formData: FormData): Promise<RevenueActionResult> {
  const { user } = await requireAdmin("/admin/pembayaran");

  const rawPercent = parsePercentInput(formData.get("sharePercent"));
  const rawBonus = parseRupiahInput(formData.get("performanceBonus"));
  const rawCapital = parseRupiahInput(formData.get("initialCapital"));

  const parsed = partnerSchema.safeParse({
    id: String(formData.get("id") || "").trim() || undefined,
    name: String(formData.get("name") || ""),
    role: String(formData.get("role") || "partner"),
    sharePercent: rawPercent ?? 0,
    performanceBonus: rawBonus ?? 0,
    initialCapital: rawCapital ?? 0,
    payoutMethod: String(formData.get("payoutMethod") || ""),
    payoutAccountNumber: String(formData.get("payoutAccountNumber") || ""),
    payoutAccountName: String(formData.get("payoutAccountName") || ""),
    note: String(formData.get("note") || ""),
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Periksa kembali data pengelola/investor.",
    };
  }

  const data = parsed.data;
  const sharePercent = roundPercent(data.sharePercent);
  const performanceBonus = Math.round(data.performanceBonus);
  const initialCapital = Math.round(data.initialCapital);

  if (data.isActive && sharePercent <= 0 && performanceBonus <= 0 && initialCapital <= 0) {
    return {
      status: "error",
      message:
        "Isi minimal Porsi Bagi Hasil (%), Bonus Gaji (Rp), atau Modal Awal (Rp) untuk penerima aktif.",
    };
  }

  const supabase = await createClient();

  let hasBonusColumn = true;
  let hasCapitalColumn = true;
  let hasSalaryBonusColumn = true;
  let existingRows: {
    id: string;
    share_percent: number;
    is_active: boolean;
    sort_order: number;
  }[] = [];

  const initialListRes = await supabase
    .from("revenue_partners")
    .select(
      "id, share_percent, performance_bonus, salary_bonus, initial_capital, is_active, sort_order"
    );

  let listError = initialListRes.error;
  existingRows = initialListRes.data ?? [];

  if (listError && isMissingColumnError(listError)) {
    hasSalaryBonusColumn = false;
    const withoutSalaryRes = await supabase
      .from("revenue_partners")
      .select("id, share_percent, performance_bonus, initial_capital, is_active, sort_order");
    listError = withoutSalaryRes.error;
    existingRows = withoutSalaryRes.data ?? [];
  }

  if (listError && isMissingColumnError(listError)) {
    hasCapitalColumn = false;
    const withoutCapitalRes = await supabase
      .from("revenue_partners")
      .select("id, share_percent, performance_bonus, is_active, sort_order");
    listError = withoutCapitalRes.error;
    existingRows = withoutCapitalRes.data ?? [];
  }

  if (listError && isMissingColumnError(listError)) {
    hasBonusColumn = false;
    const legacyListRes = await supabase
      .from("revenue_partners")
      .select("id, share_percent, is_active, sort_order");
    listError = legacyListRes.error;
    existingRows = legacyListRes.data ?? [];
  }

  if (listError) {
    return {
      status: "error",
      message: isMissingTableError(listError)
        ? "Jalankan migrasi supabase/migrations/0007_revenue_sharing.sql terlebih dahulu di Supabase."
        : "Gagal membaca daftar pengelola/investor.",
    };
  }

  if (!hasCapitalColumn && initialCapital > 0) {
    return {
      status: "error",
      message:
        "Jalankan migrasi supabase/migrations/0010_partner_initial_capital.sql di SQL Editor Supabase untuk menyimpan Modal Awal (Rp).",
    };
  }

  if (!hasBonusColumn && performanceBonus > 0) {
    return {
      status: "error",
      message:
        "Jalankan migrasi supabase/migrations/0009_partner_performance_bonus.sql di SQL Editor Supabase untuk menyimpan Bonus Gaji (Rp).",
    };
  }

  const otherActiveSum = roundPercent(
    existingRows
      .filter((r) => r.is_active && r.id !== data.id)
      .reduce((sum, r) => sum + Number(r.share_percent || 0), 0)
  );

  if (data.isActive && roundPercent(otherActiveSum + sharePercent) > 100) {
    const remaining = Math.max(0, roundPercent(100 - otherActiveSum));
    return {
      status: "error",
      message: `Total porsi melebihi 100%. Sisa porsi tersedia: ${formatPercentId(remaining)}.`,
    };
  }

  if (data.id) {
    // Clear legacy salary_bonus when saving so values are never double-counted.
    const updateRes =
      hasBonusColumn && hasCapitalColumn && hasSalaryBonusColumn
        ? await supabase
            .from("revenue_partners")
            .update({
              name: data.name,
              role: data.role,
              share_percent: sharePercent,
              performance_bonus: performanceBonus,
              salary_bonus: 0,
              initial_capital: initialCapital,
              payout_method: data.payoutMethod,
              payout_account_number: data.payoutAccountNumber,
              payout_account_name: data.payoutAccountName,
              note: data.note,
              is_active: data.isActive,
            })
            .eq("id", data.id)
            .select("id")
            .maybeSingle()
        : hasBonusColumn && hasCapitalColumn
          ? await supabase
              .from("revenue_partners")
              .update({
                name: data.name,
                role: data.role,
                share_percent: sharePercent,
                performance_bonus: performanceBonus,
                initial_capital: initialCapital,
                payout_method: data.payoutMethod,
                payout_account_number: data.payoutAccountNumber,
                payout_account_name: data.payoutAccountName,
                note: data.note,
                is_active: data.isActive,
              })
              .eq("id", data.id)
              .select("id")
              .maybeSingle()
          : hasBonusColumn
            ? await supabase
                .from("revenue_partners")
                .update({
                  name: data.name,
                  role: data.role,
                  share_percent: sharePercent,
                  performance_bonus: performanceBonus,
                  payout_method: data.payoutMethod,
                  payout_account_number: data.payoutAccountNumber,
                  payout_account_name: data.payoutAccountName,
                  note: data.note,
                  is_active: data.isActive,
                })
                .eq("id", data.id)
                .select("id")
                .maybeSingle()
            : await supabase
                .from("revenue_partners")
                .update({
                  name: data.name,
                  role: data.role,
                  share_percent: sharePercent,
                  payout_method: data.payoutMethod,
                  payout_account_number: data.payoutAccountNumber,
                  payout_account_name: data.payoutAccountName,
                  note: data.note,
                  is_active: data.isActive,
                })
                .eq("id", data.id)
                .select("id")
                .maybeSingle();

    const { data: updated, error } = updateRes;
    if (error) {
      return { status: "error", message: "Gagal memperbarui data pengelola/investor." };
    }
    if (!updated?.id) {
      return {
        status: "error",
        message: "Data pengelola/investor tidak ditemukan atau sudah dihapus.",
      };
    }

    await logAdminAction(user.id, "revenue_partner_updated", "revenue_partner", data.id, {
      name: data.name,
      role: data.role,
      sharePercent,
      performanceBonus,
      initialCapital,
      isActive: data.isActive,
    });
    revalidatePath("/admin/pembayaran");
    revalidatePath("/admin/log-aktivitas");
    return { status: "success", message: `Data "${data.name}" berhasil diperbarui.` };
  }

  const maxSort = existingRows.reduce((max, r) => Math.max(max, Number(r.sort_order || 0)), 0);
  const insertRes =
    hasBonusColumn && hasCapitalColumn && hasSalaryBonusColumn
      ? await supabase
          .from("revenue_partners")
          .insert({
            name: data.name,
            role: data.role,
            share_percent: sharePercent,
            performance_bonus: performanceBonus,
            salary_bonus: 0,
            initial_capital: initialCapital,
            payout_method: data.payoutMethod,
            payout_account_number: data.payoutAccountNumber,
            payout_account_name: data.payoutAccountName,
            note: data.note,
            is_active: data.isActive,
            sort_order: maxSort + 1,
          })
          .select("id")
          .single()
      : hasBonusColumn && hasCapitalColumn
        ? await supabase
            .from("revenue_partners")
            .insert({
              name: data.name,
              role: data.role,
              share_percent: sharePercent,
              performance_bonus: performanceBonus,
              initial_capital: initialCapital,
              payout_method: data.payoutMethod,
              payout_account_number: data.payoutAccountNumber,
              payout_account_name: data.payoutAccountName,
              note: data.note,
              is_active: data.isActive,
              sort_order: maxSort + 1,
            })
            .select("id")
            .single()
        : hasBonusColumn
          ? await supabase
              .from("revenue_partners")
              .insert({
                name: data.name,
                role: data.role,
                share_percent: sharePercent,
                performance_bonus: performanceBonus,
                payout_method: data.payoutMethod,
                payout_account_number: data.payoutAccountNumber,
                payout_account_name: data.payoutAccountName,
                note: data.note,
                is_active: data.isActive,
                sort_order: maxSort + 1,
              })
              .select("id")
              .single()
          : await supabase
              .from("revenue_partners")
              .insert({
                name: data.name,
                role: data.role,
                share_percent: sharePercent,
                payout_method: data.payoutMethod,
                payout_account_number: data.payoutAccountNumber,
                payout_account_name: data.payoutAccountName,
                note: data.note,
                is_active: data.isActive,
                sort_order: maxSort + 1,
              })
              .select("id")
              .single();

  const { data: inserted, error } = insertRes;
  if (error) {
    return { status: "error", message: "Gagal menambahkan pengelola/investor." };
  }

  await logAdminAction(
    user.id,
    "revenue_partner_created",
    "revenue_partner",
    inserted?.id ?? null,
    {
      name: data.name,
      role: data.role,
      sharePercent,
      performanceBonus,
      initialCapital,
      isActive: data.isActive,
    }
  );
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/log-aktivitas");
  return { status: "success", message: `"${data.name}" berhasil ditambahkan.` };
}

export async function deletePartnerAction(id: string): Promise<RevenueActionResult> {
  const { user } = await requireAdmin("/admin/pembayaran");
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) {
    return { status: "error", message: "ID pengelola/investor tidak valid." };
  }

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("revenue_partners")
    .delete()
    .eq("id", validId.data)
    .select("id, name, role, share_percent")
    .maybeSingle();
  if (error) {
    return { status: "error", message: "Gagal menghapus data pengelola/investor." };
  }
  if (!deleted?.id) {
    return { status: "error", message: "Data pengelola/investor tidak ditemukan atau sudah dihapus." };
  }

  await logAdminAction(user.id, "revenue_partner_deleted", "revenue_partner", validId.data, {
    name: deleted.name,
    role: deleted.role,
    sharePercent: Number(deleted.share_percent ?? 0),
  });
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/log-aktivitas");
  return { status: "success", message: `Data "${deleted.name}" berhasil dihapus.` };
}

export async function distributePartnersEvenlyAction(): Promise<RevenueActionResult> {
  const { user } = await requireAdmin("/admin/pembayaran");
  const supabase = await createClient();

  let rows: {
    id: string;
    name: string;
    share_percent: number;
    initial_capital?: number | null;
    performance_bonus?: number | null;
    salary_bonus?: number | null;
  }[] = [];

  const fullRes = await supabase
    .from("revenue_partners")
    .select("id, name, share_percent, initial_capital, performance_bonus, salary_bonus")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  let listErr = fullRes.error;
  rows = fullRes.data ?? [];

  if (listErr && isMissingColumnError(listErr)) {
    const legacyRes = await supabase
      .from("revenue_partners")
      .select("id, name, share_percent")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    listErr = legacyRes.error;
    rows = legacyRes.data ?? [];
  }

  if (listErr) {
    return {
      status: "error",
      message: isMissingTableError(listErr)
        ? "Jalankan migrasi supabase/migrations/0007_revenue_sharing.sql terlebih dahulu di Supabase."
        : "Gagal membaca daftar pengelola/investor aktif.",
    };
  }

  if (rows.length === 0) {
    return {
      status: "error",
      message: "Tambahkan minimal 1 pengelola/investor aktif terlebih dahulu.",
    };
  }

  const targetIds = new Set(
    selectEvenShareTargetIds(
      rows.map((r) => ({
        id: r.id,
        isActive: true,
        sharePercent: Number(r.share_percent ?? 0),
        initialCapital: Number(r.initial_capital ?? 0),
        performanceBonus: Number(r.performance_bonus ?? 0) + Number(r.salary_bonus ?? 0),
      }))
    )
  );

  const targets = rows.filter((r) => targetIds.has(r.id));
  const skippedCount = rows.length - targets.length;
  const percents = distributeEvenPercents(targets.length);
  const previous = targets.map((p) => ({
    id: p.id,
    share_percent: Number(p.share_percent ?? 0),
  }));

  const updates = await Promise.all(
    targets.map((partner, idx) =>
      supabase
        .from("revenue_partners")
        .update({ share_percent: percents[idx] })
        .eq("id", partner.id)
    )
  );

  if (updates.some((u) => u.error)) {
    await Promise.all(
      previous.map((item) =>
        supabase
          .from("revenue_partners")
          .update({ share_percent: item.share_percent })
          .eq("id", item.id)
      )
    );
    return {
      status: "error",
      message: "Sebagian porsi gagal diperbarui dan perubahan dikembalikan. Silakan coba lagi.",
    };
  }

  await logAdminAction(user.id, "revenue_partners_distributed_evenly", "revenue_partner", null, {
    count: targets.length,
    skippedPayrollOnly: skippedCount,
    percents,
  });
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/log-aktivitas");
  return {
    status: "success",
    message:
      skippedCount > 0
        ? `Porsi dibagi rata ke ${targets.length} pemegang porsi (total 100%). ${skippedCount} penerima khusus bonus gaji tetap 0%.`
        : `Porsi dibagi rata ke ${targets.length} orang aktif (total tepat 100%). Bonus gaji tidak berubah.`,
  };
}

export async function distributePartnersByCapitalAction(): Promise<RevenueActionResult> {
  const { user } = await requireAdmin("/admin/pembayaran");
  const supabase = await createClient();

  const { data: activePartners, error: listErr } = await supabase
    .from("revenue_partners")
    .select("id, name, share_percent, initial_capital")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (listErr) {
    if (isMissingColumnError(listErr)) {
      return {
        status: "error",
        message:
          "Jalankan migrasi supabase/migrations/0010_partner_initial_capital.sql terlebih dahulu di SQL Editor Supabase.",
      };
    }
    return {
      status: "error",
      message: isMissingTableError(listErr)
        ? "Jalankan migrasi supabase/migrations/0007_revenue_sharing.sql terlebih dahulu di Supabase."
        : "Gagal membaca data modal awal.",
    };
  }

  if (!activePartners || activePartners.length === 0) {
    return {
      status: "error",
      message: "Tambahkan minimal 1 pengelola/investor aktif terlebih dahulu.",
    };
  }

  const capitals = activePartners.map((p) => Number(p.initial_capital ?? 0));
  const totalCapital = capitals.reduce((sum, cap) => sum + (cap > 0 ? cap : 0), 0);
  if (totalCapital <= 0) {
    return {
      status: "error",
      message: "Isi Modal Awal (Rp) minimal 1 orang aktif terlebih dahulu.",
    };
  }

  const percents = distributePercentsByCapital(capitals);
  const previous = activePartners.map((p) => ({
    id: p.id,
    share_percent: Number(p.share_percent ?? 0),
  }));

  const updates = await Promise.all(
    activePartners.map((partner, idx) =>
      supabase
        .from("revenue_partners")
        .update({ share_percent: percents[idx] })
        .eq("id", partner.id)
    )
  );

  if (updates.some((u) => u.error)) {
    await Promise.all(
      previous.map((item) =>
        supabase
          .from("revenue_partners")
          .update({ share_percent: item.share_percent })
          .eq("id", item.id)
      )
    );
    return {
      status: "error",
      message: "Sebagian porsi gagal diperbarui dan perubahan dikembalikan. Silakan coba lagi.",
    };
  }

  await logAdminAction(
    user.id,
    "revenue_partners_distributed_by_capital",
    "revenue_partner",
    null,
    {
      count: activePartners.filter((_, idx) => (capitals[idx] ?? 0) > 0).length,
      totalCapital,
      percents,
    }
  );
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/log-aktivitas");
  return {
    status: "success",
    message: "Porsi bagi hasil disesuaikan proporsional terhadap Modal Awal (total tepat 100%).",
  };
}

export async function createPayoutBatchAction(
  input: z.input<typeof createPayoutBatchSchema>
): Promise<RevenueActionResult> {
  const { user } = await requireAdmin("/admin/pembayaran");
  const parsed = createPayoutBatchSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Data arsip pencairan belum lengkap.",
    };
  }

  const data = parsed.data;
  const supabase = await createClient();

  const { data: batch, error: batchError } = await supabase
    .from("revenue_payout_batches")
    .insert({
      period_key: data.periodKey,
      period_label: data.periodLabel,
      start_date: data.startDate,
      end_date: data.endDate,
      gross_revenue: Math.round(data.grossRevenue),
      operational_amount: Math.round(data.operationalAmount),
      net_profit: Math.round(data.netProfit),
      total_base_honor: Math.round(data.totalBonus),
      total_salary_bonus: 0,
      distributable_profit: Math.round(data.distributableProfit),
      total_distributed: Math.round(data.totalDistributed),
      unallocated_amount: Math.round(data.unallocatedAmount),
      note: data.note,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (batchError) {
    return {
      status: "error",
      message: isMissingTableError(batchError)
        ? "Jalankan migrasi supabase/migrations/0011_payroll_bonuses_and_payouts.sql di SQL Editor Supabase untuk menyimpan riwayat pencairan."
        : "Gagal menyimpan arsip pencairan periode.",
    };
  }

  const { error: itemsError } = await supabase.from("revenue_payout_items").insert(
    data.items.map((item) => ({
      batch_id: batch.id,
      partner_id: item.partnerId,
      partner_name: item.partnerName,
      partner_role: item.partnerRole,
      initial_capital: Math.round(item.initialCapital),
      capital_ratio_percent: roundPercent(item.capitalRatioPercent),
      base_honor: Math.round(item.bonusAmount),
      salary_bonus: 0,
      share_percent: roundPercent(item.sharePercent),
      share_amount: Math.round(item.shareAmount),
      total_amount: Math.round(item.totalAmount),
      payout_destination: item.payoutDestination,
      transfer_status: "pending",
    }))
  );

  if (itemsError) {
    await supabase.from("revenue_payout_batches").delete().eq("id", batch.id);
    return {
      status: "error",
      message: "Gagal menyimpan rincian penerima pencairan. Arsip dibatalkan agar data tetap utuh.",
    };
  }

  await logAdminAction(user.id, "revenue_payout_batch_created", "revenue_payout_batch", batch.id, {
    periodLabel: data.periodLabel,
    count: data.items.length,
    totalDistributed: Math.round(data.totalDistributed),
  });
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/log-aktivitas");
  return {
    status: "success",
    message: `Arsip pencairan "${data.periodLabel}" berhasil dikunci (${data.items.length} penerima).`,
  };
}

export async function togglePayoutItemStatusAction(
  itemId: string,
  nextStatus: "pending" | "paid"
): Promise<RevenueActionResult> {
  const { user } = await requireAdmin("/admin/pembayaran");
  const validId = z.string().uuid().safeParse(itemId);
  if (!validId.success || (nextStatus !== "pending" && nextStatus !== "paid")) {
    return { status: "error", message: "Status transfer tidak valid." };
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("revenue_payout_items")
    .update({
      transfer_status: nextStatus,
      paid_at: nextStatus === "paid" ? new Date().toISOString() : null,
    })
    .eq("id", validId.data)
    .select("id, partner_name, total_amount")
    .maybeSingle();

  if (error) {
    return { status: "error", message: "Gagal memperbarui status transfer." };
  }
  if (!updated?.id) {
    return { status: "error", message: "Data penerima pencairan tidak ditemukan." };
  }

  await logAdminAction(user.id, "revenue_payout_item_toggled", "revenue_payout_item", updated.id, {
    name: updated.partner_name,
    status: nextStatus,
    totalAmount: Number(updated.total_amount ?? 0),
  });
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/log-aktivitas");
  return {
    status: "success",
    message:
      nextStatus === "paid"
        ? `Transfer untuk "${updated.partner_name}" ditandai selesai.`
        : `Status transfer untuk "${updated.partner_name}" dikembalikan ke belum transfer.`,
  };
}

export async function deletePayoutBatchAction(batchId: string): Promise<RevenueActionResult> {
  const { user } = await requireAdmin("/admin/pembayaran");
  const validId = z.string().uuid().safeParse(batchId);
  if (!validId.success) {
    return { status: "error", message: "ID arsip pencairan tidak valid." };
  }

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("revenue_payout_batches")
    .delete()
    .eq("id", validId.data)
    .select("id, period_label, total_distributed")
    .maybeSingle();

  if (error) {
    return { status: "error", message: "Gagal menghapus arsip pencairan." };
  }
  if (!deleted?.id) {
    return { status: "error", message: "Arsip pencairan tidak ditemukan." };
  }

  await logAdminAction(user.id, "revenue_payout_batch_deleted", "revenue_payout_batch", validId.data, {
    periodLabel: deleted.period_label,
    totalDistributed: Number(deleted.total_distributed ?? 0),
  });
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/log-aktivitas");
  return {
    status: "success",
    message: `Arsip pencairan "${deleted.period_label}" dihapus.`,
  };
}
