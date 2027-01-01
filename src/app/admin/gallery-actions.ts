"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminCatalogFilters } from "@/lib/data/filters";
import {
  buildFilteredCatalogHref,
  buildGalleryCtaLabel,
  resolveCatalogFilter,
  serializeGallerySpecs,
} from "@/lib/domain/catalogFilters";
import { slugify } from "@/lib/domain/orders";
import { createClient } from "@/lib/supabase/server";
import { ALLOWED_IMAGE_MIME, MAX_IMAGE_SIZE_BYTES } from "@/lib/validators/schemas";
import type { AdminActionState } from "./actions";

const galleryItemSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2, "Judul foto minimal 2 karakter.").max(120),
  category: z.enum(["seserahan", "undangan_digital"]),
  productFilter: z.string().trim().max(60).optional().default(""),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => v === "" || (v.startsWith("/") && !v.startsWith("//")) || /^https?:\/\//i.test(v),
      "URL foto harus diawali / atau https://."
    )
    .optional()
    .default(""),
  palette: z.string().trim().max(120).optional().default(""),
  materials: z.string().trim().min(2, "Isi keterangan bahan/material minimal 2 karakter.").max(350),
  tools: z.string().trim().min(2, "Isi alat/kelengkapan minimal 2 karakter.").max(350),
  extraNote: z.string().trim().max(350).optional().default(""),
  sortOrder: z.coerce.number().int().min(0).max(999).default(1),
  isActive: z.boolean().default(true),
});

