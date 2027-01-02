"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  simulateRevisionQrisPaymentAction,
  type DemoPaymentState,
} from "@/app/(protected)/pembayaran/actions";
import { WeddingDivider } from "@/components/ui/BotanicalAccent";
import { formatRupiah, getInvitationRevisionStatusMeta } from "@/lib/domain/orders";
import type { InvitationRevisionStatus } from "@/types/database";

const initialState: DemoPaymentState = { status: "idle" };

interface RevisionQrisPanelProps {
  invoiceNumber: string;
  orderNumber: string;
  revisionNumber: number;
  amount: number;
  qrSvg: string;
  status: InvitationRevisionStatus;
  orderStatus: string;
  requestNote: string;
  adminNote: string | null;
  demoEnabled: boolean;
}

export function RevisionQrisPanel({
  invoiceNumber,
  orderNumber,
  revisionNumber,
  amount,
  qrSvg,
  status,
  orderStatus,
  requestNote,
  adminNote,
  demoEnabled,
}: RevisionQrisPanelProps) {
  const [state, formAction, pending] = useActionState(
    simulateRevisionQrisPaymentAction,
    initialState
  );

  const effectiveStatus: InvitationRevisionStatus =
    state.status === "success" ? "paid" : status;
  const isPaid = effectiveStatus === "paid" || effectiveStatus === "completed";
  const isCancelled =
    effectiveStatus === "cancelled" ||
    (!isPaid && (orderStatus === "cancelled" || orderStatus === "completed"));
  const meta = getInvitationRevisionStatusMeta(effectiveStatus, true);
  const badgeClass =
    meta.tone === "success"
      ? "bg-success-bg text-success-ink"
      : meta.tone === "danger"
        ? "bg-danger-bg text-danger-ink"
        : "bg-warning-bg text-warning-ink";

  return (
    <div className="mx-auto max-w-lg rounded-[22px] border border-border bg-paper p-6 sm:p-9">
      <div className="text-center">
        <p className="eyebrow">Invoice Revisi Undangan Digital</p>
        <h1 className="editorial-heading mt-3 text-3xl sm:text-4xl">
          {isCancelled
            ? "Invoice Ditutup"
            : isPaid
              ? "Invoice Lunas"
              : "Bayar Revisi Tambahan"}
        </h1>
        <p className="mt-2 text-sm text-muted">
          Invoice: <strong className="text-charcoal">{invoiceNumber}</strong>
        </p>
        <p className="mt-0.5 text-xs text-muted">
          Pesanan {orderNumber} · Revisi ke-{revisionNumber}
        </p>
        <p className="mt-3 text-3xl font-semibold tabular-nums text-charcoal">
          {formatRupiah(amount)}
        </p>

        <div className="mt-4 flex justify-center">
          <span className={`status-badge ${badgeClass}`}>{meta.label}</span>
        </div>
      </div>

      <WeddingDivider className="my-6" />

      <div className="mb-5 space-y-2 rounded-xl bg-ivory p-4 text-sm">
        <div>
          <p className="text-xs text-muted">Catatan revisi Anda</p>
          <p className="mt-0.5 whitespace-pre-line break-words text-charcoal">{requestNote}</p>
        </div>
        {adminNote ? (
          <div className="border-t border-border pt-2">
            <p className="text-xs text-muted">Catatan admin</p>
            <p className="mt-0.5 whitespace-pre-line break-words text-charcoal">{adminNote}</p>
          </div>
        ) : null}
      </div>

      {isCancelled ? (
        <div
          role="status"
          className="rounded-[18px] border border-danger bg-danger-bg p-5 text-center text-sm leading-relaxed text-danger-ink"
        >
          Invoice revisi ini sudah dibatalkan atau pesanan telah ditutup.
        </div>
      ) : !isPaid && effectiveStatus === "invoice_sent" ? (
        <div className="rounded-[18px] border border-border bg-ivory p-5 text-center">
          <div className="mx-auto w-56 max-w-full overflow-hidden rounded-2xl border border-border bg-paper p-3">
            <div
              role="img"
              className="[&_svg]:h-auto [&_svg]:w-full"
              aria-label="Kode QRIS pembayaran invoice revisi"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            {demoEnabled
              ? "Pindai kode QRIS dengan aplikasi e-wallet atau mobile banking Anda, lalu tekan tombol konfirmasi di bawah agar admin segera mengerjakan revisi."
              : "Pindai kode QRIS dengan aplikasi e-wallet atau mobile banking Anda. Setelah berhasil dibayar, admin akan mengonfirmasi dan mulai mengerjakan revisi Anda."}
          </p>
        </div>
      ) : isPaid ? (
        <div
          role="status"
          className="rounded-[18px] border border-success bg-success-bg p-5 text-center text-sm leading-relaxed text-success-ink"
        >
          {state.message ||
            "Pembayaran invoice revisi telah dikonfirmasi. Admin segera mengerjakan perubahan undangan Anda."}
        </div>
      ) : (
        <p className="rounded-xl bg-ivory p-4 text-center text-sm text-muted">
          Invoice belum diterbitkan oleh admin.
        </p>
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
        {!isCancelled && !isPaid && demoEnabled && effectiveStatus === "invoice_sent" ? (
          <form action={formAction}>
            <input type="hidden" name="invoiceNumber" value={invoiceNumber} />
            <button type="submit" disabled={pending} className="button-primary w-full">
              {pending ? "Memproses konfirmasi..." : "Konfirmasi Pembayaran QRIS"}
            </button>
          </form>
        ) : null}

        <Link
          href={`/akun/pesanan/${encodeURIComponent(orderNumber)}`}
          className="button-secondary w-full"
        >
          Kembali ke Detail Pesanan
        </Link>
      </div>
    </div>
  );
}
