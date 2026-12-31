"use client";

import { useState, useTransition } from "react";
import { confirmPaymentAction } from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

export function PaymentConfirmButton({
  paymentId,
  orderId,
  orderNumber,
}: {
  paymentId: string;
  orderId: string;
  orderNumber: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  function handleConfirm() {
    startTransition(async () => {
      const result = await confirmPaymentAction(paymentId, orderId);
      pushToast(result.message, result.status === "success" ? "success" : "error");
      setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[36px] items-center rounded-full border border-deep-sage bg-deep-sage px-3.5 text-xs font-medium text-paper hover:bg-deep-sage-hover"
      >
        Tandai Lunas
      </button>
      <ConfirmDialog
        open={open}
        title="Konfirmasi pembayaran lunas?"
        description={`Tandai pembayaran pesanan ${orderNumber} sebagai lunas dan ubah status pesanan ke Dikonfirmasi jika masih menunggu pembayaran?`}
        confirmLabel="Ya, tandai lunas"
        pending={pending}
        onConfirm={handleConfirm}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
