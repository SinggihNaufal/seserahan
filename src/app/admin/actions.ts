"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminCatalogFilters } from "@/lib/data/filters";
import {
  isMissingRevisionsTableError,
  restoreOrderAfterRevisionCancel,
} from "@/lib/data/invitationRevisions";
import {
  resolveCatalogFilter,
  serializeProductDescription,
} from "@/lib/domain/catalogFilters";
import {
  canTransitionOrderStatus,
  deriveOverallOrderStatus,
  EXTRA_REVISION_FEE,
  extractOrderServiceLifecycles,
  MAX_FREE_REVISIONS,
  MAX_PRODUCT_IMAGES,
  normalizeInvitationLiveUrl,
  normalizeProductImages,
  slugify,
  validateRentalDates,
} from "@/lib/domain/orders";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  adminReturnUpdateSchema,
  ALLOWED_IMAGE_MIME,
  MAX_IMAGE_SIZE_BYTES,
  orderStatusUpdateSchema,
  productSchema,
} from "@/lib/validators/schemas";
import type { OrderStatus } from "@/types/database";

export interface AdminActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

async function logAdminAction(
  adminId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  metadata: Record<string, unknown> = {}
) {
  const supabase = await createClient();
  await supabase.from("admin_logs").insert({
    admin_id: adminId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
  });
}

