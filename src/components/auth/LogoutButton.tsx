"use client";

import { useState, useTransition } from "react";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export function LogoutButton({
  className,
  iconClassName = "h-4 w-4 shrink-0",
  onBeforeOpen,
}: {
  className: string;
  iconClassName?: string;
  onBeforeOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      await logoutAction();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          onBeforeOpen?.();
          setOpen(true);
        }}
        className={className}
      >
        <LogOut className={iconClassName} aria-hidden="true" />
        <span>Keluar</span>
      </button>

      <ConfirmDialog
        open={open}
        title="Keluar dari akun?"
        description="Anda akan keluar dari sesi saat ini dan perlu masuk kembali untuk mengakses akun atau pesanan."
        confirmLabel="Ya, Keluar"
        cancelLabel="Batal"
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
