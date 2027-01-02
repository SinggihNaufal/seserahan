"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import {
  deriveOverallOrderStatus,
  EXTRA_REVISION_FEE,
  extractOrderDetailSummary,
  extractOrderServiceLifecycles,
  MAX_FREE_REVISIONS,
} from "@/lib/domain/orders";
import {
  isMissingRevisionsTableError,
  restoreOrderAfterRevisionCancel,
} from "@/lib/data/invitationRevisions";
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
    .select("id, order_number, user_id, order_status, updated_at, order_items(*)")
    .eq("order_number", orderNumber)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!order) {
    return { status: "error", message: "Pesanan tidak ditemukan." };
  }

  const items = (Array.isArray(order.order_items) ? order.order_items : []) as OrderItem[];
  const detail = extractOrderDetailSummary(items);
  const lifecycles = extractOrderServiceLifecycles(
    order.order_status as OrderStatus,
    items,
    order.updated_at
  );
  if (
    lifecycles.undangan_digital?.status === "completed" ||
    lifecycles.undangan_digital?.status === "cancelled"
  ) {
    return {
      status: "error",
      message: "Pesanan undangan digital sudah selesai sehingga tidak dapat mengajukan revisi lagi.",
    };
  }
  if (!detail.hasDigital || !detail.invitationDelivery.liveUrl) {
    return {
      status: "error",
      message: "Revisi dapat diajukan setelah admin mengirimkan link website undangan jadi.",
    };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      status: "error",
      message: "Pengiriman revisi membutuhkan konfigurasi server (SUPABASE_SERVICE_ROLE_KEY).",
    };
  }

  const isPaidExtra = detail.invitationDelivery.revisionsUsed >= MAX_FREE_REVISIONS;
  const confirmPaidExtra = String(formData.get("confirmPaidExtra") || "") === "yes";

  if (isPaidExtra && !confirmPaidExtra) {
    return {
      status: "error",
      message:
        "Kuota 3 kali revisi gratis sudah terpakai. Konfirmasi terlebih dahulu biaya tambahan Rp25.000 per revisi untuk mengajukan revisi berbayar.",
    };
  }

  const admin = createAdminClient();
  const requestedAt = new Date().toISOString();

  const existingRevRes = await admin
    .from("invitation_revisions")
    .select("id, status, is_paid_extra, revision_number")
    .eq("order_id", order.id)
    .order("created_at", { ascending: false });

  const missingRevisionsTable = isMissingRevisionsTableError(existingRevRes.error);

  if (isPaidExtra && missingRevisionsTable) {
    return {
      status: "error",
      message:
        "Tabel revisi berbayar belum tersedia di database. Jalankan migrasi SQL 0012_invitation_revisions.sql di Supabase terlebih dahulu.",
    };
  }

  const existingRevisions = missingRevisionsTable ? [] : (existingRevRes.data ?? []);
  const openRevision = existingRevisions.find(
    (r) => r.status === "requested" || r.status === "invoice_sent" || r.status === "paid"
  );

  if (isPaidExtra) {
    if (openRevision) {
      return {
        status: "error",
        message:
          openRevision.status === "invoice_sent"
            ? "Masih ada invoice revisi yang menunggu pembayaran QRIS. Selesaikan atau batalkan terlebih dahulu."
            : "Masih ada pengajuan revisi yang sedang diproses oleh admin.",
      };
    }

    const nextRevisionNumber = Math.max(
      MAX_FREE_REVISIONS + 1,
      detail.invitationDelivery.revisionsUsed +
        detail.invitationDelivery.paidRevisionsUsed +
        1,
      existingRevisions.reduce((m, r) => Math.max(m, Number(r.revision_number || 0)), 0) + 1
    );

    const { error: revInsertErr } = await admin.from("invitation_revisions").insert({
      order_id: order.id,
      user_id: user.id,
      revision_number: nextRevisionNumber,
      is_paid_extra: true,
      fee_amount: EXTRA_REVISION_FEE,
      request_note: note,
      status: "requested",
    });

    if (revInsertErr) {
      return {
        status: "error",
        message:
          revInsertErr.code === "23505"
            ? "Masih ada pengajuan revisi yang sedang diproses oleh admin."
            : "Pengajuan revisi tambahan gagal disimpan. Silakan coba kembali.",
      };
    }
  } else if (!missingRevisionsTable) {
    if (openRevision) {
      if (!openRevision.is_paid_extra && openRevision.status === "requested") {
        const { error: revUpdateErr } = await admin
          .from("invitation_revisions")
          .update({ request_note: note })
          .eq("id", openRevision.id)
          .eq("status", "requested");
        if (revUpdateErr) {
          return {
            status: "error",
            message: "Catatan revisi gagal diperbarui. Silakan coba kembali.",
          };
        }
      } else {
        return {
          status: "error",
          message: "Masih ada pengajuan revisi yang sedang diproses oleh admin.",
        };
      }
    } else {
      const nextRevisionNumber = Math.min(
        MAX_FREE_REVISIONS,
        detail.invitationDelivery.revisionsUsed + 1
      );
      const { error: revInsertErr } = await admin.from("invitation_revisions").insert({
        order_id: order.id,
        user_id: user.id,
        revision_number: nextRevisionNumber,
        is_paid_extra: false,
        fee_amount: 0,
        request_note: note,
        status: "requested",
      });
      if (revInsertErr) {
        return {
          status: "error",
          message:
            revInsertErr.code === "23505"
              ? "Masih ada pengajuan revisi yang sedang diproses oleh admin."
              : "Permintaan revisi gagal disimpan. Silakan coba kembali.",
        };
      }
    }
  }

  const digitalItems = items.filter((it) => it.product_type_snapshot === "undangan_digital");
  const seserahanItems = items.filter((it) => it.product_type_snapshot !== "undangan_digital");

  for (const item of digitalItems) {
    const nextDetails: Record<string, string | number | boolean | null> = {
      ...(item.custom_details ?? {}),
      permintaan_revisi_user: note,
      waktu_permintaan_revisi: requestedAt,
      service_status: "in_progress",
    };
    delete nextDetails.service_ready_at;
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

  for (const item of seserahanItems) {
    const prevDetails: Record<string, string | number | boolean | null> = {
      ...(item.custom_details ?? {}),
    };
    if (!prevDetails.service_status && lifecycles.seserahan) {
      prevDetails.service_status = lifecycles.seserahan.status;
      await admin.from("order_items").update({ custom_details: prevDetails }).eq("id", item.id);
    }
  }

  const nextStatuses: OrderStatus[] = ["in_progress"];
  if (lifecycles.seserahan) nextStatuses.push(lifecycles.seserahan.status);
  await admin
    .from("orders")
    .update({ order_status: deriveOverallOrderStatus(nextStatuses) })
    .eq("id", order.id);

  revalidatePath("/akun/pesanan");
  revalidatePath(`/akun/pesanan/${encodeURIComponent(order.order_number)}`);
  revalidatePath("/keranjang");
  revalidatePath("/admin");
  revalidatePath("/admin/revisi");
  revalidatePath("/admin/pesanan");
  revalidatePath(`/admin/pesanan/${order.id}`);
  return {
    status: "success",
    message: isPaidExtra
      ? "Pengajuan revisi tambahan terkirim ke admin. Admin akan mengirimkan invoice QRIS Rp25.000 sebelum pengerjaan dimulai."
      : "Permintaan revisi berhasil dikirim ke admin. Batas konfirmasi 3 hari dijeda sampai revisi selesai.",
  };
}

