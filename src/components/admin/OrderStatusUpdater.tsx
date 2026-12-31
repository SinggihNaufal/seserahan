"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateOrderStatusAction } from "@/app/admin/actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { OrderStatusBadge } from "@/components/ui/OrderStatusBadge";
import { useToast } from "@/components/ui/Toast";
import {
  formatDateId,
  getOrderAutoCompleteInfo,
  getOrderStatusLabel,
  type OrderServiceLifecycles,
  type ServiceLifecycleState,
} from "@/lib/domain/orders";
import type { OrderStatus, ProductType, ReturnStatus } from "@/types/database";

const COMPLETED_BY_LABELS: Record<string, string> = {
  customer: "Dikonfirmasi oleh pembeli",
  auto_3_days: "Selesai otomatis setelah 3 hari",
  admin: "Diselesaikan oleh admin",
};

const SERVICE_COPY: Record<
  ProductType,
  {
    heading: string;
    startButton: string;
    startTitle: string;
    startTarget: string;
    readyButton: string;
    readyTitle: string;
    readyTarget: string;
  }
> = {
  undangan_digital: {
    heading: "Undangan Digital",
    startButton: "Mulai Pembuatan Undangan",
    startTitle: "Mulai Pembuatan Undangan?",
    startTarget: "Pembuatan & Revisi",
    readyButton: "Link Final Siap (Tunggu Pembeli)",
    readyTitle: "Tandai Link Final Siap?",
    readyTarget: "Link Jadi · Konfirmasi Pembeli",
  },
  seserahan: {
    heading: "Hias dan Sewa Seserahan",
    startButton: "Mulai Hias di Lokasi",
    startTitle: "Mulai Hias di Lokasi?",
    startTarget: "Hias di Lokasi",
    readyButton: "Selesai Hias & Sewa (Tunggu Pembeli)",
    readyTitle: "Tandai Hias dan Sewa Selesai?",
    readyTarget: "Menunggu Konfirmasi Pembeli",
  },
};

