"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import {
  canTransitionOrderStatus,
  MAX_PRODUCT_IMAGES,
  normalizeProductImages,
  slugify,
  validateRentalDates,
} from "@/lib/domain/orders";
import { createClient } from "@/lib/supabase/server";
import {
  adminReturnUpdateSchema,
  ALLOWED_IMAGE_MIME,
  categorySchema,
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

export async function saveCategoryAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/kategori");
  const rawName = String(formData.get("name") || "");
  const rawSlug = String(formData.get("slug") || "") || slugify(rawName);
  const id = String(formData.get("id") || "").trim() || undefined;

  const parsed = categorySchema.safeParse({
    id,
    name: rawName,
    slug: rawSlug,
    description: formData.get("description") || "",
    sortOrder: formData.get("sortOrder") || "0",
    isActive: formData.get("isActive") === "on",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Data kategori tidak valid.",
    };
  }

  const supabase = await createClient();
  const payload = {
    name: parsed.data.name,
    slug: parsed.data.slug,
    description: parsed.data.description,
    sort_order: parsed.data.sortOrder,
    is_active: parsed.data.isActive,
  };

  if (parsed.data.id) {
    const { error } = await supabase
      .from("categories")
      .update(payload)
      .eq("id", parsed.data.id);

    if (error) {
      return {
        status: "error",
        message: "Kategori gagal diperbarui. Pastikan slug tidak duplikat.",
      };
    }

    await logAdminAction(user.id, "update_category", "category", parsed.data.id, {
      name: parsed.data.name,
    });
  } else {
    const { data, error } = await supabase
      .from("categories")
      .insert(payload)
      .select("id")
      .single();

    if (error) {
      return {
        status: "error",
        message: "Kategori gagal ditambahkan. Pastikan slug belum digunakan.",
      };
    }

    await logAdminAction(user.id, "create_category", "category", data.id, {
      name: parsed.data.name,
    });
  }

  revalidatePath("/admin/kategori");
  revalidatePath("/admin/produk");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath("/produk");
  revalidatePath("/katalog/seserahan");
  revalidatePath("/katalog/undangan-digital");
  return { status: "success", message: "Kategori berhasil disimpan." };
}

export async function toggleCategoryActiveAction(id: string, nextActive: boolean) {
  const { user } = await requireAdmin("/admin/kategori");
  const supabase = await createClient();
  const { error } = await supabase
    .from("categories")
    .update({ is_active: nextActive })
    .eq("id", id);

  if (error) {
    return { status: "error" as const, message: "Status kategori gagal diubah." };
  }

  await logAdminAction(
    user.id,
    nextActive ? "activate_category" : "deactivate_category",
    "category",
    id
  );
  revalidatePath("/admin/kategori");
  revalidatePath("/admin/produk");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath("/produk");
  revalidatePath("/katalog/seserahan");
  revalidatePath("/katalog/undangan-digital");
  return { status: "success" as const, message: "Status kategori diperbarui." };
}