export async function cancelUserRevisionRequestAction(
  revisionId: string,
  orderNumber: string
): Promise<ProfileActionState> {
  const cleanNumber = String(orderNumber || "").trim();
  const cleanId = String(revisionId || "").trim();
  if (!cleanNumber || !cleanId) {
    return { status: "error", message: "Data pengajuan revisi tidak valid." };
  }

  const { user } = await requireUser(`/akun/pesanan/${encodeURIComponent(cleanNumber)}`);
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      status: "error",
      message: "Pembatalan revisi membutuhkan konfigurasi server (SUPABASE_SERVICE_ROLE_KEY).",
    };
  }

  const admin = createAdminClient();
  const { data: rev, error: revErr } = await admin
    .from("invitation_revisions")
    .select("id, order_id, user_id, status, invoice_number")
    .eq("id", cleanId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (revErr || !rev) {
    return { status: "error", message: "Pengajuan revisi tidak ditemukan." };
  }
  if (rev.status !== "requested" && rev.status !== "invoice_sent") {
    return {
      status: "error",
      message: "Pengajuan revisi yang sudah dibayar atau selesai tidak dapat dibatalkan.",
    };
  }

  const { data: order } = await admin
    .from("orders")
    .select("id, order_number, order_status, updated_at, order_items(id, product_type_snapshot, custom_details)")
    .eq("id", rev.order_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!order) {
    return { status: "error", message: "Pesanan tidak ditemukan." };
  }
  if (order.order_status === "completed" || order.order_status === "cancelled") {
    return {
      status: "error",
      message: "Pesanan sudah selesai atau dibatalkan sehingga pengajuan revisi tidak dapat diubah.",
    };
  }

  const { data: cancelledRows, error: cancelErr } = await admin
    .from("invitation_revisions")
    .update({ status: "cancelled" })
    .eq("id", rev.id)
    .in("status", ["requested", "invoice_sent"])
    .select("id");

  if (cancelErr || !cancelledRows || cancelledRows.length === 0) {
    return {
      status: "error",
      message: "Pengajuan revisi sudah dibayar, selesai, atau dibatalkan sebelumnya.",
    };
  }

  await restoreOrderAfterRevisionCancel(admin, order);

  revalidatePath("/akun/pesanan");
  revalidatePath(`/akun/pesanan/${encodeURIComponent(order.order_number)}`);
  if (rev.invoice_number) {
    revalidatePath(`/pembayaran/revisi/${encodeURIComponent(rev.invoice_number)}`);
  }
  revalidatePath("/admin");
  revalidatePath("/admin/revisi");
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/pesanan");
  revalidatePath(`/admin/pesanan/${order.id}`);

  return {
    status: "success",
    message: "Pengajuan revisi berhasil dibatalkan.",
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
    .select(
      "id, order_number, user_id, order_status, updated_at, order_items(id, product_type_snapshot, custom_details), payments(payment_status)"
    )
    .eq("order_number", cleanNumber)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!order) {
    return { status: "error", message: "Pesanan tidak ditemukan." };
  }

  const payment = Array.isArray(order.payments) ? order.payments[0] : null;
  if (!payment || payment.payment_status === "unpaid") {
    return {
      status: "error",
      message: "Selesaikan pembayaran terlebih dahulu sebelum mengonfirmasi pesanan.",
    };
  }

  const items = (Array.isArray(order.order_items) ? order.order_items : []) as Pick<
    OrderItem,
    "id" | "product_type_snapshot" | "custom_details"
  >[];
  const lifecycles = extractOrderServiceLifecycles(
    order.order_status as OrderStatus,
    items,
    order.updated_at
  );
  const hasDigitalLiveUrl = items.some(
    (it) =>
      it.product_type_snapshot === "undangan_digital" &&
      typeof it.custom_details?.link_undangan_jadi === "string" &&
      it.custom_details.link_undangan_jadi.trim().length > 0
  );
  const hasPendingRevision = items.some(
    (it) =>
      it.product_type_snapshot === "undangan_digital" &&
      typeof it.custom_details?.permintaan_revisi_user === "string" &&
      it.custom_details.permintaan_revisi_user.trim().length > 0
  );
  const canConfirmService = (svc: ProductType) => {
    const st = lifecycles[svc]?.status;
    if (st === "ready") return true;
    // Allow legacy digital orders whose link was already sent without an active revision request.
    if (
      svc === "undangan_digital" &&
      st === "in_progress" &&
      hasDigitalLiveUrl &&
      !hasPendingRevision
    ) {
      return true;
    }
    return false;
  };
  const presentServices = (["seserahan", "undangan_digital"] as const).filter(
    (svc) => lifecycles[svc] !== null
  );
  const targetServices = serviceType
    ? presentServices.filter((svc) => svc === serviceType && canConfirmService(svc))
    : presentServices.filter((svc) => canConfirmService(svc));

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
  if (targetSet.has("undangan_digital")) {
    const paidRevCheck = await admin
      .from("invitation_revisions")
      .select("id")
      .eq("order_id", order.id)
      .eq("status", "paid")
      .limit(1);
    if (
      !isMissingRevisionsTableError(paidRevCheck.error) &&
      Array.isArray(paidRevCheck.data) &&
      paidRevCheck.data.length > 0
    ) {
      return {
        status: "error",
        message:
          "Revisi tambahan yang sudah Anda bayar sedang dikerjakan admin. Tunggu hingga revisi selesai sebelum menutup pesanan.",
      };
    }
  }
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
      if (svc === "undangan_digital") {
        delete prevDetails.permintaan_revisi_user;
        delete prevDetails.waktu_permintaan_revisi;
      }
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

  if (targetSet.has("undangan_digital")) {
    await admin
      .from("invitation_revisions")
      .update({ status: "cancelled" })
      .eq("order_id", order.id)
      .in("status", ["requested", "invoice_sent"]);
  }

  revalidatePath("/akun/pesanan");
  revalidatePath(`/akun/pesanan/${encodeURIComponent(order.order_number)}`);
  revalidatePath("/keranjang");
  revalidatePath("/admin");
  revalidatePath("/admin/revisi");
  revalidatePath("/admin/pesanan");
  revalidatePath(`/admin/pesanan/${order.id}`);

  const label =
    serviceType === "undangan_digital"
      ? "Layanan Undangan Digital"
      : serviceType === "seserahan"
        ? "Layanan Hias dan Sewa Seserahan"
        : "Pesanan Anda";
  return {
    status: "success",
    message: `Terima kasih! ${label} telah ditandai selesai.`,
  };
}
