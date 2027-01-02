"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import {
  cancelUserRevisionRequestAction,
  submitInvitationRevisionRequestAction,
  type ProfileActionState,
} from "@/app/(protected)/akun/actions";
import { OrderCompleteButton } from "@/components/account/OrderCompleteButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  EXTRA_REVISION_FEE,
  formatDateId,
  formatRupiah,
  getInvitationRevisionStatusMeta,
  isInvitationRevisionOpen,
  MAX_FREE_REVISIONS,
  REVISION_BADGE_TONE_CLASSES,
} from "@/lib/domain/orders";
import type { InvitationRevision } from "@/types/database";

const initialState: ProfileActionState = { status: "idle" };

export function InvitationRevisionBox({
  orderNumber,
  revisionQuota = MAX_FREE_REVISIONS,
  revisionsUsed,
  pendingRequest,
  pendingRequestedAt,
  revisions = [],
  isCompleted = false,
  isCancelled = false,
  canConfirm = false,
  autoCompleteText = null,
}: {
  orderNumber: string;
  revisionQuota?: number;
  revisionsUsed: number;
  pendingRequest: string;
  pendingRequestedAt: string;
  revisions?: InvitationRevision[];
  isCompleted?: boolean;
  isCancelled?: boolean;
  canConfirm?: boolean;
  autoCompleteText?: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [cancelPending, startCancel] = useTransition();
  const [cancelTarget, setCancelTarget] = useState<{
    id: string;
    invoiceNumber: string | null;
  } | null>(null);
  const [cancelFeedback, setCancelFeedback] = useState<ProfileActionState | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const [state, formAction, pending] = useActionState(
    async (prev: ProfileActionState, formData: FormData) => {
      setCancelFeedback(null);
      const res = await submitInvitationRevisionRequestAction(prev, formData);
      if (res.status === "success") {
        formRef.current?.reset();
        setOpen(false);
        router.refresh();
      }
      return res;
    },
    initialState
  );

  function handleConfirmCancel() {
    if (!cancelTarget) return;
    const id = cancelTarget.id;
    startCancel(async () => {
      const res = await cancelUserRevisionRequestAction(id, orderNumber);
      setCancelFeedback(res);
      setCancelTarget(null);
      if (res.status === "success") {
        router.refresh();
      }
    });
  }

  const freeLimit = revisionQuota || MAX_FREE_REVISIONS;
  const remaining = Math.max(0, freeLimit - revisionsUsed);
  const isPaidExtraMode = remaining === 0;
  const activeRevision = revisions.find((r) => isInvitationRevisionOpen(r.status)) ?? null;
  const feedback = cancelFeedback?.message ? cancelFeedback : state.message ? state : null;

  if (isCancelled) {
    return (
      <div className="border-t border-border pt-4">
        <p className="rounded-xl bg-danger-bg px-4 py-3 text-xs font-medium text-danger-ink">
          Pesanan undangan digital telah dibatalkan.
        </p>
      </div>
    );
  }

  if (isCompleted) {
    return (
      <div className="space-y-3 border-t border-border pt-4">
        <p className="rounded-xl bg-success-bg px-4 py-3 text-xs font-medium text-success-ink">
          Pesanan undangan digital sudah selesai. Pengajuan revisi sudah ditutup.
        </p>
        {revisions.length > 0 ? <RevisionHistoryList revisions={revisions} /> : null}
      </div>
    );
  }

  return (
    <div className="space-y-3 border-t border-border pt-4">
      {feedback?.message ? (
        <div
          role={feedback.status === "success" ? "status" : "alert"}
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.status === "success"
              ? "border-success bg-success-bg text-success-ink"
              : "border-danger bg-danger-bg text-danger-ink"
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {activeRevision && activeRevision.is_paid_extra ? (
        <div className="space-y-3 rounded-xl border border-border bg-ivory p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-charcoal">
              Revisi Tambahan ke-{activeRevision.revision_number} ({formatRupiah(activeRevision.fee_amount)})
            </p>
            <span
              className={`status-badge ${
                REVISION_BADGE_TONE_CLASSES[
                  getInvitationRevisionStatusMeta(activeRevision.status, true).tone
                ]
              }`}
            >
              {getInvitationRevisionStatusMeta(activeRevision.status, true).label}
            </span>
          </div>

          <p className="whitespace-pre-line break-words text-muted">{activeRevision.request_note}</p>

          {activeRevision.status === "requested" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <p className="text-xs leading-relaxed text-muted">
                Admin sedang menyiapkan invoice QRIS {formatRupiah(activeRevision.fee_amount)}.
                Pengerjaan revisi dimulai setelah pembayaran terkonfirmasi.
              </p>
              <button
                type="button"
                disabled={cancelPending}
                onClick={() =>
                  setCancelTarget({
                    id: activeRevision.id,
                    invoiceNumber: activeRevision.invoice_number,
                  })
                }
                className="button-secondary sm:!min-h-[36px] sm:!py-1.5 text-xs"
              >
                {cancelPending ? "Membatalkan..." : "Batalkan Pengajuan"}
              </button>
            </div>
          ) : null}

          {activeRevision.status === "invoice_sent" && activeRevision.invoice_number ? (
            <div className="space-y-2.5 border-t border-border pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-muted">
                  Invoice:{" "}
                  <strong className="text-charcoal">{activeRevision.invoice_number}</strong>
                </span>
                <span className="font-semibold tabular-nums text-charcoal">
                  {formatRupiah(activeRevision.fee_amount)}
                </span>
              </div>
              {activeRevision.admin_note ? (
                <p className="rounded-lg bg-paper px-3 py-2 text-xs whitespace-pre-line break-words text-charcoal">
                  Catatan admin: {activeRevision.admin_note}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={`/pembayaran/revisi/${encodeURIComponent(activeRevision.invoice_number)}`}
                  className="button-primary sm:!min-h-[38px] sm:!py-1.5 text-xs"
                >
                  Bayar Invoice QRIS ({formatRupiah(activeRevision.fee_amount)})
                </Link>
                <button
                  type="button"
                  disabled={cancelPending}
                  onClick={() =>
                    setCancelTarget({
                      id: activeRevision.id,
                      invoiceNumber: activeRevision.invoice_number,
                    })
                  }
                  className="button-secondary sm:!min-h-[38px] sm:!py-1.5 text-xs"
                >
                  {cancelPending ? "Membatalkan..." : "Batalkan"}
                </button>
              </div>
            </div>
          ) : null}

          {activeRevision.status === "paid" ? (
            <p className="rounded-lg bg-success-bg px-3 py-2 text-xs font-medium text-success-ink">
              Invoice sudah lunas. Admin sedang mengerjakan revisi tambahan Anda.
            </p>
          ) : null}
        </div>
      ) : pendingRequest || (activeRevision && !activeRevision.is_paid_extra) ? (
        <div className="rounded-xl bg-ivory px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-charcoal">Permintaan revisi terkirim ke admin</p>
            {pendingRequestedAt || activeRevision?.created_at ? (
              <span className="text-xs text-muted">
                {formatDateId(pendingRequestedAt || activeRevision?.created_at, true)}
              </span>
            ) : null}
          </div>
          <p className="mt-1 whitespace-pre-line break-words text-muted">
            {activeRevision?.request_note || pendingRequest}
          </p>
        </div>
      ) : null}

      {!open ? (
        <div className="space-y-3">
          {isPaidExtraMode && !activeRevision ? (
            <div className="space-y-2.5 rounded-xl border border-warning/60 bg-warning-bg/70 p-4 text-sm text-charcoal">
              <p className="font-semibold">
                Kuota {freeLimit} kali revisi gratis sudah terpakai semua.
              </p>
              <p className="text-xs leading-relaxed text-muted">
                Apakah Anda ingin mengajukan revisi lagi? Jika iya, klik tombol di bawah.
                Revisi tambahan dikenakan biaya{" "}
                <strong className="text-charcoal">
                  {formatRupiah(EXTRA_REVISION_FEE)} per revisi
                </strong>{" "}
                dan admin akan mengirimkan invoice QRIS terlebih dahulu sebelum revisi
                dikerjakan.
              </p>
              {autoCompleteText ? (
                <p className="text-xs leading-relaxed text-charcoal/85">{autoCompleteText}</p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {canConfirm ? (
                  <OrderCompleteButton
                    orderNumber={orderNumber}
                    serviceType="undangan_digital"
                    label="Konfirmasi Pesanan Selesai"
                    className="button-primary sm:!min-h-[38px] sm:!py-1.5 text-xs"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="button-secondary sm:!min-h-[38px] sm:!py-1.5 text-xs"
                >
                  Ya, Ajukan Revisi Tambahan ({formatRupiah(EXTRA_REVISION_FEE)})
                </button>
              </div>
            </div>
          ) : canConfirm && !activeRevision && remaining > 0 ? (
            <div className="space-y-2.5 rounded-xl border border-border bg-ivory/70 p-4 text-sm text-charcoal">
              <p className="font-semibold">Sudah cek website undangan Anda?</p>
              <p className="text-xs leading-relaxed text-muted">
                {autoCompleteText ||
                  `Klik Konfirmasi Pesanan Selesai jika seluruh data dan tampilan sudah sesuai, atau ajukan revisi gratis (sisa ${remaining} dari ${freeLimit}).`}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <OrderCompleteButton
                  orderNumber={orderNumber}
                  serviceType="undangan_digital"
                  label="Konfirmasi Pesanan Selesai"
                  className="button-primary sm:!min-h-[38px] sm:!py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="button-secondary sm:!min-h-[38px] sm:!py-1.5 text-xs"
                >
                  Ajukan Revisi (Gratis · sisa {remaining})
                </button>
              </div>
            </div>
          ) : (
            <>
              {autoCompleteText ? (
                <p className="rounded-xl bg-ivory px-4 py-3 text-xs leading-relaxed text-muted">
                  {autoCompleteText}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2.5">
                {canConfirm ? (
                  <OrderCompleteButton
                    orderNumber={orderNumber}
                    serviceType="undangan_digital"
                    label="Konfirmasi Pesanan Selesai"
                    className="button-primary text-sm"
                  />
                ) : null}

                {remaining > 0 && !(activeRevision && activeRevision.is_paid_extra) ? (
                  <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="button-secondary text-sm"
                  >
                    {pendingRequest || activeRevision
                      ? "Perbarui Permintaan Revisi"
                      : "Ajukan Revisi Undangan"}
                  </button>
                ) : null}
              </div>
            </>
          )}
        </div>
      ) : (
        <form ref={formRef} action={formAction} className="space-y-3 rounded-xl bg-ivory p-4">
          <input type="hidden" name="orderNumber" value={orderNumber} />
          {isPaidExtraMode ? (
            <>
              <input type="hidden" name="confirmPaidExtra" value="yes" />
              <p className="rounded-lg border border-warning/60 bg-warning-bg px-3 py-2 text-xs leading-relaxed text-warning-ink">
                Pengajuan ini adalah revisi tambahan berbayar{" "}
                <strong>{formatRupiah(EXTRA_REVISION_FEE)}</strong>. Setelah dikirim, admin
                akan menerbitkan invoice QRIS terlebih dahulu sebelum pengerjaan dimulai.
              </p>
            </>
          ) : null}
          <div>
            <label htmlFor="rev-note" className="mb-1.5 block text-xs font-medium text-charcoal">
              Bagian yang ingin direvisi
            </label>
            <textarea
              id="rev-note"
              name="revisionNote"
              rows={3}
              required
              minLength={5}
              defaultValue={!isPaidExtraMode ? activeRevision?.request_note || pendingRequest : ""}
              placeholder="Contoh: Mohon ubah jam resepsi menjadi 11.30 - 14.00 WIB dan perbaiki ejaan nama orang tua."
              className="form-field"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="button-primary text-sm">
              {pending
                ? "Mengirim..."
                : isPaidExtraMode
                  ? `Kirim & Minta Invoice (${formatRupiah(EXTRA_REVISION_FEE)})`
                  : "Kirim Permintaan Revisi"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={pending}
              className="button-secondary text-sm"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {revisions.length > 0 ? <RevisionHistoryList revisions={revisions} /> : null}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Batalkan pengajuan revisi?"
        description={`Pengajuan revisi tambahan${cancelTarget?.invoiceNumber ? ` dan invoice ${cancelTarget.invoiceNumber}` : ""} akan dibatalkan. Anda masih bisa mengajukan revisi lagi nanti selama pesanan belum selesai.`}
        confirmLabel="Ya, batalkan"
        cancelLabel="Kembali"
        destructive
        pending={cancelPending}
        onConfirm={handleConfirmCancel}
        onCancel={() => {
          if (!cancelPending) setCancelTarget(null);
        }}
      />
    </div>
  );
}

function RevisionHistoryList({ revisions }: { revisions: InvitationRevision[] }) {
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
              className="rounded-lg border border-border bg-paper px-3.5 py-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-charcoal">
                  Revisi #{rev.revision_number} ·{" "}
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
              <p className="mt-1 text-[11px] text-muted">
                {formatDateId(rev.created_at, true)}
                {rev.invoice_number ? ` · Invoice ${rev.invoice_number}` : ""}
              </p>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
