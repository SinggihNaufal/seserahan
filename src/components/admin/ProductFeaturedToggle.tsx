"use client";

import { useTransition } from "react";
import { toggleProductFeaturedAction } from "@/app/admin/actions";
import { useToast } from "@/components/ui/Toast";

export function ProductFeaturedToggle({
  productId,
  isFeatured,
}: {
  productId: string;
  isFeatured: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  function handleClick() {
    startTransition(async () => {
      const result = await toggleProductFeaturedAction(productId, !isFeatured);
      pushToast(result.message, result.status === "success" ? "success" : "error");
    });
  }

  return (
    <button
      type="button"
      disabled={pending}
      onClick={handleClick}
      aria-pressed={isFeatured}
      className={`inline-flex min-h-[44px] items-center rounded-full border px-3 text-xs font-medium transition-colors disabled:opacity-50 sm:min-h-[36px] ${
        isFeatured
          ? "border-deep-sage bg-deep-sage text-paper hover:bg-deep-sage-hover"
          : "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
      }`}
    >
      {pending ? "..." : isFeatured ? "Favorit" : "Jadikan Favorit"}
    </button>
  );
}
