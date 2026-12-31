"use client";

import { useState, useTransition } from "react";
import { deleteCategoryAction } from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

export function CategoryDeleteButton({
  categoryId,
  categoryName,
}: {
  categoryId: string;
  categoryName: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  function handleConfirm() {
    startTransition(async () => {
      const result = await deleteCategoryAction(categoryId);
      pushToast(result.message, result.status === "success" ? "success" : "error");
      setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[36px] items-center rounded-full border border-danger bg-paper px-3 text-xs font-medium text-danger-ink hover:bg-danger-bg"
      >
        Hapus
      </button>
      <ConfirmDialog
        open={open}
        title="Hapus kategori ini?"
        description={`Kategori "${categoryName}" akan dihapus permanen bila tidak ada produk yang menggunakannya.`}
        confirmLabel="Ya, hapus"
        destructive
        pending={pending}
        onConfirm={handleConfirm}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
