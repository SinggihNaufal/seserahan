import {
  getOrderStatusLabel,
  PAYMENT_STATUS_LABELS,
  RETURN_STATUS_LABELS,
  type DigitalDeliveryStatus,
  type OrderServiceScope,
} from "@/lib/domain/orders";
import type { OrderStatus, PaymentStatus, ReturnStatus } from "@/types/database";

const ORDER_TONES: Record<OrderStatus, string> = {
  pending_payment: "bg-warning-bg text-warning-ink",
  payment_submitted: "bg-warning-bg text-warning-ink",
  confirmed: "bg-success-bg text-success-ink",
  in_progress: "bg-surface-subtle text-charcoal",
  ready: "bg-success-bg text-success-ink",
  completed: "bg-success-bg text-success-ink",
  cancelled: "bg-danger-bg text-danger-ink",
};

const PAYMENT_TONES: Record<PaymentStatus, string> = {
  unpaid: "bg-warning-bg text-warning-ink",
  paid_demo: "bg-success-bg text-success-ink",
  submitted_for_review: "bg-warning-bg text-warning-ink",
  paid_manual: "bg-success-bg text-success-ink",
  failed: "bg-danger-bg text-danger-ink",
  expired: "bg-danger-bg text-danger-ink",
  refunded: "bg-surface-subtle text-charcoal",
};

const RETURN_TONES: Record<ReturnStatus, string> = {
  not_applicable: "bg-surface-subtle text-muted",
  scheduled: "bg-warning-bg text-warning-ink",
  rented: "bg-surface-subtle text-charcoal",
  returned: "bg-success-bg text-success-ink",
  late: "bg-danger-bg text-danger-ink",
  damaged: "bg-danger-bg text-danger-ink",
};

export function OrderStatusBadge({
  status,
  scope,
}: {
  status: OrderStatus;
  scope?: OrderServiceScope;
}) {
  return (
    <span className={`status-badge ${ORDER_TONES[status]}`}>
      {getOrderStatusLabel(status, scope)}
    </span>
  );
}

export function ReturnStatusBadge({ status }: { status: ReturnStatus }) {
  return (
    <span className={`status-badge ${RETURN_TONES[status]}`}>
      {RETURN_STATUS_LABELS[status]}
    </span>
  );
}

export function DigitalDeliveryBadge({
  status,
}: {
  status: DigitalDeliveryStatus;
}) {
  const toneClass =
    status.tone === "success"
      ? "bg-success-bg text-success-ink"
      : "bg-warning-bg text-warning-ink";
  return <span className={`status-badge ${toneClass}`}>{status.label}</span>;
}

export function PaymentStatusBadge({
  status,
}: {
  status: PaymentStatus;
  isDemo?: boolean;
}) {
  return (
    <span className={`status-badge ${PAYMENT_TONES[status]}`}>
      {PAYMENT_STATUS_LABELS[status]}
    </span>
  );
}
