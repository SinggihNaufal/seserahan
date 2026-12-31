"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import {
  deriveOverallOrderStatus,
  extractOrderDetailSummary,
  extractOrderServiceLifecycles,
} from "@/lib/domain/orders";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validators/schemas";
import type { OrderItem, OrderStatus, ProductType } from "@/types/database";

export interface ProfileActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

export async function updateProfileAction(
  _prev: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const { user } = await requireUser("/akun/profil");
  const parsed = profileSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone") || "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Periksa kembali data profil Anda.",
    };
  }

  const supabase = await createClient();
  // Role is intentionally omitted here and guarded by DB trigger/RLS.
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
    })
    .eq("id", user.id);

  if (error) {
    return {
      status: "error",
      message: "Profil belum berhasil disimpan. Silakan coba kembali.",
    };
  }

  revalidatePath("/akun");
  revalidatePath("/akun/profil");
  revalidatePath("/admin", "layout");
  revalidatePath("/admin/profil");
  revalidatePath("/admin/pengguna");
  revalidatePath("/admin/log-aktivitas");
  return {
    status: "success",
    message: "Perubahan profil telah disimpan.",
  };
}

export async function submitInvitationRevisionRequestAction(
  _prev: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const orderNumber = String(formData.get("orderNumber") || "").trim();
  const note = String(formData.get("revisionNote") || "").trim();

  if (!orderNumber) {
    return { status: "error", message: "Nomor pesanan tidak valid." };
  }
  if (note.length < 5) {
    return {
      status: "error",
      message: "Tuliskan detail revisi minimal 5 karakter agar admin mudah memprosesnya.",
    };
  }
  if (note.length > 1000) {
    return { status: "error", message: "Catatan revisi maksimal 1.000 karakter." };
  }

  const { user } = await requireUser(`/akun/pesanan/${encodeURIComponent(orderNumber)}`);
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number, user_id, order_items(*)")
    .eq("order_number", orderNumber)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!order) {
    return { status: "error", message: "Pesanan tidak ditemukan." };
  }

  const items = (Array.isArray(order.order_items) ? order.order_items : []) as OrderItem[];
  const detail = extractOrderDetailSummary(items);
  if (!detail.hasDigital || !detail.invitationDelivery.liveUrl) {
    return {
      status: "error",
      message: "Revisi dapat diajukan setelah admin mengirimkan link website undangan jadi.",
    };
  }

  if (detail.invitationDelivery.revisionsUsed >= detail.invitationDelivery.revisionQuota) {
    return {
      status: "error",
      message: "Kuota revisi sesuai paket sudah habis. Hubungi WhatsApp studio untuk bantuan.",
    };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      status: "error",
      message: "Pengiriman revisi membutuhkan konfigurasi server (SUPABASE_SERVICE_ROLE_KEY).",
    };
  }

  const admin = createAdminClient();
  const digitalItems = items.filter((it) => it.product_type_snapshot === "undangan_digital");
  const requestedAt = new Date().toISOString();

  for (const item of digitalItems) {
    const nextDetails: Record<string, string | number | boolean | null> = {
      ...(item.custom_details ?? {}),
      permintaan_revisi_user: note,
      waktu_permintaan_revisi: requestedAt,
    };
    const { data: updatedRows, error } = await admin
      .from("order_items")
      .update({ custom_details: nextDetails })
      .eq("id", item.id)
      .select("id");

    if (error || !updatedRows || updatedRows.length === 0) {
      return {
        status: "error",
        message: "Permintaan revisi gagal dikirim. Silakan coba kembali.",
      };
    }
  }

  revalidatePath(`/akun/pesanan/${encodeURIComponent(order.order_number)}`);
  revalidatePath(`/admin/pesanan/${order.id}`);
  return {
    status: "success",
    message: "Permintaan revisi berhasil dikirim ke admin.",
  };
}

