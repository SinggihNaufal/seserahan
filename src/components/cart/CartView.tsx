"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import {
  removeCartItemAction,
  updateCartItemQtyAction,
} from "@/app/(protected)/keranjang/actions";
import { InvitationPreviewCard } from "@/components/catalog/InvitationPreviewCard";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import {
  formatRupiah,
  isUnoptimizedImageUrl,
  summarizeCart,
} from "@/lib/domain/orders";
import type { CartItemWithProduct } from "@/types/database";

export function CartView({ items }: { items: CartItemWithProduct[] }) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<CartItemWithProduct | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => items.map((i) => i.id));
  const [isPending, startTransition] = useTransition();
  const { pushToast } = useToast();

  const validSelectedIds = selectedIds.filter((id) => items.some((i) => i.id === id));
  const selectedItems = items.filter((i) => validSelectedIds.includes(i.id));
  const allSelected = items.length > 0 && selectedItems.length === items.length;
  const summary = summarizeCart(selectedItems);

  function toggleAll() {
    setSelectedIds(allSelected ? [] : items.map((i) => i.id));
  }

  function toggleItem(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  }

  const checkoutHref = allSelected
    ? "/checkout"
    : `/checkout?items=${encodeURIComponent(validSelectedIds.join(","))}`;

  function changeQty(item: CartItemWithProduct, nextQty: number) {
    if (nextQty < 1 || nextQty > 50) return;
    setPendingId(item.id);
    startTransition(async () => {
      const res = await updateCartItemQtyAction(item.id, nextQty);
      if (res.status === "error") pushToast(res.message, "error");
      setPendingId(null);
    });
  }

  function confirmRemove() {
    if (!removeTarget) return;
    const id = removeTarget.id;
    setPendingId(id);
    startTransition(async () => {
      const res = await removeCartItemAction(id);
      if (res.status === "success") {
        setSelectedIds((prev) => prev.filter((itemId) => itemId !== id));
      }
      pushToast(res.message, res.status === "success" ? "success" : "error");
      setPendingId(null);
      setRemoveTarget(null);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border bg-paper px-4 py-2">
          <label className="inline-flex min-h-[44px] items-center gap-3 text-sm font-medium text-charcoal">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleAll}
              className="h-5 w-5 shrink-0 rounded accent-deep-sage"
            />
            <span>
              Pilih Semua ({selectedItems.length}/{items.length})
            </span>
          </label>
          <span className="text-xs text-muted">Centang produk yang ingin di-checkout</span>
        </div>

        {items.map((item) => {
          const isInvitation = item.product.product_type === "undangan_digital";
          const unitPrice = item.variant
            ? Number(item.variant.price)
            : Number(item.product.base_price);
          const lineTotal = unitPrice * item.quantity;
          const busy = isPending && pendingId === item.id;
          const checked = validSelectedIds.includes(item.id);

          return (
            <article
              key={item.id}
              className={`flex flex-col gap-4 rounded-[10px] border p-4 transition-colors sm:flex-row sm:items-start sm:p-5 ${
                checked
                  ? "border-deep-sage/45 bg-paper"
                  : "border-border bg-paper/75 opacity-80"
              }`}
            >
              <label
                aria-label={`Pilih ${item.product.name} untuk checkout`}
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center sm:mt-8"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleItem(item.id)}
                  className="h-5 w-5 rounded accent-deep-sage"
                />
              </label>

              <Link
                href={`/produk/${item.product.slug}`}
                className="relative aspect-[4/5] w-28 shrink-0 overflow-hidden rounded-[8px] border border-border bg-surface-subtle"
              >
                {isInvitation ? (
                  <InvitationPreviewCard slug={item.product.slug} title={item.product.name} />
                ) : (
                  <Image
                    src={item.product.cover_image || "/images/prod-seserahan-acrylic.jpg"}
                    alt={item.product.name}
                    fill
                    sizes="112px"
                    unoptimized={isUnoptimizedImageUrl(
                      item.product.cover_image || "/images/prod-seserahan-acrylic.jpg"
                    )}
                    className="object-cover"
                  />
                )}
              </Link>

              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      className={`status-badge ${
                        isInvitation
                          ? "bg-success-bg text-success-ink"
                          : "bg-warning-bg text-warning-ink"
                      }`}
                    >
                      {isInvitation ? "Undangan Digital (1 Thn)" : "Khusus Sewa"}
                    </span>
                    <h2 className="editorial-heading mt-1.5 text-2xl leading-snug">
                      <Link href={`/produk/${item.product.slug}`} className="hover:text-deep-sage">
                        {item.product.name}
                      </Link>
                    </h2>
                    <p className="text-sm text-muted">
                      {item.variant ? item.variant.name : "Paket Standar"} ·{" "}
                      {formatRupiah(unitPrice)}
                    </p>
                  </div>
                  <p className="shrink-0 text-lg font-semibold text-charcoal">
                    {formatRupiah(lineTotal)}
                  </p>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="inline-flex items-center rounded-full border border-border-strong bg-paper">
                    <button
                      type="button"
                      disabled={busy || item.quantity <= 1}
                      onClick={() => changeQty(item, item.quantity - 1)}
                      aria-label={`Kurangi jumlah ${item.product.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-l-full text-charcoal hover:bg-surface-subtle disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="min-w-[40px] px-2 text-center text-sm font-semibold text-charcoal">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={busy || item.quantity >= 50}
                      onClick={() => changeQty(item, item.quantity + 1)}
                      aria-label={`Tambah jumlah ${item.product.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-r-full text-charcoal hover:bg-surface-subtle disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setRemoveTarget(item)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-medium text-danger-ink hover:bg-danger-bg"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <aside className="rounded-[10px] border border-border bg-paper p-5 sm:p-6 lg:sticky lg:top-24">
        <h2 className="editorial-heading text-2xl">Ringkasan Pilihan</h2>

        <dl className="mt-4 space-y-2.5 border-b border-border pb-4 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Produk dipilih</dt>
            <dd className="font-semibold text-charcoal">{summary.lineCount} produk</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Total keseluruhan unit</dt>
            <dd className="font-semibold text-charcoal">{summary.totalUnits} unit</dd>
          </div>
          {summary.hasSeserahan ? (
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Hias dan sewa seserahan</dt>
              <dd className="font-medium text-charcoal">{summary.seserahanUnits} set</dd>
            </div>
          ) : null}
          {summary.hasDigital ? (
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Undangan digital</dt>
              <dd className="font-medium text-charcoal">{summary.digitalUnits} undangan</dd>
            </div>
          ) : null}
        </dl>

        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-charcoal">Estimasi Total</span>
          <span className="text-2xl font-semibold text-charcoal">
            {formatRupiah(summary.subtotal)}
          </span>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-muted">
          {selectedItems.length === 0
            ? "Centang minimal satu produk untuk melanjutkan ke checkout."
            : `${
                summary.hasSeserahan
                  ? "Pesanan seserahan wajib mengisi tanggal pengembalian saat checkout (denda kerusakan Rp50.000/unit). "
                  : ""
              }${
                summary.hasDigital
                  ? "Undangan digital memiliki masa aktif hosting maksimal 1 tahun."
                  : ""
              }`}
        </p>

        <div className="mt-5 space-y-2.5">
          {selectedItems.length === 0 ? (
            <button type="button" disabled className="button-primary w-full">
              Pilih minimal 1 produk
            </button>
          ) : (
            <Link href={checkoutHref} className="button-primary w-full">
              Lanjut ke Checkout ({selectedItems.length})
            </Link>
          )}
          <Link href="/produk" className="button-secondary w-full">
            Tambah Produk Lain
          </Link>
        </div>
      </aside>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Hapus dari keranjang?"
        description={`Produk "${removeTarget?.product.name || ""}" akan dikeluarkan dari keranjang Anda.`}
        confirmLabel="Ya, hapus"
        destructive
        pending={isPending}
        onConfirm={confirmRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
