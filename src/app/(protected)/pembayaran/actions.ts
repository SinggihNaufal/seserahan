"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isDemoPaymentEnabled } from "@/lib/supabase/env";

export interface DemoPaymentState {
  status: "idle" | "success" | "error";
  message?: string;
}

export async function simulateQrisPaymentAction(
  _prev: DemoPaymentState,
  formData: FormData
): Promise<DemoPaymentState> {
  if (!isDemoPaymentEnabled()) {
    return {
      status: "error",
      message: "Konfirmasi pembayaran otomatis sedang dinonaktifkan.",
    };
  }

  const orderNumber = String(formData.get("orderNumber") || "").trim();
  if (!orderNumber) {
    return { status: "error", message: "Nomor pesanan tidak valid." };
  }

  const { user } = await requireUser(`/pembayaran/${orderNumber}`);
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number, user_id, order_status, order_items(id, product_type_snapshot, custom_details)")
    .eq("order_number", orderNumber)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!order) {
    return {
      status: "error",
      message: "Pesanan tidak ditemukan atau bukan milik akun Anda.",
    };
  }

  if (order.order_status === "cancelled") {
    return {
      status: "error",
      message: "Pesanan ini sudah dibatalkan sehingga tidak dapat dibayar.",
    };
  }

  const { data: payment } = await supabase
    .from("payments")
    .select("id, payment_status, is_demo")
    .eq("order_id", order.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!payment) {
    return { status: "error", message: "Data pembayaran belum tersedia." };
  }

  if (payment.payment_status === "paid_demo") {
    return {
      status: "success",
      message: "Pembayaran telah tercatat lunas sebelumnya.",
    };
  }

  if (payment.payment_status !== "unpaid" || !payment.is_demo) {
    return {
      status: "error",
      message: "Status pembayaran saat ini tidak dapat diubah.",
    };
  }

  // Server-only write after strict ownership and demo-mode checks above.
  const admin = createAdminClient();
  const paidAt = new Date().toISOString();

  const { error: payError, data: updatedPayments } = await admin
    .from("payments")
    .update({ payment_status: "paid_demo", is_demo: true, paid_at: paidAt })
    .eq("id", payment.id)
    .eq("payment_status", "unpaid")
    .select("id");

  if (payError || !updatedPayments || updatedPayments.length === 0) {
    return {
      status: "error",
      message: "Pembayaran sudah diproses sebelumnya atau gagal diperbarui. Muat ulang halaman.",
    };
  }

  await admin
    .from("orders")
    .update({ order_status: "confirmed" })
    .eq("id", order.id)
    .in("order_status", ["pending_payment", "payment_submitted"]);

  const items = Array.isArray(order.order_items) ? order.order_items : [];
  for (const item of items) {
    const prevDetails =
      item.custom_details && typeof item.custom_details === "object"
        ? { ...(item.custom_details as Record<string, string | number | boolean | null>) }
        : {};
    if (
      prevDetails.service_status === "pending_payment" ||
      prevDetails.service_status === "payment_submitted"
    ) {
      prevDetails.service_status = "confirmed";
      await admin
        .from("order_items")
        .update({ custom_details: prevDetails })
        .eq("id", item.id);
    }
  }

  revalidatePath(`/pembayaran/${encodeURIComponent(orderNumber)}`);
  revalidatePath(`/akun/pesanan/${encodeURIComponent(orderNumber)}`);
  revalidatePath("/akun/pesanan");
  revalidatePath("/akun");
  revalidatePath("/keranjang");
  revalidatePath("/admin");
  revalidatePath("/admin/pesanan");
  revalidatePath(`/admin/pesanan/${order.id}`);
  revalidatePath("/admin/pembayaran");

  return {
    status: "success",
    message: "Pembayaran telah dikonfirmasi. Pesanan Anda sedang kami siapkan.",
  };
}

export async function simulateRevisionQrisPaymentAction(
  _prev: DemoPaymentState,
  formData: FormData
): Promise<DemoPaymentState> {
  if (!isDemoPaymentEnabled()) {
    return {
      status: "error",
      message: "Konfirmasi pembayaran otomatis sedang dinonaktifkan.",
    };
  }

  const invoiceNumber = String(formData.get("invoiceNumber") || "").trim();
  if (!invoiceNumber) {
    return { status: "error", message: "Nomor invoice revisi tidak valid." };
  }

  const { user } = await requireUser(`/pembayaran/revisi/${encodeURIComponent(invoiceNumber)}`);
  const supabase = await createClient();

  const { data: revision } = await supabase
    .from("invitation_revisions")
    .select(
      "id, order_id, user_id, invoice_number, status, order:orders(id, order_number, order_status)"
    )
    .eq("invoice_number", invoiceNumber)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!revision) {
    return {
      status: "error",
      message: "Invoice revisi tidak ditemukan atau bukan milik akun Anda.",
    };
  }

  const ord = Array.isArray(revision.order) ? revision.order[0] : revision.order;
  if (!ord || ord.order_status === "cancelled" || ord.order_status === "completed") {
    return {
      status: "error",
      message: "Pesanan terkait sudah selesai atau dibatalkan.",
    };
  }

  if (revision.status === "paid" || revision.status === "completed") {
    return {
      status: "success",
      message: "Pembayaran invoice revisi sudah tercatat lunas.",
    };
  }

  if (revision.status !== "invoice_sent") {
    return {
      status: "error",
      message: "Invoice revisi ini belum siap dibayar atau sudah dibatalkan.",
    };
  }

  const admin = createAdminClient();
  const paidAt = new Date().toISOString();

  const { error, data: updatedRevisions } = await admin
    .from("invitation_revisions")
    .update({ status: "paid", paid_at: paidAt })
    .eq("id", revision.id)
    .eq("status", "invoice_sent")
    .select("id");

  if (error || !updatedRevisions || updatedRevisions.length === 0) {
    return {
      status: "error",
      message:
        "Invoice revisi sudah dibayar, dibatalkan, atau gagal diperbarui. Muat ulang halaman.",
    };
  }

  const orderNumber = String(ord.order_number || "");
  revalidatePath(`/pembayaran/revisi/${encodeURIComponent(invoiceNumber)}`);
  if (orderNumber) {
    revalidatePath(`/akun/pesanan/${encodeURIComponent(orderNumber)}`);
  }
  revalidatePath("/akun/pesanan");
  revalidatePath("/admin");
  revalidatePath("/admin/revisi");
  revalidatePath(`/admin/pesanan/${revision.order_id}`);
  revalidatePath("/admin/pembayaran");

  return {
    status: "success",
    message: "Pembayaran invoice revisi berhasil. Admin segera memproses revisi undangan Anda.",
  };
}