export async function confirmOrderCompletedAction(
  orderNumber: string,
  serviceType?: ProductType
): Promise<ProfileActionState> {
  const cleanNumber = String(orderNumber || "").trim();
  if (!cleanNumber) {
    return { status: "error", message: "Nomor pesanan tidak valid." };
  }

  const { user } = await requireUser(`/akun/pesanan/${encodeURIComponent(cleanNumber)}`);
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number, user_id, order_status, updated_at, order_items(id, product_type_snapshot, custom_details)")
    .eq("order_number", cleanNumber)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!order) {
    return { status: "error", message: "Pesanan tidak ditemukan." };
  }

  const items = Array.isArray(order.order_items) ? order.order_items : [];
  const lifecycles = extractOrderServiceLifecycles(
    order.order_status as OrderStatus,
    items,
    order.updated_at
  );
  const presentServices = (["seserahan", "undangan_digital"] as const).filter(
    (svc) => lifecycles[svc] !== null
  );
  const targetServices = serviceType
    ? presentServices.filter((svc) => svc === serviceType && lifecycles[svc]?.status === "ready")
    : presentServices.filter((svc) => lifecycles[svc]?.status === "ready");

  if (targetServices.length === 0) {
    return {
      status: "error",
      message: "Tombol konfirmasi selesai tersedia setelah admin menandai layanan tersebut selesai.",
    };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      status: "error",
      message: "Konfirmasi pesanan membutuhkan SUPABASE_SERVICE_ROLE_KEY di .env.local.",
    };
  }

  const admin = createAdminClient();
  const targetSet = new Set(targetServices);
  const nowIso = new Date().toISOString();

  const nextStatuses = presentServices.map((svc) =>
    targetSet.has(svc) ? ("completed" as OrderStatus) : lifecycles[svc]!.status
  );
  const overallStatus = deriveOverallOrderStatus(nextStatuses);

  for (const item of items) {
    const svc: ProductType =
      item.product_type_snapshot === "undangan_digital" ? "undangan_digital" : "seserahan";
    const prevDetails =
      item.custom_details && typeof item.custom_details === "object"
        ? { ...(item.custom_details as Record<string, string | number | boolean | null>) }
        : {};
    const isTarget = targetSet.has(svc);
    const shouldStampSibling = !isTarget && !prevDetails.service_status;

    if (!isTarget && !shouldStampSibling) continue;

    if (isTarget) {
      prevDetails.service_status = "completed";
      prevDetails.service_completed_by = "customer";
      prevDetails.service_completed_at = nowIso;
      if (overallStatus === "completed") {
        prevDetails.completed_by = "customer";
        prevDetails.completed_at = nowIso;
      }
    } else if (lifecycles[svc]) {
      prevDetails.service_status = lifecycles[svc]!.status;
    }

    const { data: updatedRows, error } = await admin
      .from("order_items")
      .update({ custom_details: prevDetails })
      .eq("id", item.id)
      .select("id");

    if (error || !updatedRows || updatedRows.length === 0) {
      return {
        status: "error",
        message: "Status pesanan belum dapat diselesaikan. Silakan muat ulang halaman.",
      };
    }
  }

  const { error: orderErr } = await admin
    .from("orders")
    .update({ order_status: overallStatus })
    .eq("id", order.id);

  if (orderErr) {
    return {
      status: "error",
      message: "Status pesanan belum dapat diselesaikan. Silakan muat ulang halaman.",
    };
  }

  revalidatePath("/akun/pesanan");
  revalidatePath(`/akun/pesanan/${encodeURIComponent(order.order_number)}`);
  revalidatePath("/keranjang");
  revalidatePath("/admin");
  revalidatePath("/admin/pesanan");
  revalidatePath(`/admin/pesanan/${order.id}`);

  const label =
    serviceType === "undangan_digital"
      ? "Layanan Undangan Digital"
      : serviceType === "seserahan"
        ? "Layanan Hias & Sewa Seserahan"
        : "Pesanan Anda";
  return {
    status: "success",
    message: `Terima kasih! ${label} telah ditandai selesai.`,
  };
}