export async function deleteCategoryAction(id: string) {
  const { user } = await requireAdmin("/admin/kategori");
  const supabase = await createClient();

  const { count: productCount } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("category_id", id);

  if ((productCount ?? 0) > 0) {
    return {
      status: "error" as const,
      message: `Kategori masih dipakai oleh ${productCount} produk. Pindahkan atau hapus produk tersebut terlebih dahulu.`,
    };
  }

  const { data: cat } = await supabase
    .from("categories")
    .select("id, name, slug")
    .eq("id", id)
    .maybeSingle();

  if (!cat) {
    return { status: "error" as const, message: "Kategori tidak ditemukan." };
  }

  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) {
    return {
      status: "error" as const,
      message: "Kategori gagal dihapus. Gunakan tombol Nonaktifkan sebagai alternatif.",
    };
  }

  await logAdminAction(user.id, "delete_category", "category", id, {
    name: cat.name,
    slug: cat.slug,
  });

  revalidatePath("/admin/kategori");
  revalidatePath("/admin/produk");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath("/produk");
  return { status: "success" as const, message: `Kategori "${cat.name}" berhasil dihapus.` };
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

  const productPayload: Record<string, unknown> = {
    category_id: parsed.data.categoryId,
    name: parsed.data.name,
    slug: parsed.data.slug,
    short_description: parsed.data.shortDescription,
    description: parsed.data.description,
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
    await supabase.from("product_images").delete().eq("product_id", savedId);
    if (finalImages.length > 0) {
      await supabase.from("product_images").insert(
        finalImages.map((url, sortOrder) => ({
          product_id: savedId,
          image_url: url,
          alt_text: `${parsed.data.name} - Foto ${sortOrder + 1}`,
          sort_order: sortOrder,
        }))
      );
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
  revalidatePath(`/akun/pesanan/${order.order_number}`);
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
  revalidatePath("/admin/produk");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath("/produk");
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
  nextStatus: OrderStatus
): Promise<AdminActionState> {
  const { user } = await requireAdmin(`/admin/pesanan/${orderId}`);

  const parsed = orderStatusUpdateSchema.safeParse({ orderId, nextStatus });
  if (!parsed.success) {
    return { status: "error", message: "Data status pesanan tidak valid." };
  }

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number, order_status")
    .eq("id", parsed.data.orderId)
    .maybeSingle();

  if (!order) {
    return { status: "error", message: "Pesanan tidak ditemukan." };
  }

  const currentStatus = order.order_status as OrderStatus;
  if (!canTransitionOrderStatus(currentStatus, parsed.data.nextStatus)) {
    return {
      status: "error",
      message: `Transisi status dari "${currentStatus}" ke "${parsed.data.nextStatus}" tidak diizinkan.`,
    };
  }

  const { error } = await supabase
    .from("orders")
    .update({ order_status: parsed.data.nextStatus })
    .eq("id", order.id);

  if (error) {
    return { status: "error", message: "Status pesanan gagal diperbarui." };
  }

  if (parsed.data.nextStatus === "confirmed") {
    await supabase
      .from("payments")
      .update({
        payment_status: "paid_demo",
        paid_at: new Date().toISOString(),
      })
      .eq("order_id", order.id)
      .in("payment_status", ["unpaid", "pending"]);
  }

  await logAdminAction(user.id, "update_order_status", "order", order.id, {
    order_number: order.order_number,
    from: currentStatus,
    to: parsed.data.nextStatus,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/pesanan");
  revalidatePath("/admin/pembayaran");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath(`/admin/pesanan/${order.id}`);
  revalidatePath("/akun");
  revalidatePath("/akun/pesanan");
  revalidatePath(`/akun/pesanan/${order.order_number}`);
  return { status: "success", message: "Status pesanan berhasil diperbarui." };
}

export async function confirmPaymentAction(paymentId: string, orderId: string) {
  const { user } = await requireAdmin("/admin/pembayaran");
  const supabase = await createClient();

  const now = new Date().toISOString();
  const { error: payErr } = await supabase
    .from("payments")
    .update({ payment_status: "paid_demo", paid_at: now })
    .eq("id", paymentId);

  if (payErr) {
    return { status: "error" as const, message: "Pembayaran gagal ditandai lunas." };
  }

  let orderNumber: string | null = null;
  if (orderId) {
    const { data: order } = await supabase
      .from("orders")
      .select("id, order_number, order_status")
      .eq("id", orderId)
      .maybeSingle();

    if (order) {
      orderNumber = order.order_number;
      if (order.order_status === "pending_payment" || order.order_status === "payment_submitted") {
        await supabase
          .from("orders")
          .update({ order_status: "confirmed" })
          .eq("id", order.id);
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
  if (orderId) revalidatePath(`/admin/pesanan/${orderId}`);
  return { status: "success" as const, message: "Pembayaran berhasil ditandai lunas." };
}
