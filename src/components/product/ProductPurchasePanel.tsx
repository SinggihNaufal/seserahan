"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, Minus, Plus, ShoppingBag } from "lucide-react";
import { addToCartAction } from "@/app/(protected)/keranjang/actions";
import { useToast } from "@/components/ui/Toast";
import {
  calculateLineTotal,
  formatRupiah,
  getInvitationPreviewHref,
  getProductTerms,
} from "@/lib/domain/orders";
import type { ProductWithRelations } from "@/types/database";

export function ProductPurchasePanel({ product }: { product: ProductWithRelations }) {
  const variants = product.variants ?? [];
  const [selectedVariantId, setSelectedVariantId] = useState<string>(variants[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  const selectedVariant = variants.find((v) => v.id === selectedVariantId) ?? null;
  const unitPrice = selectedVariant ? Number(selectedVariant.price) : Number(product.base_price);
  const isInvitation = product.product_type === "undangan_digital";
  const totalPreview = calculateLineTotal(unitPrice, quantity);
  const terms = getProductTerms(product.product_type, product.terms_conditions);
  const previewLink = getInvitationPreviewHref(product);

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
    <div className="space-y-6 pb-24 lg:pb-0">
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

        <h1 className="editorial-heading mt-2 text-[clamp(2rem,3.6vw,2.75rem)] leading-[1.1]">
          {product.name}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="text-2xl font-semibold text-charcoal">{formatRupiah(unitPrice)}</p>
          <span className="text-xs text-muted">
            {isInvitation ? "per undangan" : "per set sewa"}
          </span>
          <span className="status-badge bg-success-bg text-success-ink">Tersedia</span>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
          {product.description}
        </p>

        {previewLink ? (
          <div className="mt-4">
            {previewLink.isExternal ? (
              <a
                href={previewLink.href}
                target="_blank"
                rel="noopener noreferrer"
                className="button-secondary text-sm"
              >
                <span>Buka Tautan Undangan</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : (
              <Link href={previewLink.href} className="button-secondary text-sm">
                <span>Buka Tautan Undangan</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        ) : null}
      </div>

      {variants.length > 0 ? (
        <fieldset className="space-y-2.5">
          <legend className="text-sm font-semibold text-charcoal">Pilih Paket / Varian</legend>
          <div className="space-y-2.5">
            {variants.map((variant) => {
              const selected = variant.id === selectedVariantId;
              return (
                <label
                  key={variant.id}
                  className={`flex min-h-[44px] items-start justify-between gap-3 rounded-xl border p-4 transition-colors ${
                    selected
                      ? "border-deep-sage bg-surface-subtle/60"
                      : "border-border bg-paper hover:border-sage"
                  }`}
                >
                  <span className="flex min-w-0 items-start gap-3">
                    <input
                      type="radio"
                      name="variant"
                      value={variant.id}
                      checked={selected}
                      onChange={() => setSelectedVariantId(variant.id)}
                      className="mt-1 h-4 w-4 shrink-0 accent-deep-sage"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-charcoal">
                        {variant.name}
                      </span>
                      {variant.description ? (
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                          {variant.description}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-charcoal">
                    {formatRupiah(variant.price)}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <div>
        <label htmlFor="product-qty" className="mb-2 block text-sm font-semibold text-charcoal">
          {isInvitation ? "Jumlah Undangan / Acara" : "Jumlah Set yang Disewa"}
        </label>
        <div className="inline-flex items-center rounded-full border border-border-strong bg-paper">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1}
            aria-label="Kurangi jumlah"
            className="flex h-11 w-11 items-center justify-center rounded-l-full text-charcoal hover:bg-surface-subtle disabled:opacity-40"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <input
            id="product-qty"
            type="number"
            min={1}
            max={50}
            value={quantity}
            onChange={(e) => {
              const parsed = Number.parseInt(e.target.value, 10);
              if (Number.isInteger(parsed)) {
                setQuantity(Math.min(50, Math.max(1, parsed)));
              }
            }}
            className="w-14 border-x border-border bg-transparent py-2 text-center text-base font-medium text-charcoal"
          />
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(50, q + 1))}
            disabled={quantity >= 50}
            aria-label="Tambah jumlah"
            className="flex h-11 w-11 items-center justify-center rounded-r-full text-charcoal hover:bg-surface-subtle disabled:opacity-40"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="rounded-[18px] border border-border bg-paper p-5">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-muted">Perkiraan subtotal ({quantity} unit)</span>
          <span className="text-xl font-semibold text-charcoal">{formatRupiah(totalPreview)}</span>
        </div>

        <div className="mt-4 hidden flex-col gap-2.5 sm:flex-row lg:flex">
          <button
            type="button"
            disabled={pending}
            onClick={() => handleAdd(false)}
            className="button-primary flex-1"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>{pending ? "Menambahkan..." : "Tambah ke Keranjang"}</span>
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => handleAdd(true)}
            className="button-secondary flex-1"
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

      <section className="rounded-[18px] border border-border bg-ivory p-5">
        <h2 className="text-sm font-semibold text-charcoal">
          Ketentuan Berlaku ({isInvitation ? "Undangan Digital" : "Hias dan Sewa Seserahan"})
        </h2>
        <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
          {terms.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <Link
          href={isInvitation ? "/ketentuan#undangan-digital" : "/ketentuan#sewa-seserahan"}
          className="mt-3 inline-block text-xs font-medium text-deep-sage underline-offset-4 hover:underline"
        >
          Lihat halaman ketentuan lengkap
        </Link>
      </section>

      <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-border bg-paper/95 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted">{quantity} unit</p>
            <p className="truncate text-base font-semibold text-charcoal">
              {formatRupiah(totalPreview)}
            </p>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => handleAdd(false)}
            className="button-primary shrink-0 px-5"
          >
            {pending ? "Menyimpan..." : "+ Keranjang"}
          </button>
        </div>
      </div>
    </div>
  );
}
