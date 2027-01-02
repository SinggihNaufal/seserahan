"use client";

import { useActionState, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ExternalLink } from "lucide-react";
import {
  cancelInvitationRevisionAdminAction,
  completeInvitationRevisionAction,
  confirmRevisionPaymentAdminAction,
  sendRevisionInvoiceAction,
  type AdminActionState,
} from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { OrderStatusBadge } from "@/components/ui/OrderStatusBadge";
import { useToast } from "@/components/ui/Toast";
import type { AdminInvitationRevisionRow } from "@/lib/data/invitationRevisions";
import {
  EXTRA_REVISION_FEE,
  formatDateId,
  formatRupiah,
  getInvitationRevisionStatusMeta,
  isInvitationRevisionOpen,
  MAX_FREE_REVISIONS,
  normalizeInvitationLiveUrl,
  REVISION_BADGE_TONE_CLASSES,
  type RevisionCustomerGroup,
} from "@/lib/domain/orders";
import type { OrderStatus } from "@/types/database";

const initialState: AdminActionState = { status: "idle" };

export function AdminRevisionsManager({
  groups,
  selectedUserId = "",
}: {
  groups: RevisionCustomerGroup<AdminInvitationRevisionRow>[];
  selectedUserId?: string;
}) {
  const [expandedUsers, setExpandedUsers] = useState<Set<string>>(() => {
    if (selectedUserId && groups.some((g) => g.userId === selectedUserId)) {
      return new Set([selectedUserId]);
    }
    return new Set();
  });

  const totalRevisions = groups.reduce((sum, g) => sum + g.totalRevisions, 0);
  const allExpanded = groups.length > 0 && groups.every((g) => expandedUsers.has(g.userId));

  function toggleUser(userId: string) {
    setExpandedUsers((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  function handleToggleAll() {
    if (allExpanded) {
      setExpandedUsers(new Set());
    } else {
      setExpandedUsers(new Set(groups.map((g) => g.userId)));
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted">
        <span>
          <strong className="text-charcoal">{groups.length} pembeli</strong> · {totalRevisions}{" "}
          revisi
        </span>
        {groups.length > 1 ? (
          <button
            type="button"
            onClick={handleToggleAll}
            className="inline-flex min-h-[44px] items-center font-medium text-deep-sage underline underline-offset-4 hover:opacity-80 sm:min-h-[34px]"
          >
            {allExpanded ? "Tutup Semua" : "Buka Semua"}
          </button>
        ) : null}
      </div>

      <div className="divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-paper">
        {groups.map((group) => {
          const isOpen = expandedUsers.has(group.userId);
          const waClean = group.customerPhone.replace(/\D/g, "");
          const waNumber = waClean.startsWith("0") ? `62${waClean.slice(1)}` : waClean;

          return (
            <section
              key={group.userId}
              aria-label={`Revisi pembeli ${group.customerName}`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleUser(group.userId)}
                className={`flex w-full flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 text-left transition-colors sm:flex-nowrap sm:gap-3 sm:px-5 ${
                  isOpen ? "bg-ivory/75" : "hover:bg-ivory/45"
                }`}
              >
                <div className="min-w-0 flex-1 basis-[200px] sm:basis-auto">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                    <h2 className="font-serif text-xl leading-tight font-medium text-charcoal">
                      {group.customerName}
                    </h2>
                    <span className="text-xs text-muted">
                      {group.orderCount} pesanan · {group.totalRevisions} revisi
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-1.5 sm:shrink-0">
                  {group.needsInvoiceCount > 0 ? (
                    <span className="status-badge !text-[10px] bg-warning-bg text-warning-ink">
                      {group.needsInvoiceCount} perlu invoice
                    </span>
                  ) : null}
                  {group.awaitingPayCount > 0 ? (
                    <span className="status-badge !text-[10px] bg-warning-bg text-warning-ink">
                      {group.awaitingPayCount} tunggu bayar
                    </span>
                  ) : null}
                  {group.readyWorkCount > 0 ? (
                    <span className="status-badge !text-[10px] bg-success-bg text-success-ink">
                      {group.readyWorkCount} siap dikerjakan
                    </span>
                  ) : null}
                  {group.actionableCount === 0 ? (
                    <span className="status-badge !text-[10px] bg-ivory text-muted">
                      Semua selesai
                    </span>
                  ) : null}
                  <ChevronDown
                    aria-hidden="true"
                    className={`ml-1 h-4 w-4 text-muted transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              {isOpen ? (
                <div className="space-y-3 border-t border-border bg-paper px-4 py-3.5 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span>{group.customerPhone || "No. WA tidak tersedia"}</span>
                      {waNumber.length >= 9 ? (
                        <a
                          href={`https://wa.me/${waNumber}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
                        >
                          Chat WA
                        </a>
                      ) : null}
                      {group.customerEmail ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="break-all">{group.customerEmail}</span>
                        </>
                      ) : null}
                    </div>
                    {selectedUserId !== group.userId ? (
                      <Link
                        href={`/admin/revisi?user=${encodeURIComponent(group.userId)}&tab=semua`}
                        className="font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
                      >
                        Lihat semua revisi pembeli
                      </Link>
                    ) : null}
                  </div>

                  <div className="space-y-3">
                    {group.orders.map((ord) => {
                      const openRevs = ord.revisions.filter((r) =>
                        isInvitationRevisionOpen(r.status)
                      );
                      const closedRevs = ord.revisions.filter(
                        (r) => !isInvitationRevisionOpen(r.status)
                      );
                      const primaryRevs = openRevs.length > 0 ? openRevs : closedRevs;
                      const foldClosed = openRevs.length > 0 && closedRevs.length > 0;

                      return (
                        <div
                          key={ord.orderId}
                          className="overflow-hidden rounded-[12px] border border-border bg-ivory/35"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-ivory/65 px-3.5 py-2.5 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/admin/pesanan/${ord.orderId}`}
                                className="font-semibold text-deep-sage hover:underline"
                              >
                                {ord.orderNumber}
                              </Link>
                              <OrderStatusBadge
                                status={ord.orderStatus as OrderStatus}
                                scope="undangan_digital"
                              />
                              <span className="text-muted">
                                Gratis{" "}
                                <strong className="text-charcoal">
                                  {ord.freeRevisionsUsed}/{MAX_FREE_REVISIONS}
                                </strong>
                                {ord.paidRevisionsUsed > 0
                                  ? ` · berbayar ${ord.paidRevisionsUsed}x`
                                  : ""}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                              {ord.liveUrl ? (
                                <a
                                  href={ord.liveUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-charcoal hover:text-deep-sage"
                                >
                                  <span>Link</span>
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              ) : null}
                              <Link
                                href={`/admin/pesanan/${ord.orderId}`}
                                className="font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
                              >
                                Buka Pesanan
                              </Link>
                            </div>
                          </div>

                          <div className="divide-y divide-border/70">
                            {primaryRevs.map((rev) => (
                              <CompactRevisionRow key={rev.id} rev={rev} />
                            ))}
                          </div>

                          {foldClosed ? (
                            <details className="group border-t border-border/70 bg-paper/60">
                              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-3.5 text-xs font-medium text-muted hover:text-charcoal sm:min-h-[36px] [&::-webkit-details-marker]:hidden">
                                <span>Riwayat selesai ({closedRevs.length})</span>
                                <ChevronDown
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180"
                                />
                              </summary>
                              <div className="divide-y divide-border/70 border-t border-border/70">
                                {closedRevs.map((rev) => (
                                  <CompactRevisionRow key={rev.id} rev={rev} />
                                ))}
                              </div>
                            </details>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function CompactRevisionRow({ rev }: { rev: AdminInvitationRevisionRow }) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [panel, setPanel] = useState<"none" | "detail" | "invoice" | "complete">("none");
  const [confirmPaidOpen, setConfirmPaidOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const [invoiceFee, setInvoiceFee] = useState(String(rev.fee_amount || EXTRA_REVISION_FEE));
  const [invoiceAdminNote, setInvoiceAdminNote] = useState(rev.admin_note || "");
  const [invoiceLocalError, setInvoiceLocalError] = useState<string | null>(null);
  const [pendingInvoice, setPendingInvoice] = useState<{ fee: number; note: string } | null>(null);

  const [completeUrl, setCompleteUrl] = useState(rev.live_url);
  const [completeAdminNote, setCompleteAdminNote] = useState(rev.admin_note || "");
  const [completeLocalError, setCompleteLocalError] = useState<string | null>(null);
  const [pendingComplete, setPendingComplete] = useState<{ url: string; note: string } | null>(
    null
  );

  const [actionPending, startAction] = useTransition();
  const [invoiceSubmitting, startInvoiceSubmit] = useTransition();
  const [completeSubmitting, startCompleteSubmit] = useTransition();

  const [invoiceState, invoiceAction, invoicePending] = useActionState(
    async (prev: AdminActionState, formData: FormData) => {
      const res = await sendRevisionInvoiceAction(prev, formData);
      pushToast(res.message || "", res.status === "success" ? "success" : "error");
      if (res.status === "success") {
        setPanel("none");
        router.refresh();
      }
      return res;
    },
    initialState
  );

  const [completeState, completeAction, completePending] = useActionState(
    async (prev: AdminActionState, formData: FormData) => {
      const res = await completeInvitationRevisionAction(prev, formData);
      pushToast(res.message || "", res.status === "success" ? "success" : "error");
      if (res.status === "success") {
        setPanel("none");
        router.refresh();
      }
      return res;
    },
    initialState
  );

  const meta = getInvitationRevisionStatusMeta(rev.status, rev.is_paid_extra);
  const needsInvoice = rev.is_paid_extra && rev.status === "requested";
  const awaitingPayment = rev.is_paid_extra && rev.status === "invoice_sent";
  const readyToComplete =
    (!rev.is_paid_extra && rev.status === "requested") ||
    (rev.is_paid_extra && rev.status === "paid");

  function togglePanel(target: "detail" | "invoice" | "complete") {
    setPanel((prev) => (prev === target ? "none" : target));
  }

  function handleInvoiceSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const feeNum = Math.round(Number(invoiceFee));
    if (!Number.isFinite(feeNum) || feeNum < 1000 || feeNum > 10000000) {
      setInvoiceLocalError("Nominal invoice harus antara Rp1.000 sampai Rp10.000.000.");
      return;
    }
    setInvoiceLocalError(null);
    setPendingInvoice({ fee: feeNum, note: invoiceAdminNote });
  }

  function handleConfirmSendInvoice() {
    if (!pendingInvoice) return;
    const fd = new FormData();
    fd.set("revisionId", rev.id);
    fd.set("feeAmount", String(pendingInvoice.fee));
    fd.set("adminNote", pendingInvoice.note);
    setPendingInvoice(null);
    startInvoiceSubmit(() => {
      invoiceAction(fd);
    });
  }

  function handleCompleteSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const normalized = normalizeInvitationLiveUrl(completeUrl);
    if (!normalized) {
      setCompleteLocalError(
        "Link website undangan wajib berupa URL yang valid (contoh: https://undangan.serah.in/nama-pasangan)."
      );
      return;
    }
    setCompleteLocalError(null);
    setCompleteUrl(normalized);
    setPendingComplete({ url: normalized, note: completeAdminNote });
  }

  function handleConfirmComplete() {
    if (!pendingComplete) return;
    const fd = new FormData();
    fd.set("revisionId", rev.id);
    fd.set("liveUrl", pendingComplete.url);
    fd.set("adminNote", pendingComplete.note);
    setPendingComplete(null);
    startCompleteSubmit(() => {
      completeAction(fd);
    });
  }

  function handleConfirmPaid() {
    startAction(async () => {
      const res = await confirmRevisionPaymentAdminAction(rev.id);
      pushToast(res.message || "", res.status === "success" ? "success" : "error");
      setConfirmPaidOpen(false);
      if (res.status === "success") router.refresh();
    });
  }

  function handleCancel() {
    startAction(async () => {
      const res = await cancelInvitationRevisionAdminAction(rev.id);
      pushToast(res.message || "", res.status === "success" ? "success" : "error");
      setCancelOpen(false);
      if (res.status === "success") router.refresh();
    });
  }

  const invBusy = invoicePending || invoiceSubmitting;
  const doneBusy = completePending || completeSubmitting;
  const activeInvoiceErr =
    invoiceLocalError ?? (invoiceState.status === "error" ? invoiceState.message : null);
  const activeCompleteErr =
    completeLocalError ?? (completeState.status === "error" ? completeState.message : null);

  return (
    <div className="bg-paper px-3.5 py-2.5 text-xs">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-charcoal">#{rev.revision_number}</span>
            <span
              className={`status-badge !text-[10px] ${
                rev.is_paid_extra
                  ? "bg-clay/15 text-charcoal"
                  : "bg-success-bg text-success-ink"
              }`}
            >
              {rev.is_paid_extra
                ? formatRupiah(rev.fee_amount || EXTRA_REVISION_FEE)
                : "Gratis"}
            </span>
            <span
              className={`status-badge !text-[10px] ${REVISION_BADGE_TONE_CLASSES[meta.tone]}`}
            >
              {meta.label}
            </span>
            {rev.invoice_number ? (
              <span className="text-[11px] font-medium text-charcoal">
                {rev.invoice_number}
              </span>
            ) : null}
            <span className="text-[11px] text-muted">
              {formatDateId(rev.created_at, true)}
            </span>
          </div>
          <p className="line-clamp-1 text-muted">{rev.request_note}</p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {needsInvoice ? (
            <button
              type="button"
              onClick={() => togglePanel("invoice")}
              className="button-primary sm:!min-h-[34px] sm:!px-3 sm:!py-1 text-xs"
            >
              {panel === "invoice" ? "Tutup" : "Kirim Invoice"}
            </button>
          ) : null}

          {awaitingPayment ? (
            <button
              type="button"
              disabled={actionPending}
              onClick={() => setConfirmPaidOpen(true)}
              className="button-primary sm:!min-h-[34px] sm:!px-3 sm:!py-1 text-xs"
            >
              Tandai Lunas
            </button>
          ) : null}

          {readyToComplete ? (
            <button
              type="button"
              onClick={() => togglePanel("complete")}
              className="button-primary sm:!min-h-[34px] sm:!px-3 sm:!py-1 text-xs"
            >
              {panel === "complete" ? "Tutup" : "Proses & Selesai"}
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => togglePanel("detail")}
            className="button-secondary sm:!min-h-[34px] sm:!px-3 sm:!py-1 text-xs"
          >
            {panel === "detail" ? "Tutup" : "Detail"}
          </button>
        </div>
      </div>

      {panel === "detail" ? (
        <div className="mt-2.5 space-y-2 border-l-2 border-deep-sage bg-ivory/60 p-3">
          <div>
            <p className="text-[11px] font-medium text-muted">Catatan revisi lengkap</p>
            <p className="mt-0.5 whitespace-pre-line break-words leading-relaxed text-charcoal">
              {rev.request_note}
            </p>
          </div>
          {rev.admin_note ? (
            <div className="border-t border-border/70 pt-2">
              <p className="text-[11px] font-medium text-muted">Catatan admin</p>
              <p className="mt-0.5 whitespace-pre-line break-words text-charcoal">{rev.admin_note}</p>
            </div>
          ) : null}
          {rev.completed_at ? (
            <p className="text-[11px] text-muted">
              Selesai pada {formatDateId(rev.completed_at, true)}
            </p>
          ) : null}
          {needsInvoice || awaitingPayment ? (
            <div className="flex justify-end border-t border-border/70 pt-2">
              <button
                type="button"
                disabled={actionPending}
                onClick={() => setCancelOpen(true)}
                className="button-danger sm:!min-h-[34px] sm:!px-3 sm:!py-1 text-xs"
              >
                Batalkan Pengajuan
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {panel === "invoice" && needsInvoice ? (
        <form
          onSubmit={handleInvoiceSubmit}
          noValidate
          className="mt-2.5 space-y-2.5 border-l-2 border-warning bg-warning-bg/50 p-3"
        >
          <p className="whitespace-pre-line break-words leading-relaxed text-charcoal">
            {rev.request_note}
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[160px_1fr]">
            <div>
              <label
                htmlFor={`fee-${rev.id}`}
                className="mb-1 block text-[11px] font-medium text-charcoal"
              >
                Nominal Invoice (Rp)
              </label>
              <input
                id={`fee-${rev.id}`}
                name="feeAmount"
                type="number"
                inputMode="numeric"
                min={1000}
                max={10000000}
                step={1000}
                value={invoiceFee}
                onChange={(e) => {
                  setInvoiceFee(e.target.value);
                  if (invoiceLocalError) setInvoiceLocalError(null);
                }}
                className="form-field"
                required
              />
            </div>
            <div>
              <label
                htmlFor={`inv-note-${rev.id}`}
                className="mb-1 block text-[11px] font-medium text-charcoal"
              >
                Catatan invoice (opsional)
              </label>
              <input
                id={`inv-note-${rev.id}`}
                name="adminNote"
                type="text"
                value={invoiceAdminNote}
                onChange={(e) => setInvoiceAdminNote(e.target.value)}
                placeholder="Dikerjakan setelah QRIS lunas."
                className="form-field"
              />
            </div>
          </div>
          {activeInvoiceErr ? (
            <p role="alert" className="text-[11px] text-danger-ink">
              {activeInvoiceErr}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={invBusy}
              className="button-primary sm:!min-h-[36px] sm:!py-1 text-xs"
            >
              {invBusy
                ? "Mengirim..."
                : `Kirim Invoice QRIS (${formatRupiah(Number(invoiceFee) || EXTRA_REVISION_FEE)})`}
            </button>
            <button
              type="button"
              disabled={actionPending}
              onClick={() => setCancelOpen(true)}
              className="button-danger sm:!min-h-[36px] sm:!py-1 text-xs"
            >
              Batalkan
            </button>
          </div>
        </form>
      ) : null}

      {panel === "complete" && readyToComplete ? (
        <form
          onSubmit={handleCompleteSubmit}
          noValidate
          className="mt-2.5 space-y-2.5 border-l-2 border-deep-sage bg-ivory/60 p-3"
        >
          <p className="whitespace-pre-line break-words leading-relaxed text-charcoal">
            {rev.request_note}
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`url-${rev.id}`}
                className="mb-1 block text-[11px] font-medium text-charcoal"
              >
                Link website undangan terbaru *
              </label>
              <input
                id={`url-${rev.id}`}
                name="liveUrl"
                type="url"
                inputMode="url"
                value={completeUrl}
                onChange={(e) => {
                  setCompleteUrl(e.target.value);
                  if (completeLocalError) setCompleteLocalError(null);
                }}
                placeholder="https://undangan.serah.in/..."
                className="form-field"
                required
              />
            </div>
            <div>
              <label
                htmlFor={`done-note-${rev.id}`}
                className="mb-1 block text-[11px] font-medium text-charcoal"
              >
                Catatan selesai (opsional)
              </label>
              <input
                id={`done-note-${rev.id}`}
                name="adminNote"
                type="text"
                value={completeAdminNote}
                onChange={(e) => setCompleteAdminNote(e.target.value)}
                placeholder="Perubahan sudah diterapkan."
                className="form-field"
              />
            </div>
          </div>
          {activeCompleteErr ? (
            <p role="alert" className="text-[11px] text-danger-ink">
              {activeCompleteErr}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-muted">
              Hitungan revisi bertambah otomatis saat disimpan.
            </p>
            <button
              type="submit"
              disabled={doneBusy}
              className="button-primary sm:!min-h-[36px] sm:!py-1 text-xs"
            >
              {doneBusy ? "Menyimpan..." : "Tandai Selesai & Kirim Link"}
            </button>
          </div>
        </form>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingInvoice)}
        title="Kirim invoice QRIS revisi?"
        description={`Kirim invoice QRIS sebesar ${formatRupiah(pendingInvoice?.fee ?? 0)} untuk revisi tambahan ke-${rev.revision_number} pada pesanan ${rev.order_number}?`}
        confirmLabel="Ya, kirim invoice"
        cancelLabel="Periksa lagi"
        pending={invBusy}
        onConfirm={handleConfirmSendInvoice}
        onCancel={() => {
          if (!invBusy) setPendingInvoice(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingComplete)}
        title="Tandai revisi selesai & kirim link?"
        description={`Tautan ${pendingComplete?.url ?? ""} akan dikirim ke pembeli untuk revisi ke-${rev.revision_number} (${rev.order_number}). Hitungan revisi bertambah otomatis dan status kembali ke Link Jadi · Konfirmasi Pembeli.`}
        confirmLabel="Ya, selesaikan & kirim"
        cancelLabel="Periksa lagi"
        pending={doneBusy}
        onConfirm={handleConfirmComplete}
        onCancel={() => {
          if (!doneBusy) setPendingComplete(null);
        }}
      />

      <ConfirmDialog
        open={confirmPaidOpen}
        title="Konfirmasi pembayaran invoice revisi?"
        description={`Tandai invoice ${rev.invoice_number || ""} sebesar ${formatRupiah(rev.fee_amount)} sebagai lunas agar revisi bisa langsung dikerjakan?`}
        confirmLabel="Ya, tandai lunas"
        pending={actionPending}
        onConfirm={handleConfirmPaid}
        onCancel={() => setConfirmPaidOpen(false)}
      />

      <ConfirmDialog
        open={cancelOpen}
        title="Batalkan pengajuan revisi?"
        description={`Batalkan pengajuan revisi ke-${rev.revision_number} pada pesanan ${rev.order_number}? Status Undangan Digital akan menyesuaikan kembali dengan ketersediaan link.`}
        confirmLabel="Ya, batalkan"
        destructive
        pending={actionPending}
        onConfirm={handleCancel}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
}
