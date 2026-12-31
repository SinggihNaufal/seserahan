"use client";

import { useState, useTransition } from "react";
import { updateOrderStatusAction } from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { ORDER_STATUS_LABELS, ORDER_TRANSITIONS } from "@/lib/domain/orders";
import type { OrderStatus } from "@/types/database";

export function OrderStatusUpdater({
  orderId,
  orderNumber,
  currentStatus,
}: {
  orderId: string;
  orderNumber: string;
  currentStatus: OrderStatus;
}) {
  const allowed = ORDER_TRANSITIONS[currentStatus];
  const [selected, setSelected] = useState<OrderStatus | "">(allowed[0] ?? "");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  const effectiveSelected =
    selected && allowed.includes(selected) ? selected : (allowed[0] ?? "");

  if (allowed.length === 0) {
    return (
      <p className="rounded-xl bg-ivory px-4 py-3 text-sm text-muted">
        Pesanan sudah berada pada status akhir ({ORDER_STATUS_LABELS[currentStatus]}) dan tidak
        dapat diubah lagi.
      </p>
    );
  }

  function submitStatus() {
    if (!effectiveSelected) return;
    startTransition(async () => {
      const result = await updateOrderStatusAction(orderId, effectiveSelected);
      pushToast(result.message || "Status diperbarui.", result.status === "success" ? "success" : "error");
      setConfirmOpen(false);
    });
  }

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="next-order-status" className="mb-1.5 block text-xs font-medium text-charcoal">
          Perbarui status pesanan
        </label>
        <select
          id="next-order-status"
          value={effectiveSelected}
          onChange={(e) => setSelected(e.target.value as OrderStatus)}
          className="form-field"
        >
          {allowed.map((status) => (
            <option key={status} value={status}>
              {ORDER_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={!effectiveSelected || pending}
        className="button-primary w-full"
      >
        Simpan Status
      </button>

      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi perubahan status"
        description={`Ubah status pesanan ${orderNumber} dari "${ORDER_STATUS_LABELS[currentStatus]}" menjadi "${effectiveSelected ? ORDER_STATUS_LABELS[effectiveSelected] : ""}"? Perubahan ini dicatat pada log aktivitas admin.`}
        confirmLabel="Ya, perbarui"
        destructive={effectiveSelected === "cancelled"}
        pending={pending}
        onConfirm={submitStatus}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
