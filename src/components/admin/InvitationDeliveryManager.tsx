"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { updateOrderInvitationAction, type AdminActionState } from "@/app/admin/actions";
import { formatDateId, type OrderInvitationDelivery } from "@/lib/domain/orders";

const initialState: AdminActionState = { status: "idle" };

export function InvitationDeliveryManager({
  orderId,
  delivery,
}: {
  orderId: string;
  delivery: OrderInvitationDelivery;
}) {
  const router = useRouter();
  const [liveUrl, setLiveUrl] = useState(delivery.liveUrl);
  const [quota, setQuota] = useState(String(delivery.revisionQuota));
  const [used, setUsed] = useState(String(delivery.revisionsUsed));
  const [adminNote, setAdminNote] = useState(delivery.adminNote);
  const [clearUserRequest, setClearUserRequest] = useState(Boolean(delivery.userRevisionRequest));

  const [state, formAction, pending] = useActionState(
    async (prev: AdminActionState, formData: FormData) => {
      const res = await updateOrderInvitationAction(prev, formData);
      if (res.status === "success") {
        if (clearUserRequest) setClearUserRequest(false);
        router.refresh();
      }
      return res;
    },
    initialState
  );

  const quotaNum = Math.max(0, Number(quota) || 0);
  const usedNum = Math.max(0, Number(used) || 0);

  return (
    <form action={formAction} className="space-y-3.5">
      <input type="hidden" name="orderId" value={orderId} />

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

      {delivery.userRevisionRequest ? (
        <div className="space-y-2 rounded-xl border border-warning bg-warning-bg p-3.5 text-sm text-warning-ink">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">Permintaan Revisi Masuk</p>
            {delivery.userRevisionRequestedAt ? (
              <span className="text-xs opacity-85">
                {formatDateId(delivery.userRevisionRequestedAt, true)}
              </span>
            ) : null}
          </div>
          <p className="whitespace-pre-line leading-relaxed">{delivery.userRevisionRequest}</p>
          <label className="flex min-h-[36px] items-center gap-2 pt-1 text-xs font-medium text-charcoal">
            <input
              type="checkbox"
              name="clearUserRequest"
              checked={clearUserRequest}
              onChange={(e) => setClearUserRequest(e.target.checked)}
              className="h-4 w-4 rounded accent-deep-sage"
            />
            <span>Tandai permintaan revisi ini sudah diproses</span>
          </label>
        </div>
      ) : null}

      <div>
        <label htmlFor="inv-live-url" className="mb-1.5 block text-xs font-medium text-charcoal">
          Link website undangan jadi
        </label>
        <input
          id="inv-live-url"
          name="liveUrl"
          type="url"
          inputMode="url"
          value={liveUrl}
          onChange={(e) => setLiveUrl(e.target.value)}
          placeholder="https://undangan.serah.in/nadia-rafi"
          className="form-field"
        />
        <p className="mt-1 text-xs text-muted">
          Tautan ini langsung tampil di halaman Detail Pesanan pembeli.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="inv-quota" className="mb-1.5 block text-xs font-medium text-charcoal">
            Kuota revisi paket
          </label>
          <input
            id="inv-quota"
            name="revisionQuota"
            type="number"
            min={0}
            max={50}
            value={quota}
            onChange={(e) => setQuota(e.target.value)}
            className="form-field"
          />
        </div>

        <div>
          <label htmlFor="inv-used" className="mb-1.5 block text-xs font-medium text-charcoal">
            Revisi terpakai
          </label>
          <input
            id="inv-used"
            name="revisionsUsed"
            type="number"
            min={0}
            max={50}
            value={used}
            onChange={(e) => setUsed(e.target.value)}
            className="form-field"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>Sisa kuota: {Math.max(0, quotaNum - usedNum)} revisi</span>
        <button
          type="button"
          onClick={() => setUsed(String(Math.min(quotaNum || 50, usedNum + 1)))}
          className="rounded-full border border-border-strong bg-paper px-2.5 py-1 text-[11px] font-medium text-charcoal hover:border-deep-sage"
        >
          +1 Terpakai
        </button>
      </div>

      <div>
        <label htmlFor="inv-admin-note" className="mb-1.5 block text-xs font-medium text-charcoal">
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

      <button type="submit" disabled={pending} className="button-primary w-full">
        {pending ? "Menyimpan..." : "Simpan & Kirim ke Pembeli"}
      </button>
    </form>
  );
}
