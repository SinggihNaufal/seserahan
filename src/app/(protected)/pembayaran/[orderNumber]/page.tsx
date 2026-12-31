import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { QrisDemoPanel } from "@/components/payment/QrisDemoPanel";
import { requireUser } from "@/lib/auth/guards";
import { buildDemoQrisPayload } from "@/lib/domain/orders";
import { isDemoPaymentEnabled } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus, PaymentStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Pembayaran QRIS",
};

export const dynamic = "force-dynamic";

export default async function DemoPaymentPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const decoded = decodeURIComponent(orderNumber);
  const { user } = await requireUser(`/pembayaran/${decoded}`);

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number, total, order_status, payments(id, payment_status, is_demo, amount)")
    .eq("order_number", decoded)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!order) {
    notFound();
  }

  const payment = Array.isArray(order.payments) ? order.payments[0] : null;
  const qrPayload = buildDemoQrisPayload(order.order_number, Number(order.total));
  const qrSvg = await QRCode.toString(qrPayload, {
    type: "svg",
    margin: 2,
    width: 220,
    color: { dark: "#292B27", light: "#FFFEFA" },
  });

  return (
    <div className="page-container py-10 lg:py-16">
      <QrisDemoPanel
        orderNumber={order.order_number}
        amount={Number(order.total)}
        qrSvg={qrSvg}
        orderStatus={order.order_status as OrderStatus}
        paymentStatus={(payment?.payment_status ?? "unpaid") as PaymentStatus}
        demoEnabled={isDemoPaymentEnabled()}
      />
    </div>
  );
}
