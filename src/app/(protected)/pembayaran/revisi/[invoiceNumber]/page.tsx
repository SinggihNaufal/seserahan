import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { RevisionQrisPanel } from "@/components/payment/RevisionQrisPanel";
import { requireUser } from "@/lib/auth/guards";
import { buildDemoQrisPayload } from "@/lib/domain/orders";
import { isDemoPaymentEnabled } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { InvitationRevisionStatus } from "@/types/database";

export const metadata: Metadata = {
  title: "Pembayaran Invoice Revisi",
};

export const dynamic = "force-dynamic";

export default async function RevisionPaymentPage({
  params,
}: {
  params: Promise<{ invoiceNumber: string }>;
}) {
  const { invoiceNumber } = await params;
  const decoded = decodeURIComponent(invoiceNumber);
  const { user } = await requireUser(`/pembayaran/revisi/${encodeURIComponent(decoded)}`);

  const supabase = await createClient();
  const { data: revision } = await supabase
    .from("invitation_revisions")
    .select(
      "id, order_id, revision_number, fee_amount, invoice_number, request_note, admin_note, status, order:orders(order_number, order_status)"
    )
    .eq("invoice_number", decoded)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!revision || !revision.invoice_number) {
    notFound();
  }

  const ord = Array.isArray(revision.order) ? revision.order[0] : revision.order;
  if (!ord) {
    notFound();
  }

  const amount = Number(revision.fee_amount || 0);
  const qrPayload = buildDemoQrisPayload(revision.invoice_number, amount);
  const qrSvg = await QRCode.toString(qrPayload, {
    type: "svg",
    margin: 2,
    width: 220,
    color: { dark: "#292B27", light: "#FFFEFA" },
  });

  return (
    <div className="page-container py-10 lg:py-16">
      <RevisionQrisPanel
        invoiceNumber={revision.invoice_number}
        orderNumber={String(ord.order_number)}
        revisionNumber={Number(revision.revision_number || 4)}
        amount={amount}
        qrSvg={qrSvg}
        status={revision.status as InvitationRevisionStatus}
        orderStatus={String(ord.order_status || "in_progress")}
        requestNote={String(revision.request_note || "")}
        adminNote={revision.admin_note ? String(revision.admin_note) : null}
        demoEnabled={isDemoPaymentEnabled()}
      />
    </div>
  );
}
