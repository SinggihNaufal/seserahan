"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { updateOrderInvitationAction, type AdminActionState } from "@/app/admin/actions";
import { formatDateId, type OrderInvitationDelivery } from "@/lib/domain/orders";
import type { OrderStatus } from "@/types/database";

const initialState: AdminActionState = { status: "idle" };

const COMPLETED_BY_LABELS: Record<string, string> = {
  customer: "dikonfirmasi oleh pembeli",
  auto_3_days: "selesai otomatis setelah 3 hari",
  admin: "diselesaikan oleh admin",
};

export function InvitationDeliveryManager({
  orderId,
  delivery,
  serviceStatus,
  completedBy = "",
}: {
  orderId: string;
  delivery: OrderInvitationDelivery;
  serviceStatus?: OrderStatus;
  completedBy?: "customer" | "admin" | "auto_3_days" | "";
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

  const isCompleted = serviceStatus === "completed";
  const isCancelled = serviceStatus === "cancelled";
  const isAwaitingPayment =
    serviceStatus === "pending_payment" || serviceStatus === "payment_submitted";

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
      completedBy && COMPLETED_BY_LABELS[completedBy]
        ? ` (${COMPLETED_BY_LABELS[completedBy]})`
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
            : `Pesanan undangan digital sudah selesai${sourceText}. Link dan kuota revisi sudah dikunci dan tidak dapat diubah lagi.`}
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
            <dt className="text-xs text-muted">Penggunaan revisi</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-charcoal">
              {delivery.revisionsUsed}/{delivery.revisionQuota} revisi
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
      </div>
    );
  }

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
          Saat link dikirim (tanpa revisi tertunda), status Undangan Digital otomatis masuk
          tahap menunggu konfirmasi pembeli dan selesai otomatis dalam 3 hari jika tidak ada
          konfirmasi atau revisi.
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
          className="rounded-full border border-button-secondary-border bg-button-secondary px-2.5 py-1 text-[11px] font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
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
