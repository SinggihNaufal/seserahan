"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmOrderCompletedAction } from "@/app/(protected)/akun/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import type { ProductType } from "@/types/database";

export function OrderCompleteButton({
  orderNumber,
  serviceType,
  label = "Pesanan Selesai",
  className = "button-primary text-xs !min-h-[38px] !py-1.5",
}: {
  orderNumber: string;
  serviceType?: ProductType;
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  function handleConfirm() {
    startTransition(async () => {
      const res = await confirmOrderCompletedAction(orderNumber, serviceType);
      pushToast(
        res.message || "Status diperbarui.",
        res.status === "success" ? "success" : "error"
      );
      setOpen(false);
      if (res.status === "success") {
        router.refresh();
      }
    });
  }

  const title =
    serviceType === "undangan_digital"
      ? "Konfirmasi Pesanan Undangan Selesai?"
      : serviceType === "seserahan"
        ? "Konfirmasi Hias dan Sewa Selesai?"
        : "Konfirmasi Pesanan Selesai?";

  const description =
    serviceType === "undangan_digital"
      ? "Jika Anda mengonfirmasi pesanan ini, pesanan undangan digital Anda akan langsung berstatus Selesai dan tidak bisa mengajukan revisi lagi. Pastikan tautan, data mempelai, dan tampilan undangan sudah sesuai."
      : serviceType === "seserahan"
        ? "Pastikan layanan hias dan sewa seserahan sudah selesai dengan baik di lokasi acara Anda."
        : "Pastikan layanan hias dan sewa seserahan atau website undangan digital sudah Anda terima dengan baik. Pesanan yang sudah selesai tidak dapat diubah kembali.";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={pending}
        className={className}
      >
        {label}
      </button>

      <ConfirmDialog
        open={open}
        title={title}
        description={description}
        confirmLabel={
          serviceType === "undangan_digital"
            ? "Ya, Konfirmasi Selesai"
            : serviceType === "seserahan"
              ? "Ya, Seserahan Selesai"
              : "Ya, Pesanan Selesai"
        }
        cancelLabel="Belum"
        pending={pending}
        onConfirm={handleConfirm}
        onCancel={() => {
          if (!pending) setOpen(false);
        }}
      />
    </>
  );
}
