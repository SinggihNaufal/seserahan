"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, Minus, Plus, ShoppingBag } from "lucide-react";
import { addToCartAction } from "@/app/(protected)/keranjang/actions";
import { useToast } from "@/components/ui/Toast";
import {
  buildFilteredCatalogHref,
  CATALOG_FILTERS,
  getMatchingCatalogFilters,
  parseProductDescription,
  type CatalogFilterOption,
} from "@/lib/domain/catalogFilters";
import {
  calculateLineTotal,
  formatRupiah,
  getInvitationPreviewHref,
} from "@/lib/domain/orders";
import type { ProductWithRelations } from "@/types/database";

export function ProductPurchasePanel({
  product,
  catalogFilters = CATALOG_FILTERS,
}: {
  product: ProductWithRelations;
  catalogFilters?: readonly CatalogFilterOption[];
}) {
  const variants = product.variants ?? [];
  const [selectedVariantId, setSelectedVariantId] = useState<string>(variants[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [qtyInput, setQtyInput] = useState("1");
  const [addedToCart, setAddedToCart] = useState(false);
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  const selectedVariant = variants.find((v) => v.id === selectedVariantId) ?? null;
  const unitPrice = selectedVariant ? Number(selectedVariant.price) : Number(product.base_price);
  const isInvitation = product.product_type === "undangan_digital";
  const totalPreview = calculateLineTotal(unitPrice, quantity);
  const previewLink = getInvitationPreviewHref(product);
  const matchedFilters = getMatchingCatalogFilters(product, catalogFilters);
  const cleanDescription = parseProductDescription(product.description).cleanDescription;

  function handleAdd(goCheckout: boolean) {
    startTransition(async () => {
      const result = await addToCartAction({
        productId: product.id,
        variantId: selectedVariant?.id ?? null,
        quantity,
        redirectToCheckout: goCheckout,
      });
      if (result.status === "error") {
        pushToast(result.message, "error");
        return;
      }
      setAddedToCart(true);
      pushToast(result.message, "success");
    });
  }

  return (
    <div className="flex h-full flex-col gap-5 pb-24 lg:pb-0">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="eyebrow">
            {product.category?.name || (isInvitation ? "Undangan Digital" : "Seserahan")}
          </p>
          <span
            className={`status-badge ${
              isInvitation
                ? "bg-success-bg text-success-ink"
                : "bg-warning-bg text-warning-ink"
            }`}
          >
            {isInvitation ? "Hosting Maks. 1 Tahun" : "Khusus Sewa"}
          </span>
        </div>

        <h1 className="editorial-heading mt-2 text-[clamp(2rem,3.4vw,2.6rem)] leading-[1.08]">
          {product.name}
        </h1>
        <div className="mt-2.5 flex flex-wrap items-center gap-3">
          <p className="text-2xl font-semibold tabular-nums text-charcoal">
            {formatRupiah(unitPrice)}
          </p>
          <span className="text-xs text-muted">
            {isInvitation ? "per undangan" : "per set sewa"}
          </span>
          <span className="status-badge bg-success-bg text-success-ink">Tersedia</span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
          {cleanDescription}
        </p>

        {matchedFilters.length > 0 || previewLink ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {matchedFilters.map((opt) => (
              <Link
                key={opt.key}
                href={buildFilteredCatalogHref(product.product_type, opt.key, catalogFilters)}
                className="inline-flex min-h-[34px] items-center rounded-full border border-border bg-ivory px-3 text-xs font-medium text-charcoal transition-colors hover:border-deep-sage hover:text-deep-sage"
              >
                {opt.label}
              </Link>
            ))}

            {previewLink ? (
              previewLink.isExternal ? (
                <a
                  href={previewLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button-secondary !px-4 !py-2 text-xs"
                >
                  <span>Buka Tautan Undangan</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <Link
                  href={previewLink.href}
                  className="button-secondary !px-4 !py-2 text-xs"
                >
                  <span>Buka Tautan Undangan</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )
            ) : null}
          </div>
        ) : null}
      </div>

      {variants.length > 0 ? (
        <fieldset className="space-y-2.5">
          <legend className="text-sm font-semibold text-charcoal">Pilih Paket / Varian</legend>
          <div
            className={`grid grid-cols-1 gap-2.5 ${variants.length >= 2 ? "sm:grid-cols-2" : ""}`}
          >
            {variants.map((variant) => {
              const selected = variant.id === selectedVariantId;
              return (
                <label
                  key={variant.id}
                  className={`flex h-full flex-col justify-between gap-2 rounded-[12px] border p-3.5 transition-colors ${
                    selected
                      ? "border-deep-sage bg-surface-subtle/60"
                      : "border-border bg-paper hover:border-sage"
                  }`}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="flex min-w-0 items-start gap-2.5">
                      <input
                        type="radio"
                        name="variant"
                        value={variant.id}
                        checked={selected}
                        onChange={() => setSelectedVariantId(variant.id)}
                        className="mt-1 h-4 w-4 shrink-0 accent-deep-sage"
                      />
                      <span className="text-sm font-semibold text-charcoal">{variant.name}</span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-charcoal">
                      {formatRupiah(variant.price)}
                    </span>
                  </span>
                  {variant.description ? (
                    <span className="block pl-6.5 text-xs leading-relaxed text-muted">
                      {variant.description}
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5 lg:mt-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <label htmlFor="product-qty" className="mb-1.5 block text-xs font-semibold text-charcoal">
              {isInvitation ? "Jumlah Undangan / Acara" : "Jumlah Set yang Disewa"}
            </label>
            <div className="inline-flex items-center rounded-full border border-border-strong bg-paper">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(1, quantity - 1);
                  setQuantity(next);
                  setQtyInput(String(next));
                }}
                disabled={quantity <= 1}
                aria-label="Kurangi jumlah"
                className="flex h-11 w-11 items-center justify-center rounded-l-full text-charcoal hover:bg-surface-subtle disabled:opacity-40"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                id="product-qty"
                type="number"
                inputMode="numeric"
                min={1}
                max={50}
                value={qtyInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setQtyInput(raw);
                  const parsed = Number.parseInt(raw, 10);
                  if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 50) {
                    setQuantity(parsed);
                  }
                }}
                onBlur={() => {
                  const parsed = Number.parseInt(qtyInput, 10);
                  const clamped = Number.isInteger(parsed)
                    ? Math.min(50, Math.max(1, parsed))
                    : 1;
                  setQuantity(clamped);
                  setQtyInput(String(clamped));
                }}
                className="w-12 border-x border-border bg-transparent py-2 text-center text-base font-medium text-charcoal"
              />
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(50, quantity + 1);
                  setQuantity(next);
                  setQtyInput(String(next));
                }}
                disabled={quantity >= 50}
                aria-label="Tambah jumlah"
                className="flex h-11 w-11 items-center justify-center rounded-r-full text-charcoal hover:bg-surface-subtle disabled:opacity-40"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs text-muted">Perkiraan subtotal ({quantity} unit)</p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums text-charcoal">
              {formatRupiah(totalPreview)}
            </p>
          </div>
        </div>

        <div className="mt-4 hidden grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid">
          <button
            type="button"
            disabled={pending}
            onClick={() => handleAdd(false)}
            className="button-primary w-full whitespace-nowrap !px-4"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{pending ? "Menambahkan..." : "Tambah ke Keranjang"}</span>
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => handleAdd(true)}
            className="button-primary w-full whitespace-nowrap !px-4"
          >
            Checkout Sekarang
          </button>
        </div>

        {addedToCart ? (
          <div
            role="status"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-success bg-success-bg px-4 py-2.5 text-sm text-success-ink"
          >
            <span>Ditambahkan ke keranjang Anda.</span>
            <Link href="/keranjang" className="font-semibold underline underline-offset-4">
              Buka Keranjang
            </Link>
          </div>
        ) : null}
      </div>

      <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-border bg-paper/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden">
        <div className="flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[11px] text-muted">{quantity} unit</p>
            <p className="truncate text-sm font-semibold tabular-nums text-charcoal">
              {formatRupiah(totalPreview)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => handleAdd(false)}
              className="button-secondary !px-3.5 !text-[10px] whitespace-nowrap"
            >
              {pending ? "..." : "+ Keranjang"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => handleAdd(true)}
              className="button-primary !px-4 !text-[10px] whitespace-nowrap"
            >
              Checkout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
