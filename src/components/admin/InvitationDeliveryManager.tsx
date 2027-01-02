"use client";

import { useActionState, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown, ExternalLink } from "lucide-react";
import {
  confirmRevisionPaymentAdminAction,
  sendRevisionInvoiceAction,
  updateOrderInvitationAction,
  type AdminActionState,
} from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import {
  EXTRA_REVISION_FEE,
  formatDateId,
  formatRupiah,
  getInvitationRevisionStatusMeta,
  getOrderAutoCompleteInfo,
  isInvitationRevisionOpen,
  MAX_FREE_REVISIONS,
  normalizeInvitationLiveUrl,
  ORDER_COMPLETED_BY_LABELS,
  REVISION_BADGE_TONE_CLASSES,
  type OrderInvitationDelivery,
} from "@/lib/domain/orders";
import type { InvitationRevision, OrderStatus } from "@/types/database";

const initialState: AdminActionState = { status: "idle" };

export function InvitationDeliveryManager({
  orderId,
  customerUserId = "",
  delivery,
  revisions = [],
  serviceStatus,
  readyAt = "",
  completedBy = "",
}: {
  orderId: string;
  customerUserId?: string;
  delivery: OrderInvitationDelivery;
  revisions?: InvitationRevision[];
  serviceStatus?: OrderStatus;
  readyAt?: string;
  completedBy?: "customer" | "admin" | "auto_3_days" | "";
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [liveUrl, setLiveUrl] = useState(delivery.liveUrl);
  const [adminNote, setAdminNote] = useState(delivery.adminNote);
  const [localError, setLocalError] = useState<string | null>(null);
  const [invoiceFee, setInvoiceFee] = useState(
    String(
      revisions.find((r) => isInvitationRevisionOpen(r.status) && r.is_paid_extra && r.status === "requested")
        ?.fee_amount || EXTRA_REVISION_FEE
    )
  );
  const [invoiceAdminNote, setInvoiceAdminNote] = useState("");
  const [invoiceLocalError, setInvoiceLocalError] = useState<string | null>(null);
  const [pendingDialog, setPendingDialog] = useState<
    | { kind: "delivery"; url: string; note: string; resolve: boolean }
    | { kind: "invoice"; revisionId: string; feeAmount: number; note: string; revisionNumber: number }
    | { kind: "confirm_paid"; revisionId: string; invoiceNumber: string; feeAmount: number }
    | null
  >(null);
  const [payPending, startPay] = useTransition();
  const [isSubmitting, startSubmit] = useTransition();
  const [isInvoiceSubmitting, startInvoiceSubmit] = useTransition();

  const activeRevision = revisions.find((r) => isInvitationRevisionOpen(r.status)) ?? null;
  const needsInvoice = Boolean(
    activeRevision && activeRevision.is_paid_extra && activeRevision.status === "requested"
  );
  const awaitingPayment = Boolean(
    activeRevision && activeRevision.is_paid_extra && activeRevision.status === "invoice_sent"
  );
  const hasWorkableRevision = Boolean(
    (activeRevision &&
      ((!activeRevision.is_paid_extra && activeRevision.status === "requested") ||
        (activeRevision.is_paid_extra && activeRevision.status === "paid"))) ||
      (!activeRevision && delivery.userRevisionRequest)
  );
  const hasSentLink = Boolean(delivery.liveUrl.trim());
  const [resolveRevision, setResolveRevision] = useState(hasWorkableRevision);
  const [isEditing, setIsEditing] = useState(!hasSentLink || hasWorkableRevision);

  const [state, formAction, actionPending] = useActionState(
    async (prev: AdminActionState, formData: FormData) => {
      const normalized = normalizeInvitationLiveUrl(String(formData.get("liveUrl") || ""));
      const res = await updateOrderInvitationAction(prev, formData);
      if (res.status === "success") {
        if (normalized) setLiveUrl(normalized);
        setResolveRevision(false);
        setIsEditing(false);
        setLocalError(null);
        pushToast(res.message || "Link website undangan terkirim.", "success");
        router.refresh();
      } else if (res.message) {
        pushToast(res.message, "error");
      }
      return res;
    },
    initialState
  );

  const [invoiceState, invoiceAction, invoicePending] = useActionState(
    async (prev: AdminActionState, formData: FormData) => {
      const res = await sendRevisionInvoiceAction(prev, formData);
      pushToast(res.message || "", res.status === "success" ? "success" : "error");
      if (res.status === "success") router.refresh();
      return res;
    },
    initialState
  );

  function handleDeliverySubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const normalized = normalizeInvitationLiveUrl(liveUrl);
    if (!normalized) {
      setLocalError(
        "Link website undangan jadi wajib diisi dengan URL yang valid (contoh: https://undangan.serah.in/nama-pasangan)."
      );
      return;
    }

    setLocalError(null);
    setLiveUrl(normalized);
    setPendingDialog({
      kind: "delivery",
      url: normalized,
      note: adminNote,
      resolve: hasWorkableRevision && resolveRevision,
    });
  }

  function handleInvoiceSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!activeRevision) return;
    const feeNum = Math.round(Number(invoiceFee));
    if (!Number.isFinite(feeNum) || feeNum < 1000 || feeNum > 10000000) {
      setInvoiceLocalError("Nominal invoice harus antara Rp1.000 sampai Rp10.000.000.");
      return;
    }
    setInvoiceLocalError(null);
    setPendingDialog({
      kind: "invoice",
      revisionId: activeRevision.id,
      feeAmount: feeNum,
      note: invoiceAdminNote,
      revisionNumber: activeRevision.revision_number,
    });
  }

  function executePendingDialog() {
    if (!pendingDialog) return;
    const dialog = pendingDialog;

    if (dialog.kind === "delivery") {
      const fd = new FormData();
      fd.set("orderId", orderId);
      fd.set("liveUrl", dialog.url);
      fd.set("adminNote", dialog.note);
      if (dialog.resolve) fd.set("resolveRevision", "on");
      setPendingDialog(null);
      startSubmit(() => {
        formAction(fd);
      });
      return;
    }

    if (dialog.kind === "invoice") {
      const fd = new FormData();
      fd.set("revisionId", dialog.revisionId);
      fd.set("feeAmount", String(dialog.feeAmount));
      fd.set("adminNote", dialog.note);
      setPendingDialog(null);
      startInvoiceSubmit(() => {
        invoiceAction(fd);
      });
      return;
    }

    if (dialog.kind === "confirm_paid") {
      startPay(async () => {
        const res = await confirmRevisionPaymentAdminAction(dialog.revisionId);
        pushToast(res.message || "", res.status === "success" ? "success" : "error");
        setPendingDialog(null);
        if (res.status === "success") router.refresh();
      });
    }
  }

  const pending = actionPending || isSubmitting;
  const invBusy = invoicePending || isInvoiceSubmitting;
  const isCompleted = serviceStatus === "completed";
  const isCancelled = serviceStatus === "cancelled";
  const isAwaitingPayment =
    serviceStatus === "pending_payment" || serviceStatus === "payment_submitted";
  const freeRemaining = Math.max(0, MAX_FREE_REVISIONS - delivery.revisionsUsed);
  const autoInfo = getOrderAutoCompleteInfo(serviceStatus ?? "in_progress", readyAt);
  const activeError = localError ?? (state.status === "error" ? state.message : null);
  const activeInvoiceError =
    invoiceLocalError ?? (invoiceState.status === "error" ? invoiceState.message : null);

  if (isAwaitingPayment) {
    return (
      <p
        role="status"
        className="rounded-xl border border-border bg-ivory px-4 py-3.5 text-sm leading-relaxed text-muted"
      >
        Konfirmasi pembayaran pada tab <strong className="text-charcoal">Status</strong> terlebih
        dahulu sebelum mengirim link website undangan jadi ke pembeli.
      </p>
    );
  }

  if (isCompleted || isCancelled) {
    const sourceText =
      completedBy && ORDER_COMPLETED_BY_LABELS[completedBy]
        ? ` (${ORDER_COMPLETED_BY_LABELS[completedBy].toLowerCase()})`
        : "";

    return (
      <div className="space-y-3.5 text-sm">
        <p
          role="status"
          className={`rounded-xl px-4 py-3 text-xs leading-relaxed font-medium ${
            isCancelled
              ? "bg-danger-bg text-danger-ink"
              : "bg-success-bg text-success-ink"
          }`}
        >
          {isCancelled
            ? "Pesanan undangan digital telah dibatalkan. Link dan revisi tidak dapat diubah lagi."
            : `Pesanan undangan digital sudah selesai${sourceText}. Link dan riwayat revisi sudah dikunci.`}
        </p>

        <dl className="space-y-3 rounded-xl bg-ivory px-4 py-3.5">
          <div>
            <dt className="text-xs text-muted">Link website undangan</dt>
            <dd className="mt-0.5 break-all font-medium text-charcoal">
              {delivery.liveUrl ? (
                <a
                  href={delivery.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-deep-sage underline underline-offset-4 hover:opacity-80"
                >
                  <span>{delivery.liveUrl}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              ) : (
                "Tidak ada tautan."
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Penggunaan revisi otomatis</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-charcoal">
              Gratis: {delivery.revisionsUsed}/{MAX_FREE_REVISIONS}
              {delivery.paidRevisionsUsed > 0
                ? ` · Tambahan berbayar: ${delivery.paidRevisionsUsed}x`
                : ""}
            </dd>
          </div>
          {delivery.adminNote ? (
            <div>
              <dt className="text-xs text-muted">Catatan untuk pembeli</dt>
              <dd className="mt-0.5 whitespace-pre-line text-charcoal">
                {delivery.adminNote}
              </dd>
            </div>
          ) : null}
        </dl>

        {revisions.length > 0 ? <CompactRevisionHistory revisions={revisions} /> : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ivory px-4 py-3 text-xs">
        <div className="space-y-0.5">
          <p className="font-semibold text-charcoal">
            Revisi gratis: {delivery.revisionsUsed}/{MAX_FREE_REVISIONS} (sisa {freeRemaining})
          </p>
          <p className="text-muted">
            Dihitung otomatis oleh sistem
            {delivery.paidRevisionsUsed > 0
              ? ` · Tambahan berbayar: ${delivery.paidRevisionsUsed}x`
              : ""}
          </p>
        </div>
        <Link
          href={
            customerUserId
              ? `/admin/revisi?user=${encodeURIComponent(customerUserId)}&tab=semua`
              : "/admin/revisi"
          }
          className="font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
        >
          Buka Menu Revisi
        </Link>
      </div>

      {needsInvoice && activeRevision ? (
        <form
          onSubmit={handleInvoiceSubmit}
          noValidate
          className="space-y-3 rounded-xl border border-warning bg-warning-bg/70 p-3.5 text-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-warning-ink">
              Revisi Tambahan ke-{activeRevision.revision_number} · Perlu Invoice QRIS
            </p>
            <span className="text-xs text-warning-ink/90">
              {formatDateId(activeRevision.created_at, true)}
            </span>
          </div>
          <p className="whitespace-pre-line break-words text-xs leading-relaxed text-charcoal">
            {activeRevision.request_note}
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[140px_1fr]">
            <div>
              <label
                htmlFor="inline-rev-fee"
                className="mb-1 block text-xs font-medium text-charcoal"
              >
                Nominal (Rp)
              </label>
              <input
                id="inline-rev-fee"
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
                htmlFor="inline-rev-note"
                className="mb-1 block text-xs font-medium text-charcoal"
              >
                Catatan invoice
              </label>
              <input
                id="inline-rev-note"
                name="adminNote"
                type="text"
                value={invoiceAdminNote}
                onChange={(e) => setInvoiceAdminNote(e.target.value)}
                placeholder="Dikerjakan setelah QRIS lunas."
                className="form-field"
              />
            </div>
          </div>
          {activeInvoiceError ? (
            <p role="alert" className="text-xs text-danger-ink">
              {activeInvoiceError}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={invBusy}
            className="button-primary w-full sm:!min-h-[40px] text-xs"
          >
            {invBusy
              ? "Mengirim invoice..."
              : `Kirim Invoice QRIS (${formatRupiah(Number(invoiceFee) || EXTRA_REVISION_FEE)})`}
          </button>
        </form>
      ) : null}

      {awaitingPayment && activeRevision ? (
        <div className="space-y-2.5 rounded-xl border border-warning bg-warning-bg/70 p-3.5 text-xs">
          <p className="font-semibold text-warning-ink">
            Invoice {activeRevision.invoice_number} ({formatRupiah(activeRevision.fee_amount)})
            menunggu pembayaran QRIS
          </p>
          <p className="whitespace-pre-line break-words text-charcoal">{activeRevision.request_note}</p>
          <p className="text-muted">
            Jangan selesaikan revisi sebelum pembayaran invoice dikonfirmasi lunas.
          </p>
          <button
            type="button"
            disabled={payPending}
            onClick={() =>
              setPendingDialog({
                kind: "confirm_paid",
                revisionId: activeRevision.id,
                invoiceNumber: activeRevision.invoice_number || "",
                feeAmount: activeRevision.fee_amount,
              })
            }
            className="button-primary w-full sm:!min-h-[38px] text-xs"
          >
            {payPending ? "Memproses..." : "Tandai Invoice Lunas"}
          </button>
        </div>
      ) : null}

      {needsInvoice || awaitingPayment ? (
        hasSentLink ? (
          <div className="rounded-xl border border-border bg-ivory px-4 py-3 text-xs">
            <p className="text-muted">Link aktif saat ini</p>
            <a
              href={delivery.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1.5 break-all font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
            >
              <span>{delivery.liveUrl}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          </div>
        ) : null
      ) : hasSentLink && !hasWorkableRevision && !isEditing ? (
        <div className="space-y-3 rounded-xl border border-success/50 bg-success-bg/70 p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 font-semibold text-success-ink">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Link Sudah Terkirim ke Pembeli</span>
            </p>
            <span className="status-badge bg-paper text-success-ink">
              Menunggu Konfirmasi Pembeli
            </span>
          </div>

          <dl className="space-y-2.5 rounded-lg bg-paper/90 px-3.5 py-3 text-xs">
            <div>
              <dt className="text-muted">Link website undangan</dt>
              <dd className="mt-0.5 break-all font-medium text-charcoal">
                <a
                  href={delivery.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-deep-sage underline underline-offset-4 hover:opacity-80"
                >
                  <span>{delivery.liveUrl}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              </dd>
            </div>
            {delivery.adminNote ? (
              <div>
                <dt className="text-muted">Catatan untuk pembeli</dt>
                <dd className="mt-0.5 whitespace-pre-line break-words text-charcoal">
                  {delivery.adminNote}
                </dd>
              </div>
            ) : null}
          </dl>

          <p className="text-xs leading-relaxed text-charcoal/85">
            {autoInfo ? (
              <>
                Status otomatis berada di tahap <strong>Link Jadi · Konfirmasi Pembeli</strong>.
                Jika tidak ada konfirmasi atau revisi, pesanan selesai otomatis pada{" "}
                <strong>{formatDateId(autoInfo.deadlineIso, true)}</strong> (
                {autoInfo.remainingLabel}).
              </>
            ) : (
              "Pembeli sudah dapat membuka link, mengajukan revisi, atau mengonfirmasi pesanan selesai."
            )}
          </p>

          <button
            type="button"
            onClick={() => {
              setLiveUrl(delivery.liveUrl);
              setAdminNote(delivery.adminNote);
              setLocalError(null);
              setIsEditing(true);
            }}
            className="button-secondary w-full sm:!min-h-[38px] text-xs"
          >
            Ubah Link / Catatan
          </button>
        </div>
      ) : (
        <form onSubmit={handleDeliverySubmit} noValidate className="space-y-3.5">
          {activeError ? (
            <div
              role="alert"
              className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-xs text-danger-ink"
            >
              {activeError}
            </div>
          ) : null}

          {hasWorkableRevision ? (
            <div className="space-y-2 rounded-xl border border-warning bg-warning-bg p-3.5 text-sm text-warning-ink">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {activeRevision?.is_paid_extra
                    ? `Revisi Tambahan ke-${activeRevision.revision_number} (Lunas · Siap Dikerjakan)`
                    : "Permintaan Revisi Masuk"}
                </p>
                {activeRevision?.created_at || delivery.userRevisionRequestedAt ? (
                  <span className="text-xs opacity-85">
                    {formatDateId(
                      activeRevision?.created_at || delivery.userRevisionRequestedAt,
                      true
                    )}
                  </span>
                ) : null}
              </div>
              <p className="whitespace-pre-line break-words leading-relaxed">
                {activeRevision?.request_note || delivery.userRevisionRequest}
              </p>
              <label className="flex min-h-[44px] items-center gap-2 pt-1 text-xs font-medium text-charcoal sm:min-h-[36px]">
                <input
                  type="checkbox"
                  name="resolveRevision"
                  checked={resolveRevision}
                  onChange={(e) => setResolveRevision(e.target.checked)}
                  className="h-4 w-4 rounded accent-deep-sage"
                />
                <span>
                  Tandai revisi selesai &amp; perbarui hitungan revisi otomatis saat menyimpan
                </span>
              </label>
            </div>
          ) : null}

          <div>
            <label htmlFor="inv-live-url" className="mb-1.5 block text-xs font-medium text-charcoal">
              Link website undangan jadi *
            </label>
            <input
              id="inv-live-url"
              name="liveUrl"
              type="url"
              inputMode="url"
              required
              value={liveUrl}
              onChange={(e) => {
                setLiveUrl(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="https://undangan.serah.in/nadia-rafi"
              aria-invalid={Boolean(activeError)}
              className={`form-field ${activeError ? "border-danger" : ""}`}
            />
            <p className="mt-1 text-xs text-muted">
              Wajib diisi. Saat dikirim, status Undangan Digital otomatis berubah ke{" "}
              <strong>Link Jadi · Konfirmasi Pembeli</strong> dan selesai otomatis dalam 3 hari.
            </p>
          </div>

          <div>
            <label
              htmlFor="inv-admin-note"
              className="mb-1.5 block text-xs font-medium text-charcoal"
            >
              Catatan untuk pembeli <span className="font-normal text-muted">(opsional)</span>
            </label>
            <textarea
              id="inv-admin-note"
              name="adminNote"
              rows={2}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="Contoh: Link aktif sampai 12 Januari 2028. Silakan cek ejaan nama."
              className="form-field"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="button-primary flex-1">
              {pending
                ? "Mengirim..."
                : hasWorkableRevision && resolveRevision
                  ? "Selesaikan Revisi & Kirim Link"
                  : hasSentLink
                    ? "Simpan Perubahan Link"
                    : "Kirim Link ke Pembeli"}
            </button>
            {hasSentLink && !hasWorkableRevision ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setLiveUrl(delivery.liveUrl);
                  setAdminNote(delivery.adminNote);
                  setLocalError(null);
                  setIsEditing(false);
                }}
                className="button-secondary"
              >
                Batal
              </button>
            ) : null}
          </div>
        </form>
      )}

      {revisions.length > 0 ? <CompactRevisionHistory revisions={revisions} /> : null}

      <ConfirmDialog
        open={Boolean(pendingDialog)}
        title={
          pendingDialog?.kind === "invoice"
            ? "Kirim invoice QRIS revisi?"
            : pendingDialog?.kind === "confirm_paid"
              ? "Konfirmasi invoice revisi lunas?"
              : pendingDialog?.resolve
                ? "Selesaikan revisi & kirim link?"
                : hasSentLink
                  ? "Simpan perubahan link undangan?"
                  : "Kirim link website undangan ke pembeli?"
        }
        description={
          pendingDialog?.kind === "invoice"
            ? `Kirim invoice QRIS sebesar ${formatRupiah(pendingDialog.feeAmount)} untuk revisi tambahan ke-${pendingDialog.revisionNumber}? Periksa kembali nominal sebelum dikirim.`
            : pendingDialog?.kind === "confirm_paid"
              ? `Tandai invoice ${pendingDialog.invoiceNumber} sebesar ${formatRupiah(pendingDialog.feeAmount)} sebagai lunas agar revisi siap dikerjakan?`
              : pendingDialog?.kind === "delivery"
                ? `Pastikan tautan berikut sudah benar dan bisa dibuka: ${pendingDialog.url}. Status Undangan Digital akan otomatis menjadi Link Jadi · Konfirmasi Pembeli${pendingDialog.resolve ? " dan hitungan revisi otomatis diperbarui." : "."}`
                : ""
        }
        confirmLabel={
          pendingDialog?.kind === "invoice"
            ? "Ya, kirim invoice"
            : pendingDialog?.kind === "confirm_paid"
              ? "Ya, tandai lunas"
              : pendingDialog?.resolve
                ? "Ya, selesaikan & kirim"
                : "Ya, kirim link"
        }
        cancelLabel="Periksa lagi"
        pending={pending || invBusy || payPending}
        onConfirm={executePendingDialog}
        onCancel={() => {
          if (!pending && !invBusy && !payPending) setPendingDialog(null);
        }}
      />
    </div>
  );
}

function CompactRevisionHistory({ revisions }: { revisions: InvitationRevision[] }) {
  return (
    <details className="group border-t border-border pt-2.5">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-muted hover:text-charcoal sm:min-h-[36px] [&::-webkit-details-marker]:hidden">
        <span>Riwayat revisi ({revisions.length})</span>
        <ChevronDown
          className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <ul className="mt-2 space-y-2">
        {revisions.map((rev) => {
          const meta = getInvitationRevisionStatusMeta(rev.status, rev.is_paid_extra);
          return (
            <li
              key={rev.id}
              className="rounded-lg border border-border bg-ivory/60 px-3 py-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-semibold text-charcoal">
                  #{rev.revision_number} ·{" "}
                  {rev.is_paid_extra
                    ? `Berbayar (${formatRupiah(rev.fee_amount)})`
                    : "Gratis"}
                </span>
                <span
                  className={`status-badge !text-[10px] ${REVISION_BADGE_TONE_CLASSES[meta.tone]}`}
                >
                  {meta.label}
                </span>
              </div>
              <p className="mt-1 whitespace-pre-line break-words text-muted">{rev.request_note}</p>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
