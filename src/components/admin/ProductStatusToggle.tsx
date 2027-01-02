"use client";

import { useState, useTransition } from "react";
import { toggleProductActiveAction } from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

export function ProductStatusToggle({
  productId,
  productName,
  isActive,
}: {
  productId: string;
  productName: string;
  isActive: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  function handleConfirm() {
    startTransition(async () => {
      const result = await toggleProductActiveAction(productId, !isActive);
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
        className={`inline-flex min-h-[44px] items-center rounded-full border px-3 text-xs font-medium transition-colors disabled:opacity-50 sm:min-h-[36px] ${
          isActive
            ? "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
            : "border-success bg-success-bg text-success-ink"
        }`}
      >
        {isActive ? "Nonaktifkan" : "Aktifkan"}
      </button>
      <ConfirmDialog
        open={open}
        title={isActive ? "Nonaktifkan produk?" : "Aktifkan produk?"}
        description={
          isActive
            ? `Produk "${productName}" akan disembunyikan dari katalog publik dan tidak dapat dipesan.`
            : `Produk "${productName}" akan tampil kembali di katalog publik.`
        }
        confirmLabel={isActive ? "Nonaktifkan" : "Aktifkan"}
        destructive={isActive}
        pending={pending}
        onConfirm={handleConfirm}
        onCancel={() => {
          if (!pending) setOpen(false);
        }}
      />
    </>
  );
}
