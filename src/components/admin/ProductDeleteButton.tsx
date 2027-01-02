"use client";

import { useState, useTransition } from "react";
import { deleteProductAction } from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

export function ProductDeleteButton({
  productId,
  productName,
}: {
  productId: string;
  productName: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  function handleConfirm() {
    startTransition(async () => {
      const result = await deleteProductAction(productId);
      pushToast(result.message, result.status === "success" ? "success" : "error");
      setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[44px] items-center rounded-full border border-danger/70 bg-danger-bg px-3 text-xs font-medium text-danger-ink transition-colors hover:border-danger hover:bg-danger-bg-hover disabled:opacity-50 sm:min-h-[36px]"
      >
        Hapus
      </button>
      <ConfirmDialog
        open={open}
        title="Hapus produk ini?"
        description={`Produk "${productName}" akan dihapus permanen jika belum memiliki riwayat pesanan.`}
        confirmLabel="Ya, hapus"
        destructive
        pending={pending}
        onConfirm={handleConfirm}
        onCancel={() => {
          if (!pending) setOpen(false);
        }}
      />
    </>
  );
}