async function uploadGalleryPhoto(file: File, titleSlug: string): Promise<string> {
  if (!ALLOWED_IMAGE_MIME.includes(file.type as (typeof ALLOWED_IMAGE_MIME)[number])) {
    throw new Error("Format foto harus JPG, PNG, atau WebP.");
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error("Ukuran foto maksimal 5 MB.");
  }
  const supabase = await createClient();
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `gallery/${titleSlug || "item"}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from("product-images")
    .upload(path, file, { contentType: file.type, upsert: true });
  if (error) {
    throw new Error("Foto gagal diunggah ke storage.");
  }
  const { data } = supabase.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}

function revalidateGalleryPaths() {
  revalidateTag("gallery", { expire: 0 });
  revalidatePath("/admin/galeri");
  revalidatePath("/admin/log-aktivitas");
  revalidatePath("/galeri");
  revalidatePath("/");
}

export async function saveGalleryItemAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/galeri");
  const id = String(formData.get("id") || "").trim() || undefined;

  const parsed = galleryItemSchema.safeParse({
    id,
    title: formData.get("title") || "",
    category: formData.get("category") === "undangan_digital" ? "undangan_digital" : "seserahan",
    productFilter: formData.get("productFilter") || "",
    imageUrl: formData.get("imageUrl") || "",
    palette: formData.get("palette") || "",
    materials: formData.get("materials") || "",
    tools: formData.get("tools") || "",
    extraNote: formData.get("extraNote") || "",
    sortOrder: formData.get("sortOrder") || "1",
    isActive: formData.get("isActive") === "on",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Periksa kembali data foto galeri.",
    };
  }

  let finalImageUrl = parsed.data.imageUrl;
  const uploadFile = formData.get("photoFile");
  if (uploadFile instanceof File && uploadFile.size > 0) {
    try {
      finalImageUrl = await uploadGalleryPhoto(uploadFile, slugify(parsed.data.title));
    } catch (err) {
      return {
        status: "error",
        message: err instanceof Error ? err.message : "Foto gagal diunggah.",
      };
    }
  }

  if (!finalImageUrl) {
    return {
      status: "error",
      message: "Unggah foto atau masukkan URL foto terlebih dahulu.",
    };
  }

  const supabase = await createClient();
  const activeFilters = await getAdminCatalogFilters();
  const resolvedFilter = resolveCatalogFilter(
    parsed.data.category,
    parsed.data.productFilter,
    activeFilters
  );
  const ctaLabel = buildGalleryCtaLabel(
    parsed.data.category,
    resolvedFilter?.key,
    activeFilters
  );
  const ctaHref = buildFilteredCatalogHref(
    parsed.data.category,
    resolvedFilter?.key,
    activeFilters
  );
  const materialNote = serializeGallerySpecs({
    materials: parsed.data.materials,
    tools: parsed.data.tools,
    extraNote: parsed.data.extraNote,
  });

  const payload = {
    title: parsed.data.title,
    category: parsed.data.category,
    image_url: finalImageUrl,
    alt_text: parsed.data.title,
    palette: parsed.data.palette,
    material_note: materialNote,
    cta_label: ctaLabel,
    cta_href: ctaHref,
    sort_order: parsed.data.sortOrder,
    is_active: parsed.data.isActive,
  };

  const { data: saved, error } = id
    ? await supabase
        .from("gallery_items")
        .update(payload)
        .eq("id", id)
        .select("id")
        .single()
    : await supabase.from("gallery_items").insert(payload).select("id").single();

  if (error || !saved) {
    const missingTable = error?.message?.toLowerCase().includes("gallery_items");
    return {
      status: "error",
      message: missingTable
        ? "Tabel galeri belum tersedia. Jalankan migrasi supabase/migrations/0006_gallery_items.sql di Supabase."
        : "Data galeri gagal disimpan. Silakan coba lagi.",
    };
  }

  await supabase.from("admin_logs").insert({
    admin_id: user.id,
    action: id ? "update_gallery_item" : "create_gallery_item",
    entity_type: "gallery",
    entity_id: saved.id,
    metadata: {
      title: parsed.data.title,
      category: parsed.data.category,
      product_filter: resolvedFilter?.key || null,
    },
  });

  revalidateGalleryPaths();
  return {
    status: "success",
    message: id
      ? "Detail material & suasana berhasil diperbarui."
      : "Foto detail material & suasana berhasil ditambahkan.",
  };
}

export async function toggleGalleryItemActiveAction(
  id: string,
  nextActive: boolean
): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/galeri");
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) {
    return { status: "error", message: "ID foto galeri tidak valid." };
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("gallery_items")
    .update({ is_active: nextActive })
    .eq("id", validId.data)
    .select("id, title")
    .maybeSingle();

  if (error) {
    return { status: "error", message: "Status foto gagal diubah." };
  }
  if (!updated?.id) {
    return { status: "error", message: "Foto galeri tidak ditemukan atau sudah dihapus." };
  }

  await supabase.from("admin_logs").insert({
    admin_id: user.id,
    action: nextActive ? "activate_gallery_item" : "deactivate_gallery_item",
    entity_type: "gallery",
    entity_id: validId.data,
    metadata: { title: updated.title || "" },
  });

  revalidateGalleryPaths();
  return {
    status: "success",
    message: nextActive ? "Foto ditampilkan di website." : "Foto disembunyikan dari website.",
  };
}

export async function deleteGalleryItemAction(id: string): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/galeri");
  const validId = z.string().uuid().safeParse(id);
  if (!validId.success) {
    return { status: "error", message: "ID foto galeri tidak valid." };
  }

  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("gallery_items")
    .delete()
    .eq("id", validId.data)
    .select("id, title")
    .maybeSingle();

  if (error) {
    return { status: "error", message: "Foto gagal dihapus." };
  }
  if (!deleted?.id) {
    return { status: "error", message: "Foto galeri tidak ditemukan atau sudah dihapus." };
  }

  await supabase.from("admin_logs").insert({
    admin_id: user.id,
    action: "delete_gallery_item",
    entity_type: "gallery",
    entity_id: validId.data,
    metadata: { title: deleted.title || "" },
  });

  revalidateGalleryPaths();
  return { status: "success", message: "Foto berhasil dihapus." };
}
