"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import {
  buildFilterCategorySlug,
  CATALOG_FILTER_INIT_SLUG,
  CATALOG_FILTER_SLUG_PREFIX,
  CATALOG_FILTERS,
  parseFilterCategoryRow,
} from "@/lib/domain/catalogFilters";
import { slugify } from "@/lib/domain/orders";
import { createClient } from "@/lib/supabase/server";
import type { ProductType } from "@/types/database";
import type { AdminActionState } from "./actions";

const filterFormSchema = z.object({
  id: z.string().trim().optional().default(""),
  prevCategory: z.enum(["seserahan", "undangan_digital"]).optional(),
  prevKey: z.string().trim().optional().default(""),
  label: z
    .string()
    .trim()
    .min(2, "Nama filter minimal 2 karakter.")
    .max(60, "Nama filter maksimal 60 karakter."),
  category: z.enum(["seserahan", "undangan_digital"]),
  keywords: z.string().trim().max(240).optional().default(""),
});

async function ensureCatalogFiltersSeeded(
  supabase: Awaited<ReturnType<typeof createClient>>
) {
  const { data: marker } = await supabase
    .from("categories")
    .select("id")
    .eq("slug", CATALOG_FILTER_INIT_SLUG)
    .maybeSingle();

  if (marker?.id) return;

  const seedRows = [
    {
      name: "Filter Initialized",
      slug: CATALOG_FILTER_INIT_SLUG,
      description: "Internal marker for managed catalog filters",
      sort_order: -1,
      is_active: true,
    },
    ...CATALOG_FILTERS.map((opt, idx) => ({
      name: opt.label,
      slug: buildFilterCategorySlug(opt.category, opt.key),
      description: opt.keywords.join(", "),
      sort_order: idx + 1,
      is_active: true,
    })),
  ];

  await supabase
    .from("categories")
    .upsert(seedRows, { onConflict: "slug", ignoreDuplicates: true });
}

function revalidateFilterCaches() {
  revalidateTag("filters", { expire: 0 });
  revalidateTag("catalog", { expire: 0 });
  revalidateTag("gallery", { expire: 0 });
  revalidatePath("/");
  revalidatePath("/produk");
  revalidatePath("/galeri");
  revalidatePath("/admin/produk");
  revalidatePath("/admin/galeri");
  revalidatePath("/admin/log-aktivitas");
}

