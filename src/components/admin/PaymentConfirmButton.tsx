"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmPaymentAction, confirmRevisionPaymentAdminAction } from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

export function PaymentConfirmButton({
  paymentId,
  orderId,
  orderNumber,
  revisionId,
}: {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  revisionId?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  function handleConfirm() {
    startTransition(async () => {
      const result = revisionId
        ? await confirmRevisionPaymentAdminAction(revisionId)
        : await confirmPaymentAction(paymentId, orderId);
      pushToast(result.message || "", result.status === "success" ? "success" : "error");
      setOpen(false);
      if (result.status === "success") {
        router.refresh();
      }
    });
  }

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[44px] items-center rounded-full border border-deep-sage bg-deep-sage px-3.5 text-xs font-medium text-paper hover:bg-deep-sage-hover disabled:opacity-50 sm:min-h-[36px]"
      >
        {pending ? "Memproses..." : "Tandai Lunas"}
      </button>
      <ConfirmDialog
        open={open}
        title={revisionId ? "Konfirmasi invoice revisi lunas?" : "Konfirmasi pembayaran lunas?"}
        description={
          revisionId
            ? `Tandai invoice revisi ${orderNumber} sebagai lunas agar admin dapat langsung mengerjakan revisi tambahan?`
            : `Tandai pembayaran pesanan ${orderNumber} sebagai lunas dan ubah status pesanan ke Dikonfirmasi jika masih menunggu pembayaran?`
        }
        confirmLabel="Ya, tandai lunas"
        pending={pending}
        onConfirm={handleConfirm}
        onCancel={() => {
          if (!pending) setOpen(false);
        }}
      />
    </>
  );
}
