"use client";

import { useActionState, useState } from "react";
import { updateOrderReturnAction, type AdminActionState } from "@/app/admin/actions";
import { RETURN_STATUS_LABELS } from "@/lib/domain/orders";
import type { ReturnStatus } from "@/types/database";

const initialState: AdminActionState = { status: "idle" };

export function ReturnManager({
  orderId,
  rentalStartDate,
  returnDate,
  returnStatus,
  damageFee,
  returnNotes,
}: {
  orderId: string;
  rentalStartDate: string | null;
  returnDate: string | null;
  returnStatus: ReturnStatus;
  damageFee: number;
  returnNotes: string | null;
}) {
  const [state, formAction, pending] = useActionState(updateOrderReturnAction, initialState);
  const [fee, setFee] = useState(String(damageFee || 0));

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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <div>
          <label htmlFor="ret-start" className="mb-1.5 block text-xs font-medium text-charcoal">
            Tanggal hias di lokasi
          </label>
          <input
            id="ret-start"
            name="rentalStartDate"
            type="date"
            defaultValue={rentalStartDate || ""}
            className="form-field"
          />
        </div>

        <div>
          <label htmlFor="ret-date" className="mb-1.5 block text-xs font-medium text-charcoal">
            Tanggal pengembalian properti
          </label>
          <input
            id="ret-date"
            name="returnDate"
            type="date"
            defaultValue={returnDate || ""}
            className="form-field"
          />
        </div>

        <div>
          <label htmlFor="ret-status" className="mb-1.5 block text-xs font-medium text-charcoal">
            Status pengembalian
          </label>
          <select
            id="ret-status"
            name="returnStatus"
            defaultValue={returnStatus}
            className="form-field"
          >
            {Object.entries(RETURN_STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="ret-fee" className="mb-1.5 block text-xs font-medium text-charcoal">
            Denda kerusakan / telat (Rp)
          </label>
          <input
            id="ret-fee"
            name="damageFee"
            type="number"
            min={0}
            step="5000"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            className="form-field"
          />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setFee("0")}
              className="rounded-full border border-button-secondary-border bg-button-secondary px-2.5 py-0.5 text-[11px] font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
            >
              Rp0
            </button>
            <button
              type="button"
              onClick={() => setFee("50000")}
              className="rounded-full border border-button-secondary-border bg-button-secondary px-2.5 py-0.5 text-[11px] font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
            >
              Rp50.000 (Rusak 1 unit)
            </button>
            <button
              type="button"
              onClick={() => setFee("25000")}
              className="rounded-full border border-button-secondary-border bg-button-secondary px-2.5 py-0.5 text-[11px] font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
            >
              Rp25.000 (Telat 1 hr)
            </button>
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="ret-notes" className="mb-1.5 block text-xs font-medium text-charcoal">
          Catatan kondisi pengembalian
        </label>
        <textarea
          id="ret-notes"
          name="returnNotes"
          rows={2}
          defaultValue={returnNotes || ""}
          placeholder="Contoh: 5 box kembali lengkap, pita sage bersih."
          className="form-field"
        />
      </div>

      <button type="submit" disabled={pending} className="button-primary w-full">
        {pending ? "Menyimpan..." : "Simpan Data Pengembalian"}
      </button>
    </form>
  );
}
