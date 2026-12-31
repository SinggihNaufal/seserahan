"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  simulateQrisPaymentAction,
  type DemoPaymentState,
} from "@/app/(protected)/pembayaran/actions";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/OrderStatusBadge";
import { WeddingDivider } from "@/components/ui/BotanicalAccent";
import { formatRupiah } from "@/lib/domain/orders";
import type { OrderStatus, PaymentStatus } from "@/types/database";

const initialState: DemoPaymentState = { status: "idle" };

interface QrisDemoPanelProps {
  orderNumber: string;
  amount: number;
  qrSvg: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  demoEnabled: boolean;
}

export function QrisDemoPanel({
  orderNumber,
  amount,
  qrSvg,
  orderStatus,
  paymentStatus,
  demoEnabled,
}: QrisDemoPanelProps) {
  const [state, formAction, pending] = useActionState(simulateQrisPaymentAction, initialState);
  const isCancelled = orderStatus === "cancelled";
  const isPaid =
    paymentStatus === "paid_demo" ||
    paymentStatus === "paid_manual" ||
    state.status === "success";
  const effectiveOrderStatus = state.status === "success" ? "confirmed" : orderStatus;
  const effectivePaymentStatus = state.status === "success" ? "paid_demo" : paymentStatus;

  return (
    <div className="mx-auto max-w-lg rounded-[22px] border border-border bg-paper p-6 sm:p-9">
      <div className="text-center">
        <p className="eyebrow">Pembayaran QRIS</p>
        <h1 className="editorial-heading mt-3 text-3xl sm:text-4xl">
          {isCancelled
            ? "Pesanan Dibatalkan"
            : isPaid
              ? "Pembayaran Berhasil"
              : "Selesaikan Pembayaran"}
        </h1>
        <p className="mt-2 text-sm text-muted">No. Pesanan: {orderNumber}</p>
        <p className="mt-3 text-3xl font-semibold text-charcoal">{formatRupiah(amount)}</p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <OrderStatusBadge status={effectiveOrderStatus} />
          <PaymentStatusBadge status={effectivePaymentStatus} />
        </div>
      </div>

      <WeddingDivider className="my-6" />

      {isCancelled ? (
        <div
          role="status"
          className="rounded-[18px] border border-danger bg-danger-bg p-5 text-center text-sm leading-relaxed text-danger-ink"
        >
          Pesanan ini telah dibatalkan dan tidak perlu dibayar.
        </div>
      ) : !isPaid ? (
        <div className="rounded-[18px] border border-border bg-ivory p-5 text-center">
          <div className="mx-auto w-56 max-w-full overflow-hidden rounded-2xl border border-border bg-paper p-3">
            <div
              className="[&_svg]:h-auto [&_svg]:w-full"
              aria-label="Kode QRIS pembayaran"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          </div>

          <p className="mt-4 text-sm leading-relaxed text-muted">
            Pindai kode QRIS dengan aplikasi e-wallet atau mobile banking Anda, lalu tekan tombol
            konfirmasi di bawah.
          </p>
        </div>
      ) : (
        <div
          role="status"
          className="rounded-[18px] border border-success bg-success-bg p-5 text-center text-sm leading-relaxed text-success-ink"
        >
          {state.message || "Pembayaran telah dikonfirmasi. Pesanan Anda sedang kami siapkan."}
        </div>
      )}

      {state.status === "error" && state.message ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
        >
          {state.message}
        </div>
      ) : null}

      <div className="mt-6 space-y-3">
        {!isCancelled && !isPaid && demoEnabled && paymentStatus === "unpaid" ? (
          <form action={formAction}>
            <input type="hidden" name="orderNumber" value={orderNumber} />
            <button type="submit" disabled={pending} className="button-primary w-full">
              {pending ? "Memproses konfirmasi..." : "Konfirmasi Pembayaran"}
            </button>
          </form>
        ) : null}

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Link
            href={`/akun/pesanan/${encodeURIComponent(orderNumber)}`}
            className="button-secondary flex-1"
          >
            Detail Pesanan
          </Link>
          <Link href="/akun/pesanan" className="button-secondary flex-1">
            Daftar Pesanan
          </Link>
        </div>
      </div>
    </div>
  );
}
