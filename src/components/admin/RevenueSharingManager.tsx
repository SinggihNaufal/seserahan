"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, Users, Wallet, X } from "lucide-react";
import {
  deleteOperationalCostAction,
  deletePartnerAction,
  distributePartnersByCapitalAction,
  distributePartnersEvenlyAction,
  saveOperationalCostAction,
  savePartnerAction,
} from "@/app/admin/revenue-actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatRupiah } from "@/lib/domain/orders";
import {
  amountToPercent,
  formatPercentId,
  formatPayoutDestination,
  formatRibuanInput,
  MAX_OPERATIONAL_PERCENT,
  parseRibuanInput,
  PARTNER_ROLE_LABELS,
  PAYOUT_METHODS,
  percentToAmount,
  roundPercent,
  selectEvenShareTargetIds,
  type CostAmountType,
  type PartnerRole,
  type RevenueCostItem,
  type RevenueDistributionSummary,
  type RevenuePartner,
} from "@/lib/domain/revenueSharing";

type ManagerTab = "partners" | "costs";

interface RevenueSharingManagerProps {
  open: boolean;
  initialTab?: ManagerTab;
  onClose: () => void;
  costItems: RevenueCostItem[];
  partners: RevenuePartner[];
  rangeLabel: string;
  distribution: RevenueDistributionSummary;
  migrationRequired: boolean;
  fixedCostMigrationRequired: boolean;
  partnerBonusMigrationRequired: boolean;
  partnerCapitalMigrationRequired: boolean;
}

