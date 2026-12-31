"use client";

import { useState, useTransition } from "react";
import { toggleCategoryActiveAction } from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

export function CategoryStatusToggle({
  categoryId,
  categoryName,
  isActive,
}: {
  categoryId: string;
  categoryName: string;
  isActive: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  function handleConfirm() {
    startTransition(async () => {
      const result = await toggleCategoryActiveAction(categoryId, !isActive);
      pushToast(result.message, result.status === "success" ? "success" : "error");
      setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-[36px] items-center rounded-full border px-3 text-xs font-medium ${
          isActive
            ? "border-border-strong bg-paper text-charcoal hover:bg-surface-subtle"
            : "border-success bg-success-bg text-success-ink"
        }`}
      >
        {isActive ? "Nonaktifkan" : "Aktifkan"}
      </button>
      <ConfirmDialog
        open={open}
        title={isActive ? "Nonaktifkan kategori?" : "Aktifkan kategori?"}
        description={`Kategori "${categoryName}" akan ${
          isActive ? "disembunyikan dari halaman publik." : "ditampilkan kembali di halaman publik."
        }`}
        confirmLabel={isActive ? "Nonaktifkan" : "Aktifkan"}
        destructive={isActive}
        pending={pending}
        onConfirm={handleConfirm}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
