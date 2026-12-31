"use client";

import { useActionState } from "react";
import { createOrderAction, type CheckoutActionState } from "@/app/(protected)/checkout/actions";
import { formatRupiah } from "@/lib/domain/orders";
import type { ProductVariant, ProductWithRelations } from "@/types/database";

const initialState: CheckoutActionState = { status: "idle" };

interface CheckoutFormProps {
  product: ProductWithRelations;
  selectedVariant: ProductVariant | null;
  quantity: number;
  defaultName: string;
  defaultPhone: string;
  email: string;
}

export function CheckoutForm({
  product,
  selectedVariant,
  quantity,
  defaultName,
  defaultPhone,
  email,
}: CheckoutFormProps) {
  const [state, formAction, pending] = useActionState(createOrderAction, initialState);
  const isInvitation = product.product_type === "undangan_digital";
  const unitPrice = selectedVariant ? Number(selectedVariant.price) : Number(product.base_price);
  const effectiveQty = isInvitation ? 1 : quantity;
  const total = unitPrice * effectiveQty;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-start">
      <form
        action={formAction}
        noValidate
        className="space-y-6 rounded-[18px] border border-border bg-paper p-5 sm:p-7"
      >
        <input type="hidden" name="productId" value={product.id} />
        <input type="hidden" name="productSlug" value={product.slug} />
        <input type="hidden" name="productType" value={product.product_type} />
        <input type="hidden" name="variantId" value={selectedVariant?.id || ""} />
        <input type="hidden" name="quantity" value={effectiveQty} />

        <div>
          <h2 className="editorial-heading text-2xl">Data Pemesan</h2>
          <p className="mt-1 text-sm text-muted">
            Informasi ini digunakan untuk konfirmasi pesanan dan riwayat akun Anda.
          </p>
        </div>

        {state.status === "error" && state.message ? (
          <div
            role="alert"
            className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
          >
            {state.message}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="customerName" className="mb-1.5 block text-sm font-medium text-charcoal">
              Nama pemesan
            </label>
            <input
              id="customerName"
              name="customerName"
              type="text"
              defaultValue={defaultName}
              autoComplete="name"
              placeholder="Nama lengkap Anda"
              className="form-field"
              required
            />
            {state.fieldErrors?.customerName ? (
              <p className="mt-1.5 text-sm text-danger-ink">{state.fieldErrors.customerName}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="customerPhone"
              className="mb-1.5 block text-sm font-medium text-charcoal"
            >
              Nomor WhatsApp aktif
            </label>
            <input
              id="customerPhone"
              name="customerPhone"
              type="tel"
              inputMode="tel"
              defaultValue={defaultPhone}
              autoComplete="tel"
              placeholder="08xxxxxxxxxx"
              className="form-field"
              required
            />
            {state.fieldErrors?.customerPhone ? (
              <p className="mt-1.5 text-sm text-danger-ink">{state.fieldErrors.customerPhone}</p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="customerEmail" className="mb-1.5 block text-sm font-medium text-charcoal">
            Email akun
          </label>
          <input
            id="customerEmail"
            type="email"
            value={email}
            disabled
            className="form-field"
          />
        </div>

        <div className="border-t border-border pt-6">
          <h2 className="editorial-heading text-2xl">
            {isInvitation ? "Kebutuhan Acara Undangan" : "Kebutuhan Paket Seserahan"}
          </h2>

          <div className="mt-4 space-y-4">
            {isInvitation ? (
              <>
                <div>
                  <label
                    htmlFor="coupleNames"
                    className="mb-1.5 block text-sm font-medium text-charcoal"
                  >
                    Nama pasangan
                  </label>
                  <input
                    id="coupleNames"
                    name="coupleNames"
                    type="text"
                    placeholder="Contoh: Nama Mempelai 1 & Nama Mempelai 2"
                    className="form-field"
                    required
                  />
                  {state.fieldErrors?.coupleNames ? (
                    <p className="mt-1.5 text-sm text-danger-ink">
                      {state.fieldErrors.coupleNames}
                    </p>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="eventDate"
                      className="mb-1.5 block text-sm font-medium text-charcoal"
                    >
                      Tanggal acara
                    </label>
                    <input
                      id="eventDate"
                      name="eventDate"
                      type="date"
                      className="form-field"
                      required
                    />
                    {state.fieldErrors?.eventDate ? (
                      <p className="mt-1.5 text-sm text-danger-ink">
                        {state.fieldErrors.eventDate}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <label
                      htmlFor="eventLocation"
                      className="mb-1.5 block text-sm font-medium text-charcoal"
                    >
                      Kota / lokasi acara <span className="font-normal text-muted">(opsional)</span>
                    </label>
                    <input
                      id="eventLocation"
                      name="eventLocation"
                      type="text"
                      placeholder="Nama gedung atau kota"
                      className="form-field"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="eventDate"
                      className="mb-1.5 block text-sm font-medium text-charcoal"
                    >
                      Tanggal kebutuhan <span className="font-normal text-muted">(opsional)</span>
                    </label>
                    <input id="eventDate" name="eventDate" type="date" className="form-field" />
                  </div>
                  <div>
                    <label
                      htmlFor="colorPreference"
                      className="mb-1.5 block text-sm font-medium text-charcoal"
                    >
                      Preferensi warna pita / dekor
                    </label>
                    <input
                      id="colorPreference"
                      name="colorPreference"
                      type="text"
                      placeholder="Contoh: ivory dan sage lembut"
                      className="form-field"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="shippingAddress"
                    className="mb-1.5 block text-sm font-medium text-charcoal"
                  >
                    Alamat pengantaran / rencana pengambilan
                  </label>
                  <textarea
                    id="shippingAddress"
                    name="shippingAddress"
                    rows={3}
                    placeholder="Tulis alamat lengkap atau catatan ambil di studio"
                    className="form-field"
                    required
                  />
                  {state.fieldErrors?.shippingAddress ? (
                    <p className="mt-1.5 text-sm text-danger-ink">
                      {state.fieldErrors.shippingAddress}
                    </p>
                  ) : null}
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="customerNote"
                className="mb-1.5 block text-sm font-medium text-charcoal"
              >
                Catatan tambahan <span className="font-normal text-muted">(opsional)</span>
              </label>
              <textarea
                id="customerNote"
                name="customerNote"
                rows={3}
                placeholder="Tulis permintaan khusus atau jadwal konsultasi"
                className="form-field"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-ivory px-4 py-3 text-sm leading-relaxed text-muted">
          Setelah menekan tombol di bawah, Anda akan diarahkan ke halaman pembayaran QRIS.
        </div>

        <button type="submit" disabled={pending} className="button-primary w-full">
          {pending ? "Membuat pesanan..." : "Buat Pesanan"}
        </button>
      </form>

      <aside className="rounded-[18px] border border-border bg-paper p-5 sm:p-6 lg:sticky lg:top-24">
        <h2 className="editorial-heading text-2xl">Ringkasan Pesanan</h2>
        <div className="mt-4 space-y-3 border-b border-border pb-4 text-sm">
          <div>
            <p className="font-semibold text-charcoal">{product.name}</p>
            <p className="text-muted">
              {selectedVariant ? selectedVariant.name : "Paket Standar"}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Harga satuan</span>
            <span className="font-medium text-charcoal">{formatRupiah(unitPrice)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Jumlah</span>
            <span className="font-medium text-charcoal">{effectiveQty}</span>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-charcoal">Total</span>
          <span className="text-xl font-semibold text-charcoal">{formatRupiah(total)}</span>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Total dihitung ulang di server berdasarkan data produk dan varian aktif saat transaksi
          dibuat.
        </p>
      </aside>
    </div>
  );
}