function parseLocaleDecimal(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (cleaned === "") return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function RevenueSharingManager(props: RevenueSharingManagerProps) {
  if (!props.open) return null;
  return (
    <RevenueSharingManagerInner
      key={props.initialTab ?? "partners"}
      initialTab={props.initialTab ?? "partners"}
      onClose={props.onClose}
      costItems={props.costItems}
      partners={props.partners}
      rangeLabel={props.rangeLabel}
      distribution={props.distribution}
      migrationRequired={props.migrationRequired}
      fixedCostMigrationRequired={props.fixedCostMigrationRequired}
      partnerBonusMigrationRequired={props.partnerBonusMigrationRequired}
      partnerCapitalMigrationRequired={props.partnerCapitalMigrationRequired}
    />
  );
}

function RevenueSharingManagerInner({
  initialTab,
  onClose,
  costItems,
  partners,
  rangeLabel,
  distribution,
  migrationRequired,
  fixedCostMigrationRequired,
  partnerBonusMigrationRequired,
  partnerCapitalMigrationRequired,
}: Omit<RevenueSharingManagerProps, "open" | "initialTab"> & { initialTab: ManagerTab }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const [tab, setTab] = useState<ManagerTab>(initialTab);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [confirmDistributeOpen, setConfirmDistributeOpen] = useState(false);
  const [confirmCapitalOpen, setConfirmCapitalOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const [editingPartnerId, setEditingPartnerId] = useState<string | null>(null);
  const [partnerName, setPartnerName] = useState("");
  const [partnerRole, setPartnerRole] = useState<PartnerRole>("investor");
  const [partnerInitialCapital, setPartnerInitialCapital] = useState("");
  const [partnerBonus, setPartnerBonus] = useState("");
  const [partnerPercent, setPartnerPercent] = useState("");
  const [partnerAmount, setPartnerAmount] = useState("");
  const [partnerAutoSync, setPartnerAutoSync] = useState(true);
  const [payoutMethod, setPayoutMethod] = useState("");
  const [payoutAccountNumber, setPayoutAccountNumber] = useState("");
  const [payoutAccountName, setPayoutAccountName] = useState("");
  const [partnerNote, setPartnerNote] = useState("");
  const [partnerActive, setPartnerActive] = useState(true);
  const [deletePartnerTarget, setDeletePartnerTarget] = useState<RevenuePartner | null>(null);

  const [editingCostId, setEditingCostId] = useState<string | null>(null);
  const [costName, setCostName] = useState("");
  const [costAmountType, setCostAmountType] = useState<CostAmountType>("percent");
  const [costPercent, setCostPercent] = useState("");
  const [costAmount, setCostAmount] = useState("");
  const [costAutoSync, setCostAutoSync] = useState(true);
  const [costNote, setCostNote] = useState("");
  const [costActive, setCostActive] = useState(true);
  const [deleteCostTarget, setDeleteCostTarget] = useState<RevenueCostItem | null>(null);

  useEffect(() => {
    openerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) dialog.close();
      openerRef.current?.focus();
    };
  }, []);

  const grossBase = distribution.grossPaidRevenue;
  const netBase = distribution.netProfit;

  const otherActivePartners = partners.filter((p) => p.isActive && p.id !== editingPartnerId);
  const otherActiveComp = otherActivePartners.reduce(
    (sum, p) => sum + Math.max(0, Math.round(p.performanceBonus || 0)),
    0
  );
  const otherActiveCapitals = otherActivePartners.reduce(
    (sum, p) => sum + Math.max(0, Math.round(p.initialCapital || 0)),
    0
  );
  const otherActivePercentSum = roundPercent(
    otherActivePartners.reduce((sum, p) => sum + Math.max(0, p.sharePercent || 0), 0)
  );
  const availablePercentForDraft = Math.max(0, roundPercent(100 - otherActivePercentSum));

  const draftCapitalRaw = parseRibuanInput(partnerInitialCapital) ?? 0;
  const draftBonusRaw = parseRibuanInput(partnerBonus) ?? 0;
  const liveShareBase = Math.max(
    0,
    netBase - otherActiveComp - (partnerActive ? draftBonusRaw : 0)
  );
  const projectedTotalCapital = otherActiveCapitals + (partnerActive ? draftCapitalRaw : 0);
  const draftCapitalRatio =
    projectedTotalCapital > 0 && draftCapitalRaw > 0
      ? roundPercent((draftCapitalRaw / projectedTotalCapital) * 100)
      : 0;

  const draftPct = parseLocaleDecimal(partnerPercent);
  const percentExceeded =
    partnerActive && draftPct !== null && roundPercent(draftPct) > availablePercentForDraft;
  const draftShareAmt =
    liveShareBase > 0 && draftPct !== null && draftPct > 0
      ? percentToAmount(Math.min(100, draftPct), liveShareBase)
      : 0;
  const draftTotalAmt = draftBonusRaw + draftShareAmt;

  const partnerBreakdownMap = new Map(distribution.partnerBreakdown.map((p) => [p.id, p]));
  const costBreakdownMap = new Map(distribution.costBreakdown.map((c) => [c.id, c]));

  const activePartners = partners.filter((p) => p.isActive);
  const evenTargetIds = selectEvenShareTargetIds(partners);
  const evenSkippedCount = Math.max(0, activePartners.length - evenTargetIds.length);
  const capitalEligibleCount = activePartners.filter((p) => p.initialCapital > 0).length;

  const totalPartnerPercent = roundPercent(
    activePartners.reduce((sum, p) => sum + p.sharePercent, 0)
  );
  const remainingPartnerPercent = Math.max(0, roundPercent(100 - totalPartnerPercent));

  const activePercentCosts = costItems.filter((c) => c.isActive && c.amountType !== "fixed");
  const totalPercentCost = roundPercent(activePercentCosts.reduce((sum, c) => sum + c.percent, 0));
  const remainingCostPercent = Math.max(
    0,
    roundPercent(MAX_OPERATIONAL_PERCENT - totalPercentCost)
  );

  function syncDraftAmount(pctRaw: string, shareBase: number) {
    if (!partnerAutoSync) return;
    const pct = parseLocaleDecimal(pctRaw);
    if (pct !== null && shareBase > 0) {
      setPartnerAmount(formatRibuanInput(percentToAmount(Math.min(100, pct), shareBase)));
    } else {
      setPartnerAmount("");
    }
  }

  function resetPartnerForm() {
    setEditingPartnerId(null);
    setPartnerName("");
    setPartnerRole("investor");
    setPartnerInitialCapital("");
    setPartnerBonus("");
    setPartnerPercent("");
    setPartnerAmount("");
    setPayoutMethod("");
    setPayoutAccountNumber("");
    setPayoutAccountName("");
    setPartnerNote("");
    setPartnerActive(true);
  }

  function resetCostForm() {
    setEditingCostId(null);
    setCostName("");
    setCostAmountType("percent");
    setCostPercent("");
    setCostAmount("");
    setCostNote("");
    setCostActive(true);
  }

  function handlePartnerBonusChange(raw: string) {
    const formatted = formatRibuanInput(raw);
    setPartnerBonus(formatted);
    const nextBonus = partnerActive ? (parseRibuanInput(formatted) ?? 0) : 0;
    const nextShareBase = Math.max(0, netBase - otherActiveComp - nextBonus);
    syncDraftAmount(partnerPercent, nextShareBase);
  }

  function handlePartnerPercentChange(raw: string) {
    setPartnerPercent(raw);
    syncDraftAmount(raw, liveShareBase);
  }

  function handlePartnerAmountChange(raw: string) {
    const formatted = formatRibuanInput(raw);
    setPartnerAmount(formatted);
    if (!partnerAutoSync) return;
    const num = parseRibuanInput(formatted);
    if (num === null || liveShareBase <= 0) {
      setPartnerPercent("");
      return;
    }
    setPartnerPercent(String(amountToPercent(num, liveShareBase, 100)));
  }

  function handlePartnerAutoSyncChange(checked: boolean) {
    setPartnerAutoSync(checked);
    if (checked) {
      const pct = parseLocaleDecimal(partnerPercent);
      if (pct !== null && liveShareBase > 0) {
        setPartnerAmount(formatRibuanInput(percentToAmount(Math.min(100, pct), liveShareBase)));
      } else {
        setPartnerAmount("");
      }
    } else {
      setPartnerAmount("");
    }
  }

  function handlePartnerActiveChange(checked: boolean) {
    setPartnerActive(checked);
    const nextBonus = checked ? draftBonusRaw : 0;
    const nextShareBase = Math.max(0, netBase - otherActiveComp - nextBonus);
    syncDraftAmount(partnerPercent, nextShareBase);
  }

  function handleApplyCapitalRatio() {
    if (draftCapitalRatio <= 0) return;
    const pctStr = String(draftCapitalRatio);
    setPartnerPercent(pctStr);
    syncDraftAmount(pctStr, liveShareBase);
  }

  function handleCostTypeChange(nextType: CostAmountType) {
    setCostAmountType(nextType);
    if (!costAutoSync) {
      if (nextType === "fixed") setCostPercent("");
      else setCostAmount("");
      return;
    }
    if (nextType === "fixed") {
      const numAmt = parseRibuanInput(costAmount);
      const numPct = parseLocaleDecimal(costPercent);
      if (numAmt !== null) {
        setCostPercent(grossBase > 0 ? String(amountToPercent(numAmt, grossBase, 100)) : "");
      } else if (numPct !== null && grossBase > 0) {
        setCostAmount(formatRibuanInput(percentToAmount(numPct, grossBase)));
      }
      return;
    }
    const numPct = parseLocaleDecimal(costPercent);
    const numAmt = parseRibuanInput(costAmount);
    if (numPct !== null) {
      const clamped = Math.min(MAX_OPERATIONAL_PERCENT, Math.max(0, roundPercent(numPct)));
      setCostPercent(String(clamped));
      setCostAmount(grossBase > 0 ? formatRibuanInput(percentToAmount(clamped, grossBase)) : "");
    } else if (numAmt !== null && grossBase > 0) {
      setCostPercent(String(amountToPercent(numAmt, grossBase, MAX_OPERATIONAL_PERCENT)));
    }
  }

  function handleCostPercentChange(raw: string) {
    setCostPercent(raw);
    if (!costAutoSync) return;
    const num = parseLocaleDecimal(raw);
    if (num === null || grossBase <= 0) {
      if (costAmountType === "percent") setCostAmount("");
      return;
    }
    setCostAmount(formatRibuanInput(percentToAmount(num, grossBase)));
  }

  function handleCostAmountChange(raw: string) {
    const formatted = formatRibuanInput(raw);
    setCostAmount(formatted);
    if (!costAutoSync) return;
    const num = parseRibuanInput(formatted);
    if (num === null || grossBase <= 0) {
      if (costAmountType === "fixed") setCostPercent("");
      return;
    }
    const maxPct = costAmountType === "percent" ? MAX_OPERATIONAL_PERCENT : 100;
    setCostPercent(String(amountToPercent(num, grossBase, maxPct)));
  }

  function handleCostAutoSyncChange(checked: boolean) {
    setCostAutoSync(checked);
    if (!checked) {
      if (costAmountType === "fixed") setCostPercent("");
      else setCostAmount("");
      return;
    }
    if (grossBase <= 0) return;
    if (costAmountType === "fixed") {
      const amt = parseRibuanInput(costAmount);
      if (amt !== null) setCostPercent(String(amountToPercent(amt, grossBase, 100)));
    } else {
      const pct = parseLocaleDecimal(costPercent);
      if (pct !== null) {
        setCostAmount(formatRibuanInput(percentToAmount(pct, grossBase)));
      }
    }
  }

  function startEditPartner(item: RevenuePartner) {
    setTab("partners");
    setFeedback(null);
    setEditingPartnerId(item.id);
    setPartnerName(item.name);
    setPartnerRole(item.role);
    setPartnerInitialCapital(item.initialCapital > 0 ? formatRibuanInput(item.initialCapital) : "");
    setPartnerBonus(item.performanceBonus > 0 ? formatRibuanInput(item.performanceBonus) : "");
    setPartnerPercent(String(item.sharePercent));
    const shareBase = distribution.distributableProfit;
    setPartnerAmount(
      partnerAutoSync && shareBase > 0 && item.sharePercent > 0
        ? formatRibuanInput(percentToAmount(item.sharePercent, shareBase))
        : ""
    );
    setPayoutMethod(item.payoutMethod);
    setPayoutAccountNumber(item.payoutAccountNumber);
    setPayoutAccountName(item.payoutAccountName);
    setPartnerNote(item.note);
    setPartnerActive(item.isActive);
  }

  function startEditCost(item: RevenueCostItem) {
    setTab("costs");
    setFeedback(null);
    setEditingCostId(item.id);
    setCostName(item.name);
    setCostAmountType(item.amountType);
    if (item.amountType === "fixed") {
      setCostAmount(formatRibuanInput(item.fixedAmount));
      setCostPercent(
        costAutoSync && grossBase > 0
          ? String(amountToPercent(item.fixedAmount, grossBase, 100))
          : ""
      );
    } else {
      setCostPercent(String(item.percent));
      setCostAmount(
        costAutoSync && grossBase > 0
          ? formatRibuanInput(percentToAmount(item.percent, grossBase))
          : ""
      );
    }
    setCostNote(item.note);
    setCostActive(item.isActive);
  }

  function handleSavePartner(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    const fd = new FormData();
    if (editingPartnerId) fd.set("id", editingPartnerId);
    fd.set("name", partnerName);
    fd.set("role", partnerRole);
    fd.set("sharePercent", partnerPercent);
    fd.set("performanceBonus", String(parseRibuanInput(partnerBonus) ?? 0));
    fd.set("initialCapital", String(parseRibuanInput(partnerInitialCapital) ?? 0));
    fd.set("payoutMethod", payoutMethod);
    fd.set("payoutAccountNumber", payoutAccountNumber);
    fd.set("payoutAccountName", payoutAccountName);
    fd.set("note", partnerNote);
    if (partnerActive) fd.set("isActive", "on");

    startTransition(async () => {
      const result = await savePartnerAction(fd);
      setFeedback({ type: result.status, text: result.message });
      if (result.status === "success") {
        resetPartnerForm();
        router.refresh();
      }
    });
  }

  function handleDistributeEvenly() {
    setConfirmDistributeOpen(false);
    setFeedback(null);
    startTransition(async () => {
      const result = await distributePartnersEvenlyAction();
      setFeedback({ type: result.status, text: result.message });
      if (result.status === "success") {
        resetPartnerForm();
        router.refresh();
      }
    });
  }

  function handleDistributeByCapital() {
    setConfirmCapitalOpen(false);
    setFeedback(null);
    startTransition(async () => {
      const result = await distributePartnersByCapitalAction();
      setFeedback({ type: result.status, text: result.message });
      if (result.status === "success") {
        resetPartnerForm();
        router.refresh();
      }
    });
  }

  function handleDeletePartner() {
    if (!deletePartnerTarget) return;
    const targetId = deletePartnerTarget.id;
    setFeedback(null);
    startTransition(async () => {
      const result = await deletePartnerAction(targetId);
      setFeedback({ type: result.status, text: result.message });
      setDeletePartnerTarget(null);
      if (editingPartnerId === targetId) resetPartnerForm();
      if (result.status === "success") router.refresh();
    });
  }

  function handleSaveCost(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);
    const fd = new FormData();
    if (editingCostId) fd.set("id", editingCostId);
    fd.set("name", costName);
    fd.set("amountType", costAmountType);
    fd.set("percent", costAmountType === "percent" ? costPercent : "0");
    fd.set("fixedAmount", costAmountType === "fixed" ? String(parseRibuanInput(costAmount) ?? 0) : "0");
    fd.set("note", costNote);
    if (costActive) fd.set("isActive", "on");

    startTransition(async () => {
      const result = await saveOperationalCostAction(fd);
      setFeedback({ type: result.status, text: result.message });
      if (result.status === "success") {
        resetCostForm();
        router.refresh();
      }
    });
  }

  function handleDeleteCost() {
    if (!deleteCostTarget) return;
    const targetId = deleteCostTarget.id;
    setFeedback(null);
    startTransition(async () => {
      const result = await deleteOperationalCostAction(targetId);
      setFeedback({ type: result.status, text: result.message });
      setDeleteCostTarget(null);
      if (editingCostId === targetId) resetCostForm();
      if (result.status === "success") router.refresh();
    });
  }

  const shareBaseNote =
    liveShareBase > 0
      ? `Sisa laba bagi hasil: ${formatRupiah(liveShareBase)}`
      : netBase <= 0
        ? "Laba bersih periode ini Rp0."
        : "Laba bersih periode ini terserap bonus gaji.";

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onCancel={(e) => {
          e.preventDefault();
          if (!pending) onClose();
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current && !pending) onClose();
        }}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-[18px] border border-border bg-paper p-0 text-charcoal shadow-xl"
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <h2 id={titleId} className="editorial-heading text-2xl sm:text-3xl">
                Atur Operasional &amp; Bagi Hasil
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Periode aktif: <strong className="text-charcoal">{rangeLabel}</strong> · Omzet
                Lunas <strong className="text-charcoal">{formatRupiah(grossBase)}</strong> · Laba
                Bersih <strong className="text-deep-sage">{formatRupiah(netBase)}</strong>
              </p>
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={onClose}
              aria-label="Tutup pengaturan bagi hasil"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-ivory hover:text-charcoal disabled:opacity-50"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Tab pengaturan bagi hasil"
            className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-b border-border"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "partners"}
              onClick={() => {
                setTab("partners");
                setFeedback(null);
              }}
              className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors ${
                tab === "partners"
                  ? "border-deep-sage text-deep-sage"
                  : "border-transparent text-muted hover:text-charcoal"
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pengelola &amp; Investor ({partners.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "costs"}
              onClick={() => {
                setTab("costs");
                setFeedback(null);
              }}
              className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors ${
                tab === "costs"
                  ? "border-deep-sage text-deep-sage"
                  : "border-transparent text-muted hover:text-charcoal"
              }`}
            >
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Biaya Operasional ({costItems.length})</span>
            </button>
          </div>

          {migrationRequired ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-warning bg-warning-bg px-4 py-3 text-xs leading-relaxed text-warning-ink"
            >
              Tabel pengaturan bagi hasil belum tersedia di database. Jalankan file{" "}
              <code className="font-semibold">supabase/migrations/0007_revenue_sharing.sql</code>{" "}
              di SQL Editor Supabase agar perubahan bisa disimpan.
            </div>
          ) : null}

          {feedback ? (
            <div
              role={feedback.type === "success" ? "status" : "alert"}
              className={`mt-4 rounded-xl border px-4 py-2.5 text-sm ${
                feedback.type === "success"
                  ? "border-success bg-success-bg text-success-ink"
                  : "border-danger bg-danger-bg text-danger-ink"
              }`}
            >
              {feedback.text}
            </div>
          ) : null}

          {tab === "partners" ? (
            <div className="mt-5 space-y-5">
              <div className="flex flex-col gap-3 rounded-[12px] bg-ivory p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-charcoal">
                    Porsi terpakai{" "}
                    <strong className="text-deep-sage">
                      {formatPercentId(totalPartnerPercent)}
                    </strong>{" "}
                    ({formatRupiah(distribution.totalShareDistributedAmount)}) · Sisa{" "}
                    <strong>{formatPercentId(remainingPartnerPercent)}</strong> (
                    {formatRupiah(distribution.unallocatedAmount)})
                  </p>
                  {distribution.totalInitialCapital > 0 || distribution.totalPerformanceBonus > 0 ? (
                    <p className="mt-1 text-[11px] leading-relaxed text-muted">
                      {distribution.totalInitialCapital > 0 ? (
                        <>
                          Total Modal Awal:{" "}
                          <strong className="text-charcoal">
                            {formatRupiah(distribution.totalInitialCapital)}
                          </strong>
                          {distribution.totalPerformanceBonus > 0 ? " · " : ""}
                        </>
                      ) : null}
                      {distribution.totalPerformanceBonus > 0 ? (
                        <>
                          Bonus Gaji:{" "}
                          <strong className="text-charcoal">
                            {formatRupiah(distribution.totalPerformanceBonus)}
                          </strong>{" "}
                          · Sisa Bagi Hasil:{" "}
                          <strong className="text-deep-sage">
                            {formatRupiah(distribution.distributableProfit)}
                          </strong>
                        </>
                      ) : null}
                    </p>
                  ) : null}
                  <div className="mt-2 h-2 w-full max-w-md overflow-hidden rounded-full bg-surface-subtle">
                    <div
                      className="h-full rounded-full bg-deep-sage transition-all"
                      style={{ width: `${Math.min(100, totalPartnerPercent)}%` }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={pending || migrationRequired || capitalEligibleCount === 0}
                    onClick={() => setConfirmCapitalOpen(true)}
                    className="button-secondary text-xs sm:!min-h-[38px] sm:!px-3.5 sm:!py-1.5"
                  >
                    Bagi Sesuai Modal
                  </button>
                  <button
                    type="button"
                    disabled={pending || migrationRequired || activePartners.length === 0}
                    onClick={() => setConfirmDistributeOpen(true)}
                    className="button-secondary text-xs sm:!min-h-[38px] sm:!px-3.5 sm:!py-1.5"
                  >
                    Bagi Rata
                  </button>
                </div>
              </div>

              {partnerCapitalMigrationRequired && draftCapitalRaw > 0 ? (
                <div
                  role="alert"
                  className="rounded-xl border border-warning bg-warning-bg px-4 py-3 text-xs leading-relaxed text-warning-ink"
                >
                  Untuk menyimpan <strong>Modal Awal (Rp)</strong>, jalankan{" "}
                  <code className="font-semibold">
                    supabase/migrations/0010_partner_initial_capital.sql
                  </code>{" "}
                  di SQL Editor Supabase.
                </div>
              ) : null}

              {partnerBonusMigrationRequired && draftBonusRaw > 0 ? (
                <div
                  role="alert"
                  className="rounded-xl border border-warning bg-warning-bg px-4 py-3 text-xs leading-relaxed text-warning-ink"
                >
                  Untuk menyimpan <strong>Bonus Gaji (Rp)</strong>, jalankan{" "}
                  <code className="font-semibold">
                    supabase/migrations/0009_partner_performance_bonus.sql
                  </code>{" "}
                  di SQL Editor Supabase.
                </div>
              ) : null}

              <form
                onSubmit={handleSavePartner}
                className="space-y-4 rounded-[12px] border border-border bg-paper p-4 sm:p-5"
              >
                <h3 className="text-sm font-semibold text-charcoal">
                  {editingPartnerId ? "Ubah Data Pengelola / Investor" : "Tambah Orang / Investor"}
                </h3>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="rev-partner-name"
                      className="mb-1.5 block text-xs font-medium text-charcoal"
                    >
                      Nama Lengkap *
                    </label>
                    <input
                      id="rev-partner-name"
                      type="text"
                      required
                      value={partnerName}
                      onChange={(e) => setPartnerName(e.target.value)}
                      placeholder="Contoh: Nama partner"
                      className="form-field"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="rev-partner-role"
                      className="mb-1.5 block text-xs font-medium text-charcoal"
                    >
                      Peran
                    </label>
                    <select
                      id="rev-partner-role"
                      value={partnerRole}
                      onChange={(e) => setPartnerRole(e.target.value as PartnerRole)}
                      className="form-field"
                    >
                      <option value="pengelola">Pengelola</option>
                      <option value="investor">Investor</option>
                      <option value="partner">Partner</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="rev-partner-capital"
                      className="mb-1.5 block text-xs font-medium text-charcoal"
                    >
                      Modal Awal (Rp){" "}
                      <span className="font-normal text-muted">(opsional)</span>
                    </label>
                    <input
                      id="rev-partner-capital"
                      type="text"
                      inputMode="numeric"
                      value={partnerInitialCapital}
                      onChange={(e) =>
                        setPartnerInitialCapital(formatRibuanInput(e.target.value))
                      }
                      placeholder="Contoh: 10.000.000"
                      className="form-field tabular-nums"
                    />
                    {draftCapitalRaw > 0 && projectedTotalCapital > 0 ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                        <span>
                          Rasio modal ~<strong className="text-charcoal">{formatPercentId(draftCapitalRatio)}</strong> dari total {formatRupiah(projectedTotalCapital)}
                        </span>
                        <button
                          type="button"
                          onClick={handleApplyCapitalRatio}
                          className="font-semibold text-deep-sage underline underline-offset-2 hover:text-charcoal"
                        >
                          Pakai {formatPercentId(draftCapitalRatio)}
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label
                      htmlFor="rev-partner-bonus"
                      className="mb-1.5 block text-xs font-medium text-charcoal"
                    >
                      Bonus Gaji (Rp){" "}
                      <span className="font-normal text-muted">(opsional, tetap)</span>
                    </label>
                    <input
                      id="rev-partner-bonus"
                      type="text"
                      inputMode="numeric"
                      value={partnerBonus}
                      onChange={(e) => handlePartnerBonusChange(e.target.value)}
                      placeholder="Contoh: 500.000"
                      className="form-field tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="flex min-h-[44px] items-center gap-2.5 rounded-[10px] border border-border bg-ivory/70 px-3.5 py-2 text-xs text-charcoal">
                    <input
                      type="checkbox"
                      checked={partnerAutoSync}
                      onChange={(e) => handlePartnerAutoSyncChange(e.target.checked)}
                      className="h-4 w-4 shrink-0 rounded accent-deep-sage"
                    />
                    <span>
                      <strong className="font-medium">Hitung otomatis % ⇄ Rp</strong>{" "}
                      <span className="text-[11px] text-muted">
                        (Saat tidak dicentang, kolom Nominal tidak ikut terisi otomatis)
                      </span>
                    </span>
                  </label>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="rev-partner-percent"
                        className="mb-1.5 block text-xs font-medium text-charcoal"
                      >
                        Porsi Bagi Hasil (%)
                      </label>
                      <input
                        id="rev-partner-percent"
                        type="number"
                        inputMode="decimal"
                        required={partnerActive && draftBonusRaw <= 0 && draftCapitalRaw <= 0}
                        min="0"
                        max="100"
                        step="0.01"
                        value={partnerPercent}
                        onChange={(e) => handlePartnerPercentChange(e.target.value)}
                        placeholder={`Maks. sisa ${formatPercentId(availablePercentForDraft)}`}
                        className="form-field tabular-nums"
                      />
                      {percentExceeded ? (
                        <p className="mt-1 text-[11px] font-medium text-danger-ink">
                          Melebihi sisa porsi tersedia ({formatPercentId(availablePercentForDraft)}).
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <label
                        htmlFor="rev-partner-amount"
                        className="mb-1.5 block text-xs font-medium text-charcoal"
                      >
                        Nominal Bagi Hasil (Rp)
                      </label>
                      <input
                        id="rev-partner-amount"
                        type="text"
                        inputMode="numeric"
                        disabled={!partnerAutoSync || liveShareBase <= 0}
                        value={partnerAutoSync ? partnerAmount : ""}
                        onChange={(e) => handlePartnerAmountChange(e.target.value)}
                        placeholder={
                          !partnerAutoSync
                            ? "Otomatis nonaktif"
                            : liveShareBase > 0
                              ? "Contoh: 1.500.000"
                              : "Sisa laba Rp0"
                        }
                        className="form-field tabular-nums"
                      />
                    </div>
                  </div>
                  <p className="rounded-[10px] bg-ivory/70 px-3 py-2 text-[11px] leading-relaxed text-muted">
                    Estimasi diterima:{" "}
                    <strong className="text-charcoal tabular-nums">
                      Bonus Gaji {formatRupiah(draftBonusRaw)}
                    </strong>{" "}
                    +{" "}
                    <strong className="text-charcoal tabular-nums">
                      Bagi Hasil {formatRupiah(draftShareAmt)}
                    </strong>{" "}
                    ={" "}
                    <strong className="text-deep-sage tabular-nums">
                      Total {formatRupiah(draftTotalAmt)}
                    </strong>{" "}
                    · {shareBaseNote}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="rev-partner-method"
                      className="mb-1.5 block text-xs font-medium text-charcoal"
                    >
                      Bank / E-Wallet
                    </label>
                    <select
                      id="rev-partner-method"
                      value={payoutMethod}
                      onChange={(e) => setPayoutMethod(e.target.value)}
                      className="form-field"
                    >
                      <option value="">Pilih metode</option>
                      {payoutMethod &&
                      !(PAYOUT_METHODS as readonly string[]).includes(payoutMethod) ? (
                        <option value={payoutMethod}>{payoutMethod}</option>
                      ) : null}
                      {PAYOUT_METHODS.map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="rev-partner-number"
                      className="mb-1.5 block text-xs font-medium text-charcoal"
                    >
                      No. Rekening / E-Wallet
                    </label>
                    <input
                      id="rev-partner-number"
                      type="text"
                      value={payoutAccountNumber}
                      onChange={(e) => setPayoutAccountNumber(e.target.value)}
                      placeholder="Nomor rekening atau HP"
                      className="form-field"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="rev-partner-holder"
                      className="mb-1.5 block text-xs font-medium text-charcoal"
                    >
                      Atas Nama Rekening
                    </label>
                    <input
                      id="rev-partner-holder"
                      type="text"
                      value={payoutAccountName}
                      onChange={(e) => setPayoutAccountName(e.target.value)}
                      placeholder="Nama pemilik rekening"
                      className="form-field"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="rev-partner-note"
                      className="mb-1.5 block text-xs font-medium text-charcoal"
                    >
                      Catatan <span className="font-normal text-muted">(opsional)</span>
                    </label>
                    <input
                      id="rev-partner-note"
                      type="text"
                      value={partnerNote}
                      onChange={(e) => setPartnerNote(e.target.value)}
                      placeholder="Contoh: Modal batch 1 / bonus target"
                      className="form-field"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
                  <label className="flex min-h-[44px] items-center gap-2.5 text-xs font-medium text-charcoal">
                    <input
                      type="checkbox"
                      checked={partnerActive}
                      onChange={(e) => handlePartnerActiveChange(e.target.checked)}
                      className="h-4 w-4 rounded accent-deep-sage"
                    />
                    <span>Aktif ikut bagi hasil</span>
                  </label>
                  <div className="flex items-center gap-2.5">
                    {editingPartnerId ? (
                      <button
                        type="button"
                        onClick={resetPartnerForm}
                        className="button-secondary text-xs"
                      >
                        Batal Ubah
                      </button>
                    ) : null}
                    <button
                      type="submit"
                      disabled={pending || migrationRequired || percentExceeded}
                      className="button-primary text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {pending
                          ? "Menyimpan..."
                          : editingPartnerId
                            ? "Simpan Perubahan"
                            : "Tambah Orang"}
                      </span>
                    </button>
                  </div>
                </div>
              </form>

              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
                  Daftar Pengelola &amp; Investor ({partners.length})
                </p>
                {partners.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-strong bg-ivory px-4 py-6 text-center text-xs text-muted">
                    Belum ada pengelola atau investor terdaftar. Tambahkan melalui formulir di atas.
                  </p>
                ) : (
                  <ul className="max-h-[280px] divide-y divide-border overflow-y-auto rounded-[12px] border border-border bg-paper">
                    {partners.map((partner) => {
                      const liveItem = partner.isActive
                        ? partnerBreakdownMap.get(partner.id)
                        : undefined;
                      const liveAmount = liveItem?.amount ?? 0;
                      const ratio = liveItem?.capitalRatioPercent ?? 0;
                      return (
                        <li
                          key={partner.id}
                          className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-sm font-semibold text-charcoal">{partner.name}</p>
                              <span className="status-badge bg-ivory text-deep-sage">
                                {PARTNER_ROLE_LABELS[partner.role]}
                              </span>
                              {partner.initialCapital > 0 ? (
                                <span className="status-badge bg-ivory text-charcoal tabular-nums">
                                  Modal {formatRupiah(partner.initialCapital)}
                                  {partner.isActive && ratio > 0
                                    ? ` (${formatPercentId(ratio)})`
                                    : ""}
                                </span>
                              ) : null}
                              {partner.performanceBonus > 0 ? (
                                <span className="status-badge bg-linen text-charcoal tabular-nums">
                                  Bonus {formatRupiah(partner.performanceBonus)}
                                </span>
                              ) : null}
                              <span className="status-badge bg-surface-subtle text-charcoal tabular-nums">
                                {formatPercentId(partner.sharePercent)}
                              </span>
                              {partner.isActive ? (
                                <span className="text-xs font-semibold tabular-nums text-deep-sage">
                                  Total {formatRupiah(liveAmount)}
                                </span>
                              ) : (
                                <span className="status-badge bg-warning-bg text-warning-ink">
                                  Nonaktif
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-muted">
                              {formatPayoutDestination(partner)}
                              {partner.note ? ` · ${partner.note}` : ""}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              disabled={pending || migrationRequired}
                              onClick={() => startEditPartner(partner)}
                              aria-label={`Ubah data ${partner.name}`}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-button-secondary-border bg-button-secondary px-3 text-xs font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover sm:min-h-[34px]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              <span>Ubah</span>
                            </button>
                            <button
                              type="button"
                              disabled={pending || migrationRequired}
                              onClick={() => setDeletePartnerTarget(partner)}
                              aria-label={`Hapus data ${partner.name}`}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-danger/70 bg-danger-bg px-3 text-xs font-medium text-danger-ink transition-colors hover:border-danger hover:bg-danger-bg-hover sm:min-h-[34px]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              <div className="rounded-[12px] bg-ivory p-4 text-xs leading-relaxed text-charcoal">
                <p>
                  Total Operasional periode ini:{" "}
                  <strong className="text-deep-sage">
                    {formatRupiah(distribution.totalOperationalAmount)}
                  </strong>{" "}
                  ({formatPercentId(distribution.effectiveOperationalPercent)} dari Omzet Lunas{" "}
                  {formatRupiah(grossBase)}).
                </p>
                <p className="mt-1 text-muted">
                  Porsi persentase aktif:{" "}
                  <strong className="text-charcoal">{formatPercentId(totalPercentCost)}</strong> /{" "}
                  {MAX_OPERATIONAL_PERCENT}% (sisa {formatPercentId(remainingCostPercent)})
                  {distribution.totalFixedCostAmount > 0
                    ? ` · Biaya tetap: ${formatRupiah(distribution.totalFixedCostAmount)}`
                    : ""}
                </p>
              </div>

              {fixedCostMigrationRequired && costAmountType === "fixed" ? (
                <div
                  role="alert"
                  className="rounded-xl border border-warning bg-warning-bg px-4 py-3 text-xs leading-relaxed text-warning-ink"
                >
                  Untuk menyimpan biaya operasional <strong>Nominal Tetap (Rp)</strong>, jalankan{" "}
                  <code className="font-semibold">
                    supabase/migrations/0008_operational_cost_fixed_amount.sql
                  </code>{" "}
                  di SQL Editor Supabase.
                </div>
              ) : null}

              <form
                onSubmit={handleSaveCost}
                className="space-y-4 rounded-[12px] border border-border bg-paper p-4 sm:p-5"
              >
                <h3 className="text-sm font-semibold text-charcoal">
                  {editingCostId ? "Ubah Pos Biaya Operasional" : "Tambah Pos Biaya Operasional"}
                </h3>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="rev-cost-name"
                      className="mb-1.5 block text-xs font-medium text-charcoal"
                    >
                      Nama Pos Operasional *
                    </label>
                    <input
                      id="rev-cost-name"
                      type="text"
                      required
                      value={costName}
                      onChange={(e) => setCostName(e.target.value)}
                      placeholder="Contoh: Bahan & Dekorasi"
                      className="form-field"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="rev-cost-type"
                      className="mb-1.5 block text-xs font-medium text-charcoal"
                    >
                      Tipe Potongan
                    </label>
                    <select
                      id="rev-cost-type"
                      value={costAmountType}
                      onChange={(e) => handleCostTypeChange(e.target.value as CostAmountType)}
                      className="form-field"
                    >
                      <option value="percent">Persentase (%) dari Omzet</option>
                      <option value="fixed">Nominal Tetap (Rp)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <label className="flex min-h-[44px] items-center gap-2.5 rounded-[10px] border border-border bg-ivory/70 px-3.5 py-2 text-xs text-charcoal">
                    <input
                      type="checkbox"
                      checked={costAutoSync}
                      onChange={(e) => handleCostAutoSyncChange(e.target.checked)}
                      className="h-4 w-4 shrink-0 rounded accent-deep-sage"
                    />
                    <span>
                      <strong className="font-medium">Hitung otomatis % ⇄ Rp</strong>{" "}
                      <span className="text-[11px] text-muted">
                        (dari Omzet Lunas {formatRupiah(grossBase)})
                      </span>
                    </span>
                  </label>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="rev-cost-percent"
                        className="mb-1.5 block text-xs font-medium text-charcoal"
                      >
                        {costAmountType === "percent"
                          ? "Persentase (%) *"
                          : "Setara (% Omzet Periode)"}
                      </label>
                      <input
                        id="rev-cost-percent"
                        type="number"
                        inputMode="decimal"
                        required={costAmountType === "percent"}
                        disabled={
                          costAmountType === "fixed" && (!costAutoSync || grossBase <= 0)
                        }
                        min="0"
                        max={costAmountType === "percent" ? MAX_OPERATIONAL_PERCENT : 100}
                        step="0.01"
                        value={costAmountType === "fixed" && !costAutoSync ? "" : costPercent}
                        onChange={(e) => handleCostPercentChange(e.target.value)}
                        placeholder={
                          costAmountType === "fixed" && !costAutoSync
                            ? "Otomatis nonaktif"
                            : costAmountType === "fixed" && grossBase <= 0
                              ? "Omzet Rp0"
                              : "Contoh: 10"
                        }
                        className="form-field tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="rev-cost-amount"
                        className="mb-1.5 block text-xs font-medium text-charcoal"
                      >
                        {costAmountType === "fixed"
                          ? "Nominal Tetap (Rp) *"
                          : "Nominal Periode Ini (Rp)"}
                      </label>
                      <input
                        id="rev-cost-amount"
                        type="text"
                        inputMode="numeric"
                        required={costAmountType === "fixed"}
                        disabled={
                          costAmountType === "percent" && (!costAutoSync || grossBase <= 0)
                        }
                        value={costAmountType === "percent" && !costAutoSync ? "" : costAmount}
                        onChange={(e) => handleCostAmountChange(e.target.value)}
                        placeholder={
                          costAmountType === "percent" && !costAutoSync
                            ? "Otomatis nonaktif"
                            : costAmountType === "percent" && grossBase <= 0
                              ? "Omzet Rp0"
                              : "Contoh: 350.000"
                        }
                        className="form-field tabular-nums"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted">
                    {costAmountType === "fixed"
                      ? `Tersimpan sebagai nominal tetap Rp per periode.${costAutoSync && grossBase > 0 ? " Isi salah satu (% atau Rp), kolom lainnya menyesuaikan otomatis." : " Nilai tetap dipotong meski omzet periode ini Rp0."}`
                      : costAutoSync && grossBase > 0
                        ? `Isi salah satu (% atau Rp), kolom lainnya terisi otomatis dari Omzet Lunas ${formatRupiah(grossBase)}. Tersimpan sebagai %.`
                        : "Tersimpan sebagai persentase (%) dari Omzet Lunas."}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="rev-cost-note"
                    className="mb-1.5 block text-xs font-medium text-charcoal"
                  >
                    Keterangan <span className="font-normal text-muted">(opsional)</span>
                  </label>
                  <input
                    id="rev-cost-note"
                    type="text"
                    value={costNote}
                    onChange={(e) => setCostNote(e.target.value)}
                    placeholder="Contoh: Pita, bunga, perawatan properti"
                    className="form-field"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
                  <label className="flex min-h-[44px] items-center gap-2.5 text-xs font-medium text-charcoal">
                    <input
                      type="checkbox"
                      checked={costActive}
                      onChange={(e) => setCostActive(e.target.checked)}
                      className="h-4 w-4 rounded accent-deep-sage"
                    />
                    <span>Aktif dipotong</span>
                  </label>
                  <div className="flex items-center gap-2.5">
                    {editingCostId ? (
                      <button
                        type="button"
                        onClick={resetCostForm}
                        className="button-secondary text-xs"
                      >
                        Batal Ubah
                      </button>
                    ) : null}
                    <button
                      type="submit"
                      disabled={pending || migrationRequired}
                      className="button-primary text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {pending
                          ? "Menyimpan..."
                          : editingCostId
                            ? "Simpan Perubahan"
                            : "Tambah Pos"}
                      </span>
                    </button>
                  </div>
                </div>
              </form>

              <ul className="max-h-[260px] divide-y divide-border overflow-y-auto rounded-[12px] border border-border bg-paper">
                {costItems.length === 0 ? (
                  <li className="px-4 py-6 text-center text-xs text-muted">
                    Belum ada pos biaya operasional.
                  </li>
                ) : (
                  costItems.map((item) => {
                    const liveItem = costBreakdownMap.get(item.id);
                    const isFixed = item.amountType === "fixed";
                    return (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-semibold text-charcoal">{item.name}</p>
                            <span className="status-badge bg-ivory text-deep-sage">
                              {isFixed ? "Tetap" : formatPercentId(item.percent)}
                            </span>
                            {item.isActive ? (
                              <span className="text-xs font-semibold tabular-nums text-charcoal">
                                {formatRupiah(liveItem?.amount ?? (isFixed ? item.fixedAmount : 0))}
                                {isFixed && grossBase > 0 && liveItem
                                  ? ` (~${formatPercentId(liveItem.effectivePercent)})`
                                  : ""}
                              </span>
                            ) : (
                              <span className="status-badge bg-warning-bg text-warning-ink">
                                Nonaktif
                              </span>
                            )}
                          </div>
                          {item.note ? (
                            <p className="mt-0.5 truncate text-xs text-muted">{item.note}</p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={pending || migrationRequired}
                            onClick={() => startEditCost(item)}
                            aria-label={`Ubah pos ${item.name}`}
                            className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-button-secondary-border bg-button-secondary px-3 text-xs font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover sm:min-h-[34px]"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Ubah</span>
                          </button>
                          <button
                            type="button"
                            disabled={pending || migrationRequired}
                            onClick={() => setDeleteCostTarget(item)}
                            aria-label={`Hapus pos ${item.name}`}
                            className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-danger/70 bg-danger-bg px-3 text-xs font-medium text-danger-ink transition-colors hover:border-danger hover:bg-danger-bg-hover sm:min-h-[34px]"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          )}
        </div>
      </dialog>

      <ConfirmDialog
        open={confirmCapitalOpen}
        title="Sesuaikan porsi sesuai modal awal?"
        description={`Porsi bagi hasil (%) untuk ${capitalEligibleCount} orang bermodal akan dihitung ulang proporsional terhadap Modal Awal (total tepat 100%). Penerima tanpa modal menjadi 0%. Bonus gaji tidak berubah.`}
        confirmLabel="Ya, Bagi Sesuai Modal"
        cancelLabel="Batal"
        pending={pending}
        onConfirm={handleDistributeByCapital}
        onCancel={() => {
          if (!pending) setConfirmCapitalOpen(false);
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
        pending={pending}
        onConfirm={handleDistributeEvenly}
        onCancel={() => {
          if (!pending) setConfirmDistributeOpen(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletePartnerTarget)}
        title="Hapus pengelola / investor?"
        description={`"${deletePartnerTarget?.name || ""}" akan dihapus dari daftar bagi hasil.`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        destructive
        pending={pending}
        onConfirm={handleDeletePartner}
        onCancel={() => {
          if (!pending) setDeletePartnerTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteCostTarget)}
        title="Hapus pos biaya operasional?"
        description={`Pos "${deleteCostTarget?.name || ""}" akan dihapus dari potongan operasional.`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        destructive
        pending={pending}
        onConfirm={handleDeleteCost}
        onCancel={() => {
          if (!pending) setDeleteCostTarget(null);
        }}
      />
    </>
  );
}
