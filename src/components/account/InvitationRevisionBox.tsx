"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  submitInvitationRevisionRequestAction,
  type ProfileActionState,
} from "@/app/(protected)/akun/actions";
import { OrderCompleteButton } from "@/components/account/OrderCompleteButton";
import { formatDateId } from "@/lib/domain/orders";

const initialState: ProfileActionState = { status: "idle" };

export function InvitationRevisionBox({
  orderNumber,
  revisionQuota,
  revisionsUsed,
  pendingRequest,
  pendingRequestedAt,
  isCompleted = false,
  isCancelled = false,
  canConfirm = false,
  autoCompleteText = null,
}: {
  orderNumber: string;
  revisionQuota: number;
  revisionsUsed: number;
  pendingRequest: string;
  pendingRequestedAt: string;
  isCompleted?: boolean;
  isCancelled?: boolean;
  canConfirm?: boolean;
  autoCompleteText?: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const [state, formAction, pending] = useActionState(
    async (prev: ProfileActionState, formData: FormData) => {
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

  const remaining = Math.max(0, revisionQuota - revisionsUsed);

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
      <div className="border-t border-border pt-4">
        <p className="rounded-xl bg-success-bg px-4 py-3 text-xs font-medium text-success-ink">
          Pesanan undangan digital sudah selesai. Pengajuan revisi sudah ditutup.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 border-t border-border pt-4">
      {state.message ? (
        <div
          role={state.status === "success" ? "status" : "alert"}
          className={`rounded-xl border px-4 py-3 text-sm ${
            state.status === "success"
              ? "border-success bg-success-bg text-success-ink"
              : "border-danger bg-danger-bg text-danger-ink"
          }`}
        >
          {state.message}
        </div>
      ) : null}

      {pendingRequest ? (
        <div className="rounded-xl bg-ivory px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-charcoal">Permintaan revisi terkirim ke admin</p>
            {pendingRequestedAt ? (
              <span className="text-xs text-muted">
                {formatDateId(pendingRequestedAt, true)}
              </span>
            ) : null}
          </div>
          <p className="mt-1 whitespace-pre-line text-muted">{pendingRequest}</p>
        </div>
      ) : null}

      {!open ? (
        <div className="space-y-3">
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
                label="Konfirmasi Pesanan"
                className="button-primary text-sm"
              />
            ) : null}

            {remaining > 0 ? (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="button-secondary text-sm"
              >
                {pendingRequest ? "Perbarui Permintaan Revisi" : "Ajukan Revisi Undangan"}
              </button>
            ) : (
              <p className="text-xs text-muted">
                Kuota revisi sesuai paket sudah terpakai semua.
              </p>
            )}
          </div>
        </div>
      ) : (
        <form ref={formRef} action={formAction} className="space-y-3">
          <input type="hidden" name="orderNumber" value={orderNumber} />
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
              defaultValue={pendingRequest}
              placeholder="Contoh: Mohon ubah jam resepsi menjadi 11.30 - 14.00 WIB dan perbaiki ejaan nama orang tua."
              className="form-field"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="button-primary text-sm">
              {pending ? "Mengirim..." : "Kirim Permintaan Revisi"}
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
    </div>
  );
}
