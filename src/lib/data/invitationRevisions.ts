import "server-only";
import type { PaymentAnalyticsInput } from "@/lib/domain/analytics";
import {
  deriveOverallOrderStatus,
  extractOrderServiceLifecycles,
  summarizeOrderRevisionFees,
  type OrderRevisionFeeSummary,
} from "@/lib/domain/orders";
import type { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { InvitationRevision, InvitationRevisionStatus, OrderStatus } from "@/types/database";

export function isMissingRevisionsTableError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  const code = (err.code || "").toUpperCase();
  const msg = (err.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("invitation_revisions") &&
      (msg.includes("does not exist") || msg.includes("could not find"))
  );
}

export interface AdminInvitationRevisionRow extends InvitationRevision {
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  order_status: string;
  live_url: string;
  free_revisions_used: number;
  paid_revisions_used: number;
}

export interface RevisionInvoicePaymentRow extends PaymentAnalyticsInput {
  orderId: string;
  parentOrderNumber: string;
  revisionId: string;
  revisionNumber: number;
  is_demo: boolean;
  isRevisionInvoice: true;
}

function normalizeRevisionRecord(raw: Record<string, unknown>): InvitationRevision {
  return {
    id: String(raw.id),
    order_id: String(raw.order_id),
    user_id: String(raw.user_id),
    revision_number: Math.max(1, Number(raw.revision_number || 1)),
    is_paid_extra: Boolean(raw.is_paid_extra),
    fee_amount: Math.max(0, Number(raw.fee_amount || 0)),
    invoice_number: raw.invoice_number ? String(raw.invoice_number) : null,
    request_note: String(raw.request_note || ""),
    admin_note: raw.admin_note ? String(raw.admin_note) : null,
    status: String(raw.status || "requested") as InvitationRevisionStatus,
    invoice_sent_at: raw.invoice_sent_at ? String(raw.invoice_sent_at) : null,
    paid_at: raw.paid_at ? String(raw.paid_at) : null,
    completed_at: raw.completed_at ? String(raw.completed_at) : null,
    created_at: String(raw.created_at || new Date().toISOString()),
    updated_at: String(raw.updated_at || new Date().toISOString()),
  };
}

export async function listOrderInvitationRevisions(orderId: string): Promise<{
  revisions: InvitationRevision[];
  missingTable: boolean;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invitation_revisions")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingRevisionsTableError(error)) {
      return { revisions: [], missingTable: true };
    }
    return { revisions: [], missingTable: false };
  }

  return {
    revisions: (data ?? []).map((row) =>
      normalizeRevisionRecord(row as Record<string, unknown>)
    ),
    missingTable: false,
  };
}

export async function listAllAdminInvitationRevisions(): Promise<{
  revisions: AdminInvitationRevisionRow[];
  missingTable: boolean;
  loadError: boolean;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invitation_revisions")
    .select(
      "*, order:orders(id, order_number, customer_name, customer_phone, customer_email, order_status, order_items(product_type_snapshot, custom_details))"
    )
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingRevisionsTableError(error)) {
      return { revisions: [], missingTable: true, loadError: false };
    }
    return { revisions: [], missingTable: false, loadError: true };
  }

  const revisions: AdminInvitationRevisionRow[] = (data ?? []).map((row) => {
    const base = normalizeRevisionRecord(row as Record<string, unknown>);
    const ord = Array.isArray(row.order) ? row.order[0] : row.order;
    const items = Array.isArray(ord?.order_items) ? ord.order_items : [];

    let liveUrl = "";
    let freeUsed = 0;
    let paidUsed = 0;

    for (const item of items) {
      if (item.product_type_snapshot !== "undangan_digital") continue;
      const details =
        item.custom_details && typeof item.custom_details === "object"
          ? (item.custom_details as Record<string, unknown>)
          : {};
      if (!liveUrl && typeof details.link_undangan_jadi === "string") {
        liveUrl = details.link_undangan_jadi.trim();
      }
      const parsedFree = Number(details.revisi_terpakai);
      if (Number.isFinite(parsedFree) && parsedFree > freeUsed) {
        freeUsed = Math.round(parsedFree);
      }
      const parsedPaid = Number(details.revisi_berbayar_terpakai);
      if (Number.isFinite(parsedPaid) && parsedPaid > paidUsed) {
        paidUsed = Math.round(parsedPaid);
      }
    }

    return {
      ...base,
      order_number: ord?.order_number ? String(ord.order_number) : "-",
      customer_name: ord?.customer_name ? String(ord.customer_name) : "Pembeli",
      customer_phone: ord?.customer_phone ? String(ord.customer_phone) : "",
      customer_email: ord?.customer_email ? String(ord.customer_email) : "",
      order_status: ord?.order_status ? String(ord.order_status) : "in_progress",
      live_url: liveUrl,
      free_revisions_used: freeUsed,
      paid_revisions_used: paidUsed,
    };
  });

  return { revisions, missingTable: false, loadError: false };
}

