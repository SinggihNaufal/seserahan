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
    .select("id, order_number, user_id, order_status")
    .eq("order_number", orderNumber)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!order) {
    return {
      status: "error",
      message: "Pesanan tidak ditemukan atau bukan milik akun Anda.",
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

  const { error: payError } = await admin
    .from("payments")
    .update({ payment_status: "paid_demo", is_demo: true, paid_at: paidAt })
    .eq("id", payment.id)
    .eq("payment_status", "unpaid");

  if (payError) {
    return {
      status: "error",
      message: "Gagal memperbarui status pembayaran. Silakan coba kembali.",
    };
  }

  await admin
    .from("orders")
    .update({ order_status: "confirmed" })
    .eq("id", order.id)
    .eq("order_status", "pending_payment");

  revalidatePath(`/pembayaran/${orderNumber}`);
  revalidatePath(`/akun/pesanan/${orderNumber}`);
  revalidatePath("/akun/pesanan");
  revalidatePath("/akun");
  revalidatePath("/admin");
  revalidatePath("/admin/pesanan");
  revalidatePath("/admin/pembayaran");

  return {
    status: "success",
    message: "Pembayaran telah dikonfirmasi. Pesanan Anda sedang kami siapkan.",
  };
}