export function OrderStatusUpdater({
  orderId,
  orderNumber,
  orderStatus,
  lifecycles,
  hasLiveUrl = false,
  returnStatus = "not_applicable",
}: {
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  lifecycles: OrderServiceLifecycles;
  hasLiveUrl?: boolean;
  returnStatus?: ReturnStatus;
}) {
  const router = useRouter();
  const [confirmTarget, setConfirmTarget] = useState<{
    status: OrderStatus;
    serviceType?: ProductType;
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  const { pushToast } = useToast();

  function submitStatus() {
    if (!confirmTarget) return;
    const nextStatus = confirmTarget.status;
    const serviceType = confirmTarget.serviceType;
    startTransition(async () => {
      const result = await updateOrderStatusAction(orderId, nextStatus, serviceType);
      pushToast(
        result.message || "Status diperbarui.",
        result.status === "success" ? "success" : "error"
      );
      setConfirmTarget(null);
      if (result.status === "success") {
        router.refresh();
      }
    });
  }

  const awaitingPayment =
    orderStatus === "pending_payment" || orderStatus === "payment_submitted";

  const services: { type: ProductType; state: ServiceLifecycleState }[] = [];
  if (lifecycles.undangan_digital) {
    services.push({ type: "undangan_digital", state: lifecycles.undangan_digital });
  }
  if (lifecycles.seserahan) {
    services.push({ type: "seserahan", state: lifecycles.seserahan });
  }

  return (
    <div className="space-y-4">
      {awaitingPayment ? (
        <div className="space-y-3">
          <div className="rounded-xl bg-ivory px-4 py-3">
            <p className="text-[11px] font-medium text-muted uppercase">Status Pembayaran</p>
            <p className="mt-0.5 font-semibold text-charcoal">
              {getOrderStatusLabel(orderStatus)}
            </p>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              setConfirmTarget({
                status: "confirmed",
                title: "Konfirmasi Pembayaran?",
                description: `Tandai pembayaran pesanan ${orderNumber} sudah diterima dan lanjutkan ke proses setiap layanan?`,
                confirmLabel: "Ya, Konfirmasi",
              })
            }
            className="button-primary w-full"
          >
            Konfirmasi Pembayaran
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              setConfirmTarget({
                status: "cancelled",
                title: "Batalkan Pesanan?",
                description: `Batalkan pesanan ${orderNumber}? Tindakan ini tidak dapat dikembalikan.`,
                confirmLabel: "Ya, Batalkan",
                destructive: true,
              })
            }
            className="button-secondary w-full text-danger-ink"
          >
            Batalkan Pesanan
          </button>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {services.map(({ type, state }) => {
            const copy = SERVICE_COPY[type];
            const autoInfo = getOrderAutoCompleteInfo(state.status, state.readyAt);
            const warningMessage =
              type === "undangan_digital" && state.status === "in_progress" && !hasLiveUrl
                ? "Link website undangan belum dikirim di tab Link Undangan."
                : type === "seserahan" &&
                    state.status === "in_progress" &&
                    returnStatus !== "returned" &&
                    returnStatus !== "not_applicable"
                  ? "Properti seserahan belum ditandai kembali di tab Hias & Sewa."
                  : null;

            return (
              <section key={type} className="space-y-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold tracking-[0.1em] text-deep-sage uppercase">
                    {copy.heading}
                  </p>
                  <OrderStatusBadge status={state.status} scope={type} />
                </div>

                {state.status === "confirmed" ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        setConfirmTarget({
                          status: "in_progress",
                          serviceType: type,
                          title: copy.startTitle,
                          description: `Ubah status ${copy.heading} pada ${orderNumber} menjadi "${copy.startTarget}".`,
                          confirmLabel: "Ya, Mulai Proses",
                        })
                      }
                      className="button-primary w-full"
                    >
                      {copy.startButton}
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        setConfirmTarget({
                          status: "cancelled",
                          serviceType: type,
                          title: `Batalkan ${copy.heading}?`,
                          description: `Batalkan layanan ${copy.heading} pada pesanan ${orderNumber}? Tindakan ini tidak dapat dikembalikan.`,
                          confirmLabel: "Ya, Batalkan",
                          destructive: true,
                        })
                      }
                      className="button-secondary w-full text-xs text-danger-ink"
                    >
                      Batalkan {copy.heading}
                    </button>
                  </div>
                ) : null}

                {state.status === "in_progress" ? (
                  <div className="space-y-2.5">
                    {warningMessage ? (
                      <p className="rounded-xl border border-warning bg-warning-bg px-3.5 py-2.5 text-xs text-warning-ink">
                        {warningMessage}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        setConfirmTarget({
                          status: "ready",
                          serviceType: type,
                          title: copy.readyTitle,
                          description: `Status ${copy.heading} pada ${orderNumber} akan masuk ke tahap "${copy.readyTarget}". Pembeli dapat mengklik selesai, atau otomatis selesai dalam 3 hari.`,
                          confirmLabel: "Ya, Tandai Selesai",
                        })
                      }
                      className="button-primary w-full"
                    >
                      {copy.readyButton}
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        setConfirmTarget({
                          status: "cancelled",
                          serviceType: type,
                          title: `Batalkan ${copy.heading}?`,
                          description: `Batalkan layanan ${copy.heading} pada pesanan ${orderNumber}? Tindakan ini tidak dapat dikembalikan.`,
                          confirmLabel: "Ya, Batalkan",
                          destructive: true,
                        })
                      }
                      className="button-secondary w-full text-xs text-danger-ink"
                    >
                      Batalkan {copy.heading}
                    </button>
                  </div>
                ) : null}

                {state.status === "ready" ? (
                  <div className="space-y-2.5">
                    <div className="rounded-xl bg-ivory px-3.5 py-2.5 text-xs leading-relaxed text-muted">
                      {autoInfo ? (
                        <>
                          Otomatis selesai pada{" "}
                          <strong className="text-charcoal">
                            {formatDateId(autoInfo.deadlineIso, true)}
                          </strong>{" "}
                          ({autoInfo.remainingLabel}).
                        </>
                      ) : (
                        "Otomatis selesai 3 hari setelah admin menandai layanan selesai."
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        setConfirmTarget({
                          status: "completed",
                          serviceType: type,
                          title: `Selesaikan ${copy.heading} Sekarang?`,
                          description: `Tutup layanan ${copy.heading} pada ${orderNumber} sebagai Selesai tanpa menunggu konfirmasi pembeli atau batas 3 hari?`,
                          confirmLabel: "Ya, Selesaikan",
                        })
                      }
                      className="button-secondary w-full text-xs"
                    >
                      Selesaikan Manual
                    </button>
                  </div>
                ) : null}

                {state.status === "completed" ? (
                  <p className="rounded-xl bg-success-bg px-3.5 py-2.5 text-xs font-medium text-success-ink">
                    Selesai
                    {state.completedBy && COMPLETED_BY_LABELS[state.completedBy]
                      ? ` (${COMPLETED_BY_LABELS[state.completedBy]})`
                      : ""}
                    .
                  </p>
                ) : null}

                {state.status === "cancelled" ? (
                  <p className="rounded-xl bg-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger-ink">
                    Layanan ini telah dibatalkan.
                  </p>
                ) : null}
              </section>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget?.title || ""}
        description={confirmTarget?.description || ""}
        confirmLabel={confirmTarget?.confirmLabel || "Ya, Lanjutkan"}
        destructive={confirmTarget?.destructive}
        pending={pending}
        onConfirm={submitStatus}
        onCancel={() => {
          if (!pending) setConfirmTarget(null);
        }}
      />
    </div>
  );
}