export async function listPaidExtraRevisionInvoices(): Promise<{
  invoices: RevisionInvoicePaymentRow[];
  missingTable: boolean;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invitation_revisions")
    .select(
      "id, order_id, revision_number, fee_amount, invoice_number, status, invoice_sent_at, paid_at, created_at, order:orders(id, order_number, customer_name, order_status)"
    )
    .eq("is_paid_extra", true)
    .in("status", ["invoice_sent", "paid", "completed"])
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingRevisionsTableError(error)) {
      return { invoices: [], missingTable: true };
    }
    return { invoices: [], missingTable: false };
  }

  const invoices: RevisionInvoicePaymentRow[] = (data ?? []).map((row) => {
    const ord = Array.isArray(row.order) ? row.order[0] : row.order;
    const isSettled = row.status === "paid" || row.status === "completed";
    const invNum = row.invoice_number
      ? String(row.invoice_number)
      : `REV-${String(row.id).slice(0, 6).toUpperCase()}`;

    return {
      id: `rev-${String(row.id)}`,
      orderId: ord?.id ? String(ord.id) : String(row.order_id),
      parentOrderNumber: ord?.order_number ? String(ord.order_number) : "",
      revisionId: String(row.id),
      revisionNumber: Math.max(1, Number(row.revision_number || 4)),
      amount: Math.max(0, Number(row.fee_amount || 0)),
      payment_status: isSettled ? "paid_demo" : "unpaid",
      is_demo: true,
      isRevisionInvoice: true,
      orderStatus: ord?.order_status ? String(ord.order_status) : null,
      created_at: String(row.invoice_sent_at || row.created_at),
      paid_at: row.paid_at ? String(row.paid_at) : null,
      orderNumber: invNum,
      customerName: ord?.customer_name ? String(ord.customer_name) : "Pembeli",
      method: "QRIS · Revisi",
    };
  });

  return { invoices, missingTable: false };
}

export async function listRevisionFeeSummaryByOrderIds(
  orderIds?: string[]
): Promise<Map<string, OrderRevisionFeeSummary>> {
  const result = new Map<string, OrderRevisionFeeSummary>();
  if (orderIds && orderIds.length === 0) return result;

  const supabase = await createClient();
  let query = supabase
    .from("invitation_revisions")
    .select("order_id, is_paid_extra, fee_amount, status")
    .eq("is_paid_extra", true)
    .in("status", ["invoice_sent", "paid", "completed"]);

  if (orderIds && orderIds.length > 0) {
    query = query.in("order_id", orderIds);
  }

  const { data, error } = await query;
  if (error || !Array.isArray(data)) {
    return result;
  }

  const grouped = new Map<
    string,
    { is_paid_extra?: boolean | null; fee_amount?: number | string | null; status?: string | null }[]
  >();
  for (const row of data) {
    if (!row.order_id) continue;
    const key = String(row.order_id);
    const list = grouped.get(key) ?? [];
    list.push(row);
    grouped.set(key, list);
  }

  for (const [orderId, rows] of grouped.entries()) {
    result.set(orderId, summarizeOrderRevisionFees(rows));
  }

  return result;
}

export async function restoreOrderAfterRevisionCancel(
  db: ReturnType<typeof createAdminClient>,
  order: {
    id: string;
    order_status: string;
    updated_at?: string | null;
    order_items?:
      | {
          id: string;
          product_type_snapshot?: string | null;
          custom_details?: unknown;
        }[]
      | null;
  }
): Promise<void> {
  const items = Array.isArray(order.order_items) ? order.order_items : [];
  const lifecycles = extractOrderServiceLifecycles(
    order.order_status as OrderStatus,
    items.map((it) => ({
      product_type_snapshot: it.product_type_snapshot,
      custom_details:
        it.custom_details && typeof it.custom_details === "object"
          ? (it.custom_details as Record<string, string | number | boolean | null>)
          : null,
    })),
    order.updated_at
  );
  const nowIso = new Date().toISOString();
  let hasLink = false;

  for (const item of items) {
    const prevDetails =
      item.custom_details && typeof item.custom_details === "object"
        ? { ...(item.custom_details as Record<string, string | number | boolean | null>) }
        : {};

    if (item.product_type_snapshot !== "undangan_digital") {
      if (!prevDetails.service_status && lifecycles.seserahan) {
        prevDetails.service_status = lifecycles.seserahan.status;
        await db.from("order_items").update({ custom_details: prevDetails }).eq("id", item.id);
      }
      continue;
    }

    delete prevDetails.permintaan_revisi_user;
    delete prevDetails.waktu_permintaan_revisi;
    if (
      typeof prevDetails.link_undangan_jadi === "string" &&
      prevDetails.link_undangan_jadi.trim()
    ) {
      hasLink = true;
      prevDetails.service_status = "ready";
      prevDetails.service_ready_at = nowIso;
    } else {
      prevDetails.service_status = "in_progress";
      delete prevDetails.service_ready_at;
    }
    await db.from("order_items").update({ custom_details: prevDetails }).eq("id", item.id);
  }

  const nextDigitalStatus: OrderStatus = hasLink ? "ready" : "in_progress";
  const nextStatuses: OrderStatus[] = [nextDigitalStatus];
  if (lifecycles.seserahan) nextStatuses.push(lifecycles.seserahan.status);
  await db
    .from("orders")
    .update({ order_status: deriveOverallOrderStatus(nextStatuses) })
    .eq("id", order.id);
}