export async function saveProductAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/produk");
  const id = String(formData.get("id") || "").trim() || undefined;
  const rawName = String(formData.get("name") || "");
  const rawSlug = String(formData.get("slug") || "") || slugify(rawName);
  const rawVariants = String(formData.get("variantsJson") || "[]");

  let variantsInput: unknown[] = [];
  try {
    const parsedJson = JSON.parse(rawVariants);
    if (Array.isArray(parsedJson)) variantsInput = parsedJson;
  } catch {
    return { status: "error", message: "Format daftar paket/varian tidak valid." };
  }

  const parsed = productSchema.safeParse({
    id,
    categoryId: formData.get("categoryId"),
    name: rawName,
    slug: rawSlug,
    shortDescription: formData.get("shortDescription"),
    description: formData.get("description"),
    termsConditions: formData.get("termsConditions") || "",
    previewUrl: formData.get("previewUrl") || "",
    basePrice: formData.get("basePrice"),
    coverImage: formData.get("coverImage") || "",
    productType: formData.get("productType"),
    isActive: formData.get("isActive") === "on",
    isFeatured: formData.get("isFeatured") === "on",
    variants: variantsInput,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Periksa kembali data produk.",
    };
  }

  const supabase = await createClient();

  let galleryUrls: string[] = [];
  const rawGalleryJson = String(formData.get("galleryImagesJson") || "").trim();
  if (rawGalleryJson) {
    try {
      const parsedGallery = JSON.parse(rawGalleryJson);
      if (Array.isArray(parsedGallery)) {
        galleryUrls = normalizeProductImages(parsedGallery, MAX_PRODUCT_IMAGES);
      }
    } catch {
      galleryUrls = [];
    }
  }
  if (galleryUrls.length === 0 && parsed.data.coverImage) {
    galleryUrls = normalizeProductImages([parsed.data.coverImage], MAX_PRODUCT_IMAGES);
  }

  const uploadedFiles = formData
    .getAll("galleryFiles")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);
  const legacySingle = formData.get("coverFile");
  if (uploadedFiles.length === 0 && legacySingle instanceof File && legacySingle.size > 0) {
    uploadedFiles.push(legacySingle);
  }

  if (galleryUrls.length + uploadedFiles.length > MAX_PRODUCT_IMAGES) {
    return {
      status: "error",
      message: `Maksimal ${MAX_PRODUCT_IMAGES} foto per produk. Kurangi pilihan foto terlebih dahulu.`,
    };
  }

  for (let idx = 0; idx < uploadedFiles.length; idx += 1) {
    const file = uploadedFiles[idx];
    if (!ALLOWED_IMAGE_MIME.includes(file.type as (typeof ALLOWED_IMAGE_MIME)[number])) {
      return {
        status: "error",
        message: "Format gambar harus JPG, PNG, atau WebP.",
      };
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      return {
        status: "error",
        message: `Ukuran gambar "${file.name}" melebihi 5MB.`,
      };
    }

    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const storagePath = `products/${Date.now()}-${idx}-${slugify(parsed.data.slug)}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("product-images")
      .upload(storagePath, file, { contentType: file.type, upsert: false });

    if (uploadError) {
      return {
        status: "error",
        message: "Unggah gambar gagal. Periksa kebijakan bucket product-images.",
      };
    }

    const { data: publicData } = supabase.storage
      .from("product-images")
      .getPublicUrl(storagePath);
    galleryUrls.push(publicData.publicUrl);
  }

  const finalImages = normalizeProductImages(galleryUrls, MAX_PRODUCT_IMAGES);
  const coverImage = finalImages[0] || "";

  const activeFilters = await getAdminCatalogFilters();
  const rawFilterTags = formData.get("filterTagsJson");
  let explicitFilterTags: string[] | null = null;
  if (typeof rawFilterTags === "string" && rawFilterTags.trim().length > 0) {
    try {
      const parsedTags = JSON.parse(rawFilterTags);
      if (Array.isArray(parsedTags)) {
        explicitFilterTags = parsedTags
          .map(
            (t) =>
              resolveCatalogFilter(parsed.data.productType, String(t), activeFilters)
                ?.key ?? ""
          )
          .filter(Boolean);
      }
    } catch {
      explicitFilterTags = null;
    }
  }

  const productPayload: Record<string, unknown> = {
    category_id: parsed.data.categoryId,
    name: parsed.data.name,
    slug: parsed.data.slug,
    short_description: parsed.data.shortDescription,
    description: serializeProductDescription(
      parsed.data.description,
      parsed.data.productType,
      explicitFilterTags,
      activeFilters
    ),
    terms_conditions: parsed.data.termsConditions,
    preview_url:
      parsed.data.productType === "undangan_digital"
        ? parsed.data.previewUrl || `/undangan/${parsed.data.slug}`
        : "",
    base_price: parsed.data.basePrice,
    cover_image: coverImage,
    product_type: parsed.data.productType,
    is_active: parsed.data.isActive,
    is_featured: parsed.data.isFeatured,
  };

  let savedId = parsed.data.id;
  let previousSlug: string | null = null;
  const isNewProduct = !savedId;

  if (savedId) {
    const { data: existingProd } = await supabase
      .from("products")
      .select("slug")
      .eq("id", savedId)
      .maybeSingle();
    previousSlug = existingProd?.slug ?? null;

    let { error } = await supabase
      .from("products")
      .update(productPayload)
      .eq("id", savedId);

    // Retry without optional migration columns if 0004/0005 have not been executed yet.
    for (let attempt = 0; attempt < 2 && error; attempt += 1) {
      const msg = error.message.toLowerCase();
      let stripped = false;
      if (msg.includes("preview_url") && "preview_url" in productPayload) {
        delete productPayload.preview_url;
        stripped = true;
      }
      if (msg.includes("terms_conditions") && "terms_conditions" in productPayload) {
        delete productPayload.terms_conditions;
        stripped = true;
      }
      if (!stripped) break;
      ({ error } = await supabase.from("products").update(productPayload).eq("id", savedId));
    }

    if (error) {
      return {
        status: "error",
        message: "Produk gagal diperbarui. Pastikan slug tidak bentrok dengan produk lain.",
      };
    }

    await logAdminAction(user.id, "update_product", "product", savedId, {
      name: parsed.data.name,
      slug: parsed.data.slug,
    });
  } else {
    let { data, error } = await supabase
      .from("products")
      .insert(productPayload)
      .select("id")
      .single();

    for (let attempt = 0; attempt < 2 && error; attempt += 1) {
      const msg = error.message.toLowerCase();
      let stripped = false;
      if (msg.includes("preview_url") && "preview_url" in productPayload) {
        delete productPayload.preview_url;
        stripped = true;
      }
      if (msg.includes("terms_conditions") && "terms_conditions" in productPayload) {
        delete productPayload.terms_conditions;
        stripped = true;
      }
      if (!stripped) break;
      ({ data, error } = await supabase
        .from("products")
        .insert(productPayload)
        .select("id")
        .single());
    }

    if (error || !data) {
      return {
        status: "error",
        message: "Produk baru gagal disimpan. Pastikan slug unik.",
      };
    }

    savedId = data.id;
    await logAdminAction(user.id, "create_product", "product", savedId ?? null, {
      name: parsed.data.name,
      slug: parsed.data.slug,
    });
  }

  if (savedId) {
    // Replace product_images in exact display order (0..MAX_PRODUCT_IMAGES-1).
    const { error: deleteImagesError } = await supabase
      .from("product_images")
      .delete()
      .eq("product_id", savedId);
    if (deleteImagesError) {
      return {
        status: "error",
        message: "Gagal memperbarui daftar foto produk. Silakan coba lagi.",
      };
    }
    if (finalImages.length > 0) {
      const { error: insertImagesError } = await supabase.from("product_images").insert(
        finalImages.map((url, sortOrder) => ({
          product_id: savedId,
          image_url: url,
          alt_text: `${parsed.data.name} - Foto ${sortOrder + 1}`,
          sort_order: sortOrder,
        }))
      );
      if (insertImagesError) {
        return {
          status: "error",
          message: "Sebagian foto produk gagal disimpan. Periksa kembali galeri produk lalu simpan ulang.",
        };
      }
    }

    const keepIds: string[] = [];
    for (const variant of parsed.data.variants) {
      if (variant.id) {
        keepIds.push(variant.id);
        const { error: varErr } = await supabase
          .from("product_variants")
          .update({
            name: variant.name,
            description: variant.description,
            price: variant.price,
            is_active: variant.isActive,
          })
          .eq("id", variant.id)
          .eq("product_id", savedId);
        if (varErr) {
          return {
            status: "error",
            message: `Varian "${variant.name}" gagal diperbarui.`,
          };
        }
      } else {
        const { data: insertedVariant, error: insErr } = await supabase
          .from("product_variants")
          .insert({
            product_id: savedId,
            name: variant.name,
            description: variant.description,
            price: variant.price,
            is_active: variant.isActive,
          })
          .select("id")
          .single();
        if (insErr) {
          return {
            status: "error",
            message: `Varian "${variant.name}" gagal ditambahkan.`,
          };
        }
        if (insertedVariant?.id) keepIds.push(insertedVariant.id);
      }
    }

    if (parsed.data.id) {
      const { data: existingVariants } = await supabase
        .from("product_variants")
        .select("id")
        .eq("product_id", savedId);

      const removedIds = (existingVariants ?? [])
        .map((v) => v.id)
        .filter((vid) => !keepIds.includes(vid));

      for (const removedId of removedIds) {
        const { error: delErr } = await supabase
          .from("product_variants")
          .delete()
          .eq("id", removedId)
          .eq("product_id", savedId);
        if (delErr) {
          // Variant is referenced by historical orders; deactivate instead of deleting.
          await supabase
            .from("product_variants")
            .update({ is_active: false })
            .eq("id", removedId)
            .eq("product_id", savedId);
        }
      }
    }
  }

  revalidateTag("catalog", { expire: 0 });
  revalidatePath("/admin/produk");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath("/produk");
  revalidatePath(`/produk/${parsed.data.slug}`);
  revalidatePath(`/undangan/${parsed.data.slug}`);
  if (previousSlug && previousSlug !== parsed.data.slug) {
    revalidatePath(`/produk/${previousSlug}`);
    revalidatePath(`/undangan/${previousSlug}`);
  }
  revalidatePath("/keranjang");
  revalidatePath("/checkout");
  revalidatePath("/katalog/seserahan");
  revalidatePath("/katalog/undangan-digital");
  revalidatePath("/");
  redirect(`/admin/produk?saved=${isNewProduct ? "created" : "updated"}`);
}

export async function deleteProductAction(id: string) {
  const { user } = await requireAdmin("/admin/produk");
  const supabase = await createClient();

  const { count: orderItemCount } = await supabase
    .from("order_items")
    .select("id", { count: "exact", head: true })
    .eq("product_id", id);

  if ((orderItemCount ?? 0) > 0) {
    return {
      status: "error" as const,
      message:
        "Produk sudah memiliki riwayat pesanan sehingga tidak dapat dihapus. Gunakan tombol Nonaktifkan agar riwayat tetap aman.",
    };
  }

  const { data: product } = await supabase
    .from("products")
    .select("id, name, slug")
    .eq("id", id)
    .maybeSingle();

  if (!product) {
    return { status: "error" as const, message: "Produk tidak ditemukan." };
  }

  await supabase.from("cart_items").delete().eq("product_id", id);
  await supabase.from("product_images").delete().eq("product_id", id);
  await supabase.from("product_variants").delete().eq("product_id", id);

  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) {
    return {
      status: "error" as const,
      message: "Produk gagal dihapus. Gunakan tombol Nonaktifkan sebagai alternatif.",
    };
  }

  await logAdminAction(user.id, "delete_product", "product", id, {
    name: product.name,
    slug: product.slug,
  });

  revalidateTag("catalog", { expire: 0 });
  revalidatePath("/admin/produk");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath("/produk");
  revalidatePath(`/produk/${product.slug}`);
  revalidatePath(`/undangan/${product.slug}`);
  revalidatePath("/keranjang");
  revalidatePath("/checkout");
  revalidatePath("/katalog/seserahan");
  revalidatePath("/katalog/undangan-digital");
  revalidatePath("/");
  return { status: "success" as const, message: `Produk "${product.name}" berhasil dihapus.` };
}

export async function updateOrderReturnAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const orderId = String(formData.get("orderId") || "");
  const { user } = await requireAdmin(`/admin/pesanan/${orderId}`);

  const parsed = adminReturnUpdateSchema.safeParse({
    orderId,
    rentalStartDate: formData.get("rentalStartDate") || "",
    returnDate: formData.get("returnDate") || "",
    returnStatus: formData.get("returnStatus"),
    damageFee: formData.get("damageFee") || "0",
    returnNotes: formData.get("returnNotes") || "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Data pengembalian tidak valid.",
    };
  }

  if (parsed.data.rentalStartDate && parsed.data.returnDate) {
    const dateErr = validateRentalDates(parsed.data.rentalStartDate, parsed.data.returnDate);
    if (dateErr) {
      return { status: "error", message: dateErr };
    }
  }

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number")
    .eq("id", parsed.data.orderId)
    .maybeSingle();

  if (!order) {
    return { status: "error", message: "Pesanan tidak ditemukan." };
  }

  const { error } = await supabase
    .from("orders")
    .update({
      rental_start_date: parsed.data.rentalStartDate || null,
      return_date: parsed.data.returnDate || null,
      return_status: parsed.data.returnStatus,
      damage_fee: parsed.data.damageFee,
      return_notes: parsed.data.returnNotes || null,
    })
    .eq("id", order.id);

  if (error) {
    return {
      status: "error",
      message:
        "Gagal menyimpan data pengembalian. Pastikan migrasi SQL 0004 sudah dijalankan di Supabase.",
    };
  }

  await logAdminAction(user.id, "update_return_status", "order", order.id, {
    order_number: order.order_number,
    return_date: parsed.data.returnDate || null,
    return_status: parsed.data.returnStatus,
    damage_fee: parsed.data.damageFee,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/pesanan");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath(`/admin/pesanan/${order.id}`);
  revalidatePath("/akun/pesanan");
  revalidatePath(`/akun/pesanan/${encodeURIComponent(order.order_number)}`);
  revalidatePath("/keranjang");
  return { status: "success", message: "Data sewa dan pengembalian berhasil disimpan." };
}

export async function toggleProductActiveAction(id: string, nextActive: boolean) {
  const { user } = await requireAdmin("/admin/produk");
  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("products")
    .update({ is_active: nextActive })
    .eq("id", id)
    .select("slug")
    .maybeSingle();

  if (error) {
    return { status: "error" as const, message: "Status produk gagal diubah." };
  }

  await logAdminAction(
    user.id,
    nextActive ? "activate_product" : "deactivate_product",
    "product",
    id
  );
  revalidateTag("catalog", { expire: 0 });
  revalidatePath("/admin/produk");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath("/produk");
  if (updated?.slug) {
    revalidatePath(`/produk/${updated.slug}`);
    revalidatePath(`/undangan/${updated.slug}`);
  }
  revalidatePath("/keranjang");
  revalidatePath("/checkout");
  revalidatePath("/katalog/seserahan");
  revalidatePath("/katalog/undangan-digital");
  revalidatePath("/");
  return { status: "success" as const, message: "Status produk berhasil diperbarui." };
}

export async function toggleProductFeaturedAction(id: string, nextFeatured: boolean) {
  const { user } = await requireAdmin("/admin/produk");
  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("products")
    .update({ is_featured: nextFeatured })
    .eq("id", id)
    .select("name, slug")
    .maybeSingle();

  if (error) {
    return { status: "error" as const, message: "Status favorit gagal diubah." };
  }

  await logAdminAction(
    user.id,
    nextFeatured ? "feature_product" : "unfeature_product",
    "product",
    id,
    { name: updated?.name || "" }
  );
  revalidateTag("catalog", { expire: 0 });
  revalidatePath("/admin/produk");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath("/produk");
  revalidatePath("/katalog/seserahan");
  revalidatePath("/katalog/undangan-digital");
  if (updated?.slug) revalidatePath(`/produk/${updated.slug}`);
  revalidatePath("/");
  return {
    status: "success" as const,
    message: nextFeatured
      ? "Produk ditambahkan ke Favorit Beranda."
      : "Produk dihapus dari Favorit Beranda.",
  };
}

export async function updateOrderStatusAction(
  orderId: string,
  nextStatus: OrderStatus,
  serviceType?: "seserahan" | "undangan_digital"
): Promise<AdminActionState> {
  const { user } = await requireAdmin(`/admin/pesanan/${orderId}`);

  const parsed = orderStatusUpdateSchema.safeParse({ orderId, nextStatus, serviceType });
  if (!parsed.success) {
    return { status: "error", message: "Data status pesanan tidak valid." };
  }

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number, order_status, updated_at, order_items(id, product_type_snapshot, custom_details)")
    .eq("id", parsed.data.orderId)
    .maybeSingle();

  if (!order) {
    return { status: "error", message: "Pesanan tidak ditemukan." };
  }

  const currentOrderStatus = order.order_status as OrderStatus;
  const items = Array.isArray(order.order_items) ? order.order_items : [];
  const lifecycles = extractOrderServiceLifecycles(
    currentOrderStatus,
    items,
    order.updated_at
  );
  const presentServices = (["seserahan", "undangan_digital"] as const).filter(
    (svc) => lifecycles[svc] !== null
  );

  const requestedService = parsed.data.serviceType;
  const targetServices =
    requestedService && lifecycles[requestedService]
      ? [requestedService]
      : presentServices;

  if (targetServices.length === 0) {
    if (!canTransitionOrderStatus(currentOrderStatus, parsed.data.nextStatus)) {
      return {
        status: "error",
        message: `Transisi status dari "${currentOrderStatus}" ke "${parsed.data.nextStatus}" tidak diizinkan.`,
      };
    }
  } else {
    const anyAllowed = targetServices.some((svc) =>
      canTransitionOrderStatus(lifecycles[svc]!.status, parsed.data.nextStatus)
    );
    if (!anyAllowed) {
      return {
        status: "error",
        message: `Transisi status ke "${parsed.data.nextStatus}" tidak diizinkan untuk tahap saat ini.`,
      };
    }
  }

  const nowIso = new Date().toISOString();
  const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;

  if (parsed.data.nextStatus === "ready" && targetServices.includes("undangan_digital")) {
    const digitalItems = items.filter((it) => it.product_type_snapshot === "undangan_digital");
    const { currentLiveUrl, hasLegacyRequest } = readDigitalRevisionCounters(digitalItems);
    if (!currentLiveUrl) {
      return {
        status: "error",
        message: "Kirim link website undangan jadi pada tab Link Undangan terlebih dahulu.",
      };
    }

    const revCheck = await db
      .from("invitation_revisions")
      .select("id")
      .eq("order_id", order.id)
      .in("status", ["requested", "invoice_sent", "paid"])
      .limit(1);
    const hasOpenRevisionTable =
      !isMissingRevisionsTableError(revCheck.error) &&
      Array.isArray(revCheck.data) &&
      revCheck.data.length > 0;

    if (hasLegacyRequest || hasOpenRevisionTable) {
      return {
        status: "error",
        message:
          "Selesaikan permintaan revisi aktif pada tab Link Undangan atau menu Revisi terlebih dahulu.",
      };
    }
  }

  const targetSet = new Set(targetServices);
  const nextServiceStatuses: Record<"seserahan" | "undangan_digital", OrderStatus> = {
    seserahan: lifecycles.seserahan?.status ?? currentOrderStatus,
    undangan_digital: lifecycles.undangan_digital?.status ?? currentOrderStatus,
  };

  for (const svc of targetServices) {
    const prev = lifecycles[svc]!.status;
    if (canTransitionOrderStatus(prev, parsed.data.nextStatus)) {
      nextServiceStatuses[svc] = parsed.data.nextStatus;
    }
  }

  const updatedStatusesList = presentServices.map((svc) => nextServiceStatuses[svc]);
  const overallStatus =
    presentServices.length > 0
      ? deriveOverallOrderStatus(updatedStatusesList)
      : parsed.data.nextStatus;

  if (
    targetSet.has("undangan_digital") &&
    (parsed.data.nextStatus === "completed" || parsed.data.nextStatus === "cancelled")
  ) {
    const paidCheck = await db
      .from("invitation_revisions")
      .select("id")
      .eq("order_id", order.id)
      .eq("status", "paid")
      .limit(1);
    if (!isMissingRevisionsTableError(paidCheck.error) && paidCheck.data && paidCheck.data.length > 0) {
      return {
        status: "error",
        message:
          "Masih ada revisi berbayar yang sudah lunas dan belum diselesaikan. Selesaikan revisi terlebih dahulu di menu Revisi.",
      };
    }
  }

  const allServicesReady =
    presentServices.length > 0 &&
    presentServices.every(
      (svc) => nextServiceStatuses[svc] === "ready" || nextServiceStatuses[svc] === "completed"
    );

  // Stamp per-service lifecycle on every item so sibling services remain independent.
  for (const item of items) {
    const svc: "seserahan" | "undangan_digital" =
      item.product_type_snapshot === "undangan_digital" ? "undangan_digital" : "seserahan";
    const prevDetails =
      item.custom_details && typeof item.custom_details === "object"
        ? { ...(item.custom_details as Record<string, string | number | boolean | null>) }
        : {};

    const isTarget = targetSet.has(svc);
    const shouldStampSibling = !isTarget && !prevDetails.service_status;

    if (!isTarget && !shouldStampSibling) continue;

    prevDetails.service_status = nextServiceStatuses[svc];
    if (isTarget) {
      if (parsed.data.nextStatus === "ready") {
        prevDetails.service_ready_at = nowIso;
        if (allServicesReady) prevDetails.admin_ready_at = nowIso;
      } else if (parsed.data.nextStatus === "completed") {
        prevDetails.service_completed_by = "admin";
        prevDetails.service_completed_at = nowIso;
        if (svc === "undangan_digital") {
          delete prevDetails.permintaan_revisi_user;
          delete prevDetails.waktu_permintaan_revisi;
        }
        if (overallStatus === "completed") {
          prevDetails.completed_by = "admin";
          prevDetails.completed_at = nowIso;
        }
      } else if (parsed.data.nextStatus === "cancelled" && svc === "undangan_digital") {
        delete prevDetails.permintaan_revisi_user;
        delete prevDetails.waktu_permintaan_revisi;
      }
    }

    const { data: updatedItemRows, error: itemErr } = await db
      .from("order_items")
      .update({ custom_details: prevDetails })
      .eq("id", item.id)
      .select("id");

    if (itemErr || !updatedItemRows || updatedItemRows.length === 0) {
      return {
        status: "error",
        message:
          "Gagal memperbarui status layanan. Pastikan SUPABASE_SERVICE_ROLE_KEY aktif di .env.local.",
      };
    }
  }

  const { error } = await db
    .from("orders")
    .update({ order_status: overallStatus })
    .eq("id", order.id);

  if (error) {
    return { status: "error", message: "Status pesanan gagal diperbarui." };
  }

  if (
    targetSet.has("undangan_digital") &&
    (parsed.data.nextStatus === "completed" || parsed.data.nextStatus === "cancelled")
  ) {
    await db
      .from("invitation_revisions")
      .update({ status: "cancelled" })
      .eq("order_id", order.id)
      .in("status", ["requested", "invoice_sent"]);
  }

  if (parsed.data.nextStatus === "confirmed") {
    await db
      .from("payments")
      .update({
        payment_status: "paid_demo",
        paid_at: nowIso,
      })
      .eq("order_id", order.id)
      .in("payment_status", ["unpaid", "submitted_for_review"]);
  }

  await logAdminAction(user.id, "update_order_status", "order", order.id, {
    order_number: order.order_number,
    service_type: requestedService ?? "all",
    from: currentOrderStatus,
    to: overallStatus,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/revisi");
  revalidatePath("/admin/pesanan");
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath(`/admin/pesanan/${order.id}`);
  revalidatePath("/akun");
  revalidatePath("/akun/pesanan");
  revalidatePath(`/akun/pesanan/${encodeURIComponent(order.order_number)}`);
  revalidatePath(`/pembayaran/${encodeURIComponent(order.order_number)}`);
  revalidatePath("/keranjang");
  return { status: "success", message: "Status pesanan berhasil diperbarui." };
}

export async function confirmPaymentAction(paymentId: string, orderId: string) {
  const { user } = await requireAdmin("/admin/pembayaran");
  const supabase = await createClient();
  const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;

  const { data: payment } = await db
    .from("payments")
    .select("id, payment_status, order_id")
    .eq("id", paymentId)
    .maybeSingle();

  if (!payment) {
    return { status: "error" as const, message: "Catatan pembayaran tidak ditemukan." };
  }

  if (
    payment.payment_status === "paid_demo" ||
    payment.payment_status === "paid_manual" ||
    payment.payment_status === "refunded"
  ) {
    return {
      status: "error" as const,
      message: "Status pembayaran saat ini tidak dapat ditandai lunas.",
    };
  }

  const resolvedOrderId = orderId || payment.order_id;
  const { data: order } = resolvedOrderId
    ? await db
        .from("orders")
        .select("id, order_number, order_status, order_items(id, product_type_snapshot, custom_details)")
        .eq("id", resolvedOrderId)
        .maybeSingle()
    : { data: null };

  if (order?.order_status === "cancelled") {
    return {
      status: "error" as const,
      message: "Pesanan sudah dibatalkan sehingga pembayaran tidak dapat ditandai lunas.",
    };
  }

  const now = new Date().toISOString();
  const { error: payErr } = await db
    .from("payments")
    .update({ payment_status: "paid_demo", paid_at: now })
    .eq("id", paymentId);

  if (payErr) {
    return { status: "error" as const, message: "Pembayaran gagal ditandai lunas." };
  }

  const orderNumber = order?.order_number ?? null;
  if (order) {
    if (order.order_status === "pending_payment" || order.order_status === "payment_submitted") {
      await db
        .from("orders")
        .update({ order_status: "confirmed" })
        .eq("id", order.id);
    }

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
        await db
          .from("order_items")
          .update({ custom_details: prevDetails })
          .eq("id", item.id);
      }
    }
  }

  await logAdminAction(user.id, "confirm_payment", "payment", paymentId, {
    order_number: orderNumber,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/pesanan");
  revalidatePath("/admin/log-aktivitas");
  if (resolvedOrderId) revalidatePath(`/admin/pesanan/${resolvedOrderId}`);
  revalidatePath("/akun");
  revalidatePath("/akun/pesanan");
  revalidatePath("/keranjang");
  if (orderNumber) {
    revalidatePath(`/akun/pesanan/${encodeURIComponent(orderNumber)}`);
    revalidatePath(`/pembayaran/${encodeURIComponent(orderNumber)}`);
  }
  return { status: "success" as const, message: "Pembayaran berhasil ditandai lunas." };
}

function generateRevisionInvoiceNumber(): string {
  const datePart = Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" })
    .format(new Date())
    .replace(/-/g, "");
  const rand = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  return `REV-${datePart}-${rand}`;
}

function readDigitalRevisionCounters(
  digitalItems: { custom_details?: unknown }[]
): { freeUsed: number; paidUsed: number; currentLiveUrl: string; hasLegacyRequest: boolean } {
  let freeUsed = 0;
  let paidUsed = 0;
  let currentLiveUrl = "";
  let hasLegacyRequest = false;

  for (const item of digitalItems) {
    const details =
      item.custom_details && typeof item.custom_details === "object"
        ? (item.custom_details as Record<string, unknown>)
        : {};
    const f = Number(details.revisi_terpakai);
    if (Number.isFinite(f) && f > freeUsed) freeUsed = Math.max(0, Math.round(f));
    const p = Number(details.revisi_berbayar_terpakai);
    if (Number.isFinite(p) && p > paidUsed) paidUsed = Math.max(0, Math.round(p));
    if (!currentLiveUrl && typeof details.link_undangan_jadi === "string") {
      currentLiveUrl = details.link_undangan_jadi.trim();
    }
    if (
      typeof details.permintaan_revisi_user === "string" &&
      details.permintaan_revisi_user.trim().length > 0
    ) {
      hasLegacyRequest = true;
    }
  }

  return { freeUsed, paidUsed, currentLiveUrl, hasLegacyRequest };
}

function revalidateRevisionPaths(orderId: string, orderNumber: string, invoiceNumber?: string | null) {
  revalidatePath("/admin");
  revalidatePath("/admin/revisi");
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/pesanan");
  revalidatePath(`/admin/pesanan/${orderId}`);
  revalidatePath("/admin/log-aktivitas");
  if (orderNumber) {
    revalidatePath(`/akun/pesanan/${encodeURIComponent(orderNumber)}`);
  }
  if (invoiceNumber) {
    revalidatePath(`/pembayaran/revisi/${encodeURIComponent(invoiceNumber)}`);
  }
  revalidatePath("/akun/pesanan");
  revalidatePath("/keranjang");
}

async function finalizeInvitationRevisionInOrder({
  db,
  order,
  digitalItems,
  seserahanItems,
  liveUrl,
  adminNote,
  activeRevision,
  incrementLegacyFree,
  hasUnresolvedRevision = false,
}: {
  db: ReturnType<typeof createAdminClient>;
  order: { id: string; order_number: string; order_status: string; updated_at?: string | null };
  digitalItems: { id: string; product_type_snapshot?: string | null; custom_details?: unknown }[];
  seserahanItems: { id: string; product_type_snapshot?: string | null; custom_details?: unknown }[];
  liveUrl: string;
  adminNote: string;
  activeRevision: { id: string; is_paid_extra: boolean; status: string } | null;
  incrementLegacyFree: boolean;
  hasUnresolvedRevision?: boolean;
}): Promise<{ ok: true; freeUsed: number; paidUsed: number } | { ok: false; message: string }> {
  const allItems = [...digitalItems, ...seserahanItems] as {
    id: string;
    product_type_snapshot?: string | null;
    custom_details?: Record<string, string | number | boolean | null> | null;
  }[];
  const lifecycles = extractOrderServiceLifecycles(
    order.order_status as OrderStatus,
    allItems,
    order.updated_at
  );
  const { freeUsed: prevFree, paidUsed: prevPaid } = readDigitalRevisionCounters(digitalItems);

  let nextFree = prevFree;
  let nextPaid = prevPaid;

  const nowIso = new Date().toISOString();

  // Atomically claim the revision row before incrementing order_items counters so double-clicks cannot double-count.
  if (activeRevision) {
    const expectedStatus = activeRevision.is_paid_extra ? "paid" : "requested";
    const { data: claimedRev, error: claimErr } = await db
      .from("invitation_revisions")
      .update({
        status: "completed",
        completed_at: nowIso,
        admin_note: adminNote || null,
      })
      .eq("id", activeRevision.id)
      .eq("status", expectedStatus)
      .select("id");

    if (claimErr || !claimedRev || claimedRev.length === 0) {
      return {
        ok: false,
        message: "Revisi ini sudah diselesaikan atau statusnya berubah. Muat ulang halaman.",
      };
    }

    if (activeRevision.is_paid_extra) {
      nextPaid = prevPaid + 1;
    } else {
      nextFree = Math.min(MAX_FREE_REVISIONS, prevFree + 1);
    }
  } else if (incrementLegacyFree) {
    nextFree = Math.min(MAX_FREE_REVISIONS, prevFree + 1);
  }

  const clearRequest = Boolean(activeRevision || incrementLegacyFree);
  const markReady = Boolean(liveUrl && !hasUnresolvedRevision);

  for (const item of digitalItems) {
    const prevDetails =
      item.custom_details && typeof item.custom_details === "object"
        ? { ...(item.custom_details as Record<string, string | number | boolean | null>) }
        : {};

    if (liveUrl) {
      prevDetails.link_undangan_jadi = liveUrl;
    }

    prevDetails.kuota_revisi = String(MAX_FREE_REVISIONS);
    prevDetails.revisi_terpakai = String(nextFree);
    if (nextPaid > 0) prevDetails.revisi_berbayar_terpakai = String(nextPaid);

    if (adminNote) prevDetails.catatan_undangan_admin = adminNote;
    else delete prevDetails.catatan_undangan_admin;

    if (clearRequest) {
      delete prevDetails.permintaan_revisi_user;
      delete prevDetails.waktu_permintaan_revisi;
    }

    if (markReady) {
      prevDetails.service_status = "ready";
      if (!(lifecycles.undangan_digital?.status === "ready" && !clearRequest && prevDetails.service_ready_at)) {
        prevDetails.service_ready_at = nowIso;
      }
    } else if (hasUnresolvedRevision || lifecycles.undangan_digital?.status === "ready") {
      prevDetails.service_status = "in_progress";
      delete prevDetails.service_ready_at;
    }

    const { data: updatedRows, error: updErr } = await db
      .from("order_items")
      .update({ custom_details: prevDetails })
      .eq("id", item.id)
      .select("id");

    if (updErr) {
      return {
        ok: false,
        message: "Data link & revisi undangan gagal disimpan. Silakan coba lagi.",
      };
    }

    if (!updatedRows || updatedRows.length === 0) {
      return {
        ok: false,
        message:
          "Data link undangan gagal tersimpan ke database (izin update order_items ditolak). Pastikan SUPABASE_SERVICE_ROLE_KEY aktif di .env.local.",
      };
    }
  }

  for (const item of seserahanItems) {
    const prevDetails =
      item.custom_details && typeof item.custom_details === "object"
        ? { ...(item.custom_details as Record<string, string | number | boolean | null>) }
        : {};
    if (!prevDetails.service_status && lifecycles.seserahan) {
      prevDetails.service_status = lifecycles.seserahan.status;
      await db.from("order_items").update({ custom_details: prevDetails }).eq("id", item.id);
    }
  }

  const nextDigitalStatus: OrderStatus = markReady ? "ready" : "in_progress";
  const nextStatuses: OrderStatus[] = [nextDigitalStatus];
  if (lifecycles.seserahan) nextStatuses.push(lifecycles.seserahan.status);
  const { error: orderUpdErr } = await db
    .from("orders")
    .update({ order_status: deriveOverallOrderStatus(nextStatuses) })
    .eq("id", order.id);

  if (orderUpdErr) {
    return {
      ok: false,
      message: "Status pesanan gagal diperbarui. Silakan coba kembali.",
    };
  }

  return { ok: true, freeUsed: nextFree, paidUsed: nextPaid };
}

export async function updateOrderInvitationAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/pesanan");
  const orderId = String(formData.get("orderId") || "").trim();
  const rawLiveUrl = String(formData.get("liveUrl") || "").trim();
  const liveUrl = normalizeInvitationLiveUrl(rawLiveUrl);
  const adminNote = String(formData.get("adminNote") || "").trim().slice(0, 1000);
  const resolveRevision = formData.get("resolveRevision") === "on";

  if (!orderId) {
    return { status: "error", message: "ID pesanan tidak valid." };
  }
  if (!liveUrl) {
    return {
      status: "error",
      message:
        "Link website undangan jadi wajib diisi dengan alamat URL yang valid (contoh: https://undangan.serah.in/nama-pasangan).",
    };
  }

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number, order_status, updated_at, order_items(id, product_type_snapshot, custom_details)")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) {
    return { status: "error", message: "Pesanan tidak ditemukan." };
  }

  const items = Array.isArray(order.order_items) ? order.order_items : [];
  const digitalItems = items.filter((it) => it.product_type_snapshot === "undangan_digital");
  const seserahanItems = items.filter((it) => it.product_type_snapshot !== "undangan_digital");
  if (digitalItems.length === 0) {
    return { status: "error", message: "Pesanan ini tidak memiliki item undangan digital." };
  }

  const lifecycles = extractOrderServiceLifecycles(
    order.order_status as OrderStatus,
    items,
    order.updated_at
  );
  const currentDigitalStatus =
    lifecycles.undangan_digital?.status ?? (order.order_status as OrderStatus);
  if (currentDigitalStatus === "completed" || currentDigitalStatus === "cancelled") {
    return {
      status: "error",
      message:
        currentDigitalStatus === "cancelled"
          ? "Pesanan undangan digital telah dibatalkan dan tidak dapat diubah lagi."
          : "Pesanan undangan digital sudah selesai sehingga link dan revisi sudah dikunci.",
    };
  }
  if (
    liveUrl &&
    (currentDigitalStatus === "pending_payment" ||
      currentDigitalStatus === "payment_submitted")
  ) {
    return {
      status: "error",
      message:
        "Konfirmasi pembayaran pesanan terlebih dahulu sebelum mengirim link website undangan.",
    };
  }

  const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;
  const revRes = await db
    .from("invitation_revisions")
    .select("id, is_paid_extra, status")
    .eq("order_id", order.id)
    .in("status", ["requested", "invoice_sent", "paid"])
    .order("created_at", { ascending: false })
    .limit(1);

  const activeRevision =
    !isMissingRevisionsTableError(revRes.error) && revRes.data && revRes.data.length > 0
      ? (revRes.data[0] as { id: string; is_paid_extra: boolean; status: string })
      : null;

  if (
    activeRevision &&
    activeRevision.is_paid_extra &&
    (activeRevision.status === "requested" || activeRevision.status === "invoice_sent")
  ) {
    return {
      status: "error",
      message:
        "Revisi tambahan berbayar ini belum lunas. Kirim invoice QRIS dan pastikan pembayaran terkonfirmasi terlebih dahulu sebelum mengirim link revisi.",
    };
  }

  const { hasLegacyRequest } = readDigitalRevisionCounters(digitalItems);
  const workableActiveRevision =
    resolveRevision &&
    activeRevision &&
    ((!activeRevision.is_paid_extra && activeRevision.status === "requested") ||
      (activeRevision.is_paid_extra && activeRevision.status === "paid"))
      ? activeRevision
      : null;
  const incrementLegacyFree = Boolean(
    resolveRevision && !activeRevision && hasLegacyRequest
  );

  const clearRequest = Boolean(workableActiveRevision || incrementLegacyFree);
  const hasUnresolvedRevision = Boolean((activeRevision || hasLegacyRequest) && !clearRequest);

  const result = await finalizeInvitationRevisionInOrder({
    db: db as ReturnType<typeof createAdminClient>,
    order,
    digitalItems,
    seserahanItems,
    liveUrl,
    adminNote,
    activeRevision: workableActiveRevision,
    incrementLegacyFree,
    hasUnresolvedRevision,
  });

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  await logAdminAction(user.id, "update_invitation_delivery", "order", order.id, {
    order_number: order.order_number,
    live_url: liveUrl || null,
    revision_quota: MAX_FREE_REVISIONS,
    revisions_used: result.freeUsed,
  });

  revalidateRevisionPaths(order.id, order.order_number);
  return {
    status: "success",
    message: hasUnresolvedRevision
      ? "Link website undangan diperbarui. Revisi masih terbuka sehingga status tetap Diproses hingga revisi ditandai selesai."
      : workableActiveRevision || incrementLegacyFree
        ? "Revisi selesai, hitungan revisi otomatis diperbarui, link terbaru terkirim, dan status otomatis menjadi Link Jadi · Konfirmasi Pembeli."
        : "Link website undangan berhasil dikirim ke pembeli. Status otomatis diperbarui menjadi Link Jadi · Konfirmasi Pembeli.",
  };
}

export async function sendRevisionInvoiceAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/revisi");
  const revisionId = String(formData.get("revisionId") || "").trim();
  const feeRaw = Number(formData.get("feeAmount") ?? EXTRA_REVISION_FEE);
  const adminNote = String(formData.get("adminNote") || "").trim().slice(0, 600);

  if (!revisionId) {
    return { status: "error", message: "ID pengajuan revisi tidak valid." };
  }
  if (!Number.isFinite(feeRaw) || feeRaw < 1000 || feeRaw > 10000000) {
    return { status: "error", message: "Nominal invoice harus antara Rp1.000 sampai Rp10.000.000." };
  }

  const feeAmount = Math.round(feeRaw);
  const db = process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createAdminClient()
    : await createClient();

  const { data: rev } = await db
    .from("invitation_revisions")
    .select("id, order_id, revision_number, is_paid_extra, status, order:orders(order_number)")
    .eq("id", revisionId)
    .maybeSingle();

  if (!rev) {
    return { status: "error", message: "Pengajuan revisi tidak ditemukan." };
  }
  if (!rev.is_paid_extra || rev.status !== "requested") {
    return {
      status: "error",
      message: "Invoice QRIS hanya dapat dikirim untuk revisi tambahan yang menunggu invoice.",
    };
  }

  const invoiceNumber = generateRevisionInvoiceNumber();
  const nowIso = new Date().toISOString();
  const { data: updatedInvoiceRows, error } = await db
    .from("invitation_revisions")
    .update({
      fee_amount: feeAmount,
      invoice_number: invoiceNumber,
      admin_note: adminNote || null,
      status: "invoice_sent",
      invoice_sent_at: nowIso,
    })
    .eq("id", rev.id)
    .eq("status", "requested")
    .select("id");

  if (error || !updatedInvoiceRows || updatedInvoiceRows.length === 0) {
    return {
      status: "error",
      message: "Invoice QRIS gagal dikirim atau status pengajuan sudah berubah. Muat ulang halaman.",
    };
  }

  const ord = Array.isArray(rev.order) ? rev.order[0] : rev.order;
  const orderNumber = ord?.order_number ? String(ord.order_number) : "";

  await logAdminAction(user.id, "send_revision_invoice", "invitation_revision", rev.id, {
    order_number: orderNumber,
    invoice_number: invoiceNumber,
    revision_number: rev.revision_number,
    fee_amount: feeAmount,
  });

  revalidateRevisionPaths(rev.order_id, orderNumber, invoiceNumber);
  return {
    status: "success",
    message: `Invoice QRIS ${invoiceNumber} berhasil dikirim ke pembeli.`,
  };
}

export async function confirmRevisionPaymentAdminAction(
  revisionId: string
): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/revisi");
  const cleanId = String(revisionId || "").trim();
  if (!cleanId) {
    return { status: "error", message: "ID revisi tidak valid." };
  }

  const db = process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createAdminClient()
    : await createClient();

  const { data: rev } = await db
    .from("invitation_revisions")
    .select(
      "id, order_id, revision_number, invoice_number, fee_amount, status, order:orders(order_number)"
    )
    .eq("id", cleanId)
    .maybeSingle();

  if (!rev) {
    return { status: "error", message: "Data invoice revisi tidak ditemukan." };
  }
  if (rev.status !== "invoice_sent") {
    return {
      status: "error",
      message: "Hanya invoice dengan status Menunggu Bayar yang dapat ditandai lunas.",
    };
  }

  const nowIso = new Date().toISOString();
  const { data: paidRows, error } = await db
    .from("invitation_revisions")
    .update({ status: "paid", paid_at: nowIso })
    .eq("id", rev.id)
    .eq("status", "invoice_sent")
    .select("id");

  if (error || !paidRows || paidRows.length === 0) {
    return {
      status: "error",
      message: "Gagal menandai lunas atau status invoice sudah berubah. Muat ulang halaman.",
    };
  }

  const ord = Array.isArray(rev.order) ? rev.order[0] : rev.order;
  const orderNumber = ord?.order_number ? String(ord.order_number) : "";

  await logAdminAction(user.id, "confirm_revision_payment", "invitation_revision", rev.id, {
    order_number: orderNumber,
    invoice_number: rev.invoice_number,
    revision_number: rev.revision_number,
    fee_amount: Number(rev.fee_amount || 0),
  });

  revalidateRevisionPaths(rev.order_id, orderNumber, rev.invoice_number);
  return {
    status: "success",
    message: "Invoice revisi ditandai lunas. Revisi siap dikerjakan.",
  };
}

export async function completeInvitationRevisionAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/revisi");
  const revisionId = String(formData.get("revisionId") || "").trim();
  const rawLiveUrl = String(formData.get("liveUrl") || "").trim();
  const adminNote = String(formData.get("adminNote") || "").trim().slice(0, 1000);

  if (!revisionId) {
    return { status: "error", message: "ID revisi tidak valid." };
  }
  const normalizedRawUrl = rawLiveUrl ? normalizeInvitationLiveUrl(rawLiveUrl) : null;
  if (rawLiveUrl && !normalizedRawUrl) {
    return {
      status: "error",
      message:
        "Tautan website undangan jadi harus berupa URL valid (contoh: https://undangan.serah.in/nama-pasangan).",
    };
  }

  const db = process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createAdminClient()
    : await createClient();

  const { data: rev } = await db
    .from("invitation_revisions")
    .select("id, order_id, revision_number, is_paid_extra, invoice_number, status")
    .eq("id", revisionId)
    .maybeSingle();

  if (!rev) {
    return { status: "error", message: "Pengajuan revisi tidak ditemukan." };
  }
  const canWork =
    (!rev.is_paid_extra && rev.status === "requested") ||
    (rev.is_paid_extra && rev.status === "paid");
  if (!canWork) {
    return {
      status: "error",
      message: rev.is_paid_extra
        ? "Revisi berbayar hanya dapat diselesaikan setelah invoice QRIS lunas."
        : "Status pengajuan revisi tidak dapat diselesaikan saat ini.",
    };
  }

  const { data: order } = await db
    .from("orders")
    .select("id, order_number, order_status, updated_at, order_items(id, product_type_snapshot, custom_details)")
    .eq("id", rev.order_id)
    .maybeSingle();

  if (!order) {
    return { status: "error", message: "Pesanan terkait tidak ditemukan." };
  }

  const items = Array.isArray(order.order_items) ? order.order_items : [];
  const lifecycles = extractOrderServiceLifecycles(
    order.order_status as OrderStatus,
    items,
    order.updated_at
  );
  const currentDigitalStatus =
    lifecycles.undangan_digital?.status ?? (order.order_status as OrderStatus);
  if (
    order.order_status === "completed" ||
    order.order_status === "cancelled" ||
    currentDigitalStatus === "completed" ||
    currentDigitalStatus === "cancelled"
  ) {
    return {
      status: "error",
      message:
        "Pesanan undangan digital sudah selesai atau dibatalkan sehingga revisi tidak dapat diproses.",
    };
  }

  const digitalItems = items.filter((it) => it.product_type_snapshot === "undangan_digital");
  const seserahanItems = items.filter((it) => it.product_type_snapshot !== "undangan_digital");
  const { currentLiveUrl } = readDigitalRevisionCounters(digitalItems);
  const finalLiveUrl = normalizedRawUrl || normalizeInvitationLiveUrl(currentLiveUrl) || "";

  if (!finalLiveUrl) {
    return {
      status: "error",
      message: "Masukkan tautan website undangan terbaru sebelum menyelesaikan revisi.",
    };
  }

  const result = await finalizeInvitationRevisionInOrder({
    db: db as ReturnType<typeof createAdminClient>,
    order,
    digitalItems,
    seserahanItems,
    liveUrl: finalLiveUrl,
    adminNote,
    activeRevision: {
      id: rev.id,
      is_paid_extra: Boolean(rev.is_paid_extra),
      status: String(rev.status),
    },
    incrementLegacyFree: false,
  });

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  await logAdminAction(user.id, "complete_invitation_revision", "invitation_revision", rev.id, {
    order_number: order.order_number,
    revision_number: rev.revision_number,
    live_url: finalLiveUrl,
    revisions_used: result.freeUsed,
  });

  revalidateRevisionPaths(order.id, order.order_number, rev.invoice_number);
  return {
    status: "success",
    message: `Revisi ke-${rev.revision_number} selesai dan link terbaru telah dikirim ke pembeli.`,
  };
}

export async function cancelInvitationRevisionAdminAction(
  revisionId: string
): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/revisi");
  const cleanId = String(revisionId || "").trim();
  if (!cleanId) {
    return { status: "error", message: "ID revisi tidak valid." };
  }

  const db = process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createAdminClient()
    : await createClient();

  const { data: rev } = await db
    .from("invitation_revisions")
    .select("id, order_id, revision_number, invoice_number, status")
    .eq("id", cleanId)
    .maybeSingle();

  if (!rev) {
    return { status: "error", message: "Pengajuan revisi tidak ditemukan." };
  }
  if (rev.status !== "requested" && rev.status !== "invoice_sent") {
    return {
      status: "error",
      message: "Revisi yang sudah dibayar atau selesai tidak dapat dibatalkan.",
    };
  }

  const { data: order } = await db
    .from("orders")
    .select("id, order_number, order_status, updated_at, order_items(id, product_type_snapshot, custom_details)")
    .eq("id", rev.order_id)
    .maybeSingle();

  if (order && (order.order_status === "completed" || order.order_status === "cancelled")) {
    return {
      status: "error",
      message: "Pesanan sudah selesai atau dibatalkan sehingga pengajuan revisi tidak dapat diubah.",
    };
  }

  const { data: cancelledRows, error: cancelErr } = await db
    .from("invitation_revisions")
    .update({ status: "cancelled" })
    .eq("id", rev.id)
    .in("status", ["requested", "invoice_sent"])
    .select("id");

  if (cancelErr || !cancelledRows || cancelledRows.length === 0) {
    return {
      status: "error",
      message: "Revisi sudah dibayar, selesai, atau dibatalkan sebelumnya. Muat ulang halaman.",
    };
  }

  if (order) {
    await restoreOrderAfterRevisionCancel(db as ReturnType<typeof createAdminClient>, order);

    await logAdminAction(user.id, "cancel_invitation_revision", "invitation_revision", rev.id, {
      order_number: order.order_number,
      revision_number: rev.revision_number,
    });

    revalidateRevisionPaths(order.id, order.order_number, rev.invoice_number);
  }

  return {
    status: "success",
    message: "Pengajuan revisi berhasil dibatalkan.",
  };
}