export async function saveCatalogFilterAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/galeri");

  const parsed = filterFormSchema.safeParse({
    id: formData.get("id") || "",
    prevCategory:
      formData.get("prevCategory") === "undangan_digital"
        ? "undangan_digital"
        : formData.get("prevCategory") === "seserahan"
          ? "seserahan"
          : undefined,
    prevKey: formData.get("prevKey") || "",
    label: formData.get("label") || "",
    category:
      formData.get("category") === "undangan_digital" ? "undangan_digital" : "seserahan",
    keywords: formData.get("keywords") || "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Periksa kembali data filter.",
    };
  }

  const supabase = await createClient();
  await ensureCatalogFiltersSeeded(supabase);

  const isEditing = Boolean(parsed.data.id);
  const keywordsText = parsed.data.keywords
    .split(",")
    .map((kw) => kw.trim().toLowerCase())
    .filter(Boolean)
    .join(", ");

  if (isEditing) {
    let targetId = parsed.data.id;
    let existingRow: { id: string; slug: string; name: string } | null = null;

    if (targetId.startsWith("default:")) {
      const lookupKey = parsed.data.prevKey || targetId.slice("default:".length);
      const lookupCategory: ProductType = parsed.data.prevCategory ?? parsed.data.category;
      const { data } = await supabase
        .from("categories")
        .select("id, slug, name")
        .eq("slug", buildFilterCategorySlug(lookupCategory, lookupKey))
        .maybeSingle();
      existingRow = data;
      targetId = data?.id || "";
    } else {
      if (!z.string().uuid().safeParse(targetId).success) {
        return { status: "error", message: "ID filter tidak valid." };
      }
      const { data } = await supabase
        .from("categories")
        .select("id, slug, name")
        .eq("id", targetId)
        .maybeSingle();
      existingRow = data;
    }

    if (!existingRow || !targetId) {
      return {
        status: "error",
        message: "Filter yang akan diubah tidak ditemukan.",
      };
    }

    const parsedExisting = parseFilterCategoryRow(existingRow);
    if (!parsedExisting) {
      return {
        status: "error",
        message: "Data ini bukan filter produk/galeri yang dapat diubah.",
      };
    }
    const keepKey =
      parsedExisting.category === parsed.data.category
        ? parsedExisting.key
        : slugify(parsed.data.label);

    if (!keepKey) {
      return { status: "error", message: "Nama filter harus memuat huruf atau angka." };
    }

    const nextSlug = buildFilterCategorySlug(parsed.data.category, keepKey);
    if (nextSlug !== existingRow.slug) {
      const { data: conflict } = await supabase
        .from("categories")
        .select("id")
        .eq("slug", nextSlug)
        .neq("id", targetId)
        .maybeSingle();
      if (conflict?.id) {
        return {
          status: "error",
          message: `Filter "${parsed.data.label}" sudah ada pada kategori tersebut.`,
        };
      }
    }

    const { error } = await supabase
      .from("categories")
      .update({
        name: parsed.data.label,
        slug: nextSlug,
        description: keywordsText,
        is_active: true,
      })
      .eq("id", targetId);

    if (error) {
      return { status: "error", message: "Filter gagal diperbarui. Silakan coba lagi." };
    }

    await supabase.from("admin_logs").insert({
      admin_id: user.id,
      action: "update_catalog_filter",
      entity_type: "filter",
      entity_id: targetId,
      metadata: {
        label: parsed.data.label,
        category: parsed.data.category,
        slug: nextSlug,
      },
    });

    revalidateFilterCaches();
    return {
      status: "success",
      message: `Filter "${parsed.data.label}" berhasil diperbarui.`,
    };
  }

  const key = slugify(parsed.data.label);
  if (!key) {
    return { status: "error", message: "Nama filter harus memuat huruf atau angka." };
  }
  const slug = buildFilterCategorySlug(parsed.data.category, key);

  const { data: duplicate } = await supabase
    .from("categories")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (duplicate?.id) {
    return {
      status: "error",
      message: `Filter "${parsed.data.label}" sudah ada pada kategori tersebut.`,
    };
  }

  const { data: maxRows } = await supabase
    .from("categories")
    .select("sort_order")
    .like("slug", `${CATALOG_FILTER_SLUG_PREFIX}%`)
    .order("sort_order", { ascending: false })
    .limit(1);
  const nextSort = Number(maxRows?.[0]?.sort_order ?? 0) + 1;

  const { data: inserted, error } = await supabase
    .from("categories")
    .insert({
      name: parsed.data.label,
      slug,
      description: keywordsText,
      sort_order: nextSort,
      is_active: true,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return {
      status: "error",
      message: "Filter baru gagal ditambahkan. Pastikan nama filter unik.",
    };
  }

  await supabase.from("admin_logs").insert({
    admin_id: user.id,
    action: "create_catalog_filter",
    entity_type: "filter",
    entity_id: inserted.id,
    metadata: {
      label: parsed.data.label,
      category: parsed.data.category,
      slug,
    },
  });

  revalidateFilterCaches();
  return {
    status: "success",
    message: `Filter "${parsed.data.label}" berhasil ditambahkan.`,
  };
}

export async function deleteCatalogFilterAction(
  id: string,
  category: ProductType,
  key: string
): Promise<AdminActionState> {
  const { user } = await requireAdmin("/admin/galeri");
  const supabase = await createClient();
  await ensureCatalogFiltersSeeded(supabase);

  let targetId = id;
  let existingRow: { id: string; name: string; slug: string } | null = null;

  if (!id || id.startsWith("default:")) {
    const { data } = await supabase
      .from("categories")
      .select("id, name, slug")
      .eq("slug", buildFilterCategorySlug(category, key))
      .maybeSingle();
    existingRow = data;
    targetId = data?.id || "";
  } else {
    if (!z.string().uuid().safeParse(id).success) {
      return { status: "error", message: "ID filter tidak valid." };
    }
    const { data } = await supabase
      .from("categories")
      .select("id, name, slug")
      .eq("id", id)
      .maybeSingle();
    existingRow = data;
  }

  if (!existingRow || !targetId) {
    return { status: "error", message: "Filter tidak ditemukan atau sudah dihapus." };
  }

  if (!parseFilterCategoryRow(existingRow)) {
    return { status: "error", message: "Data ini bukan filter produk/galeri yang dapat dihapus." };
  }

  const { error } = await supabase.from("categories").delete().eq("id", targetId);
  if (error) {
    return { status: "error", message: "Filter gagal dihapus. Silakan coba lagi." };
  }

  await supabase.from("admin_logs").insert({
    admin_id: user.id,
    action: "delete_catalog_filter",
    entity_type: "filter",
    entity_id: targetId,
    metadata: { label: existingRow.name, slug: existingRow.slug },
  });

  revalidateFilterCaches();
  return {
    status: "success",
    message: `Filter "${existingRow.name}" berhasil dihapus.`,
  };
}
