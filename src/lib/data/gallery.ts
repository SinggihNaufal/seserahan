import "server-only";
import { unstable_cache } from "next/cache";
import { STUDIO_GALLERY_ITEMS, type StudioGalleryItem } from "@/lib/data/studioContent";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

export interface ManagedGalleryItem extends StudioGalleryItem {
  sortOrder: number;
  isActive: boolean;
  fromDatabase: boolean;
}

export interface GalleryFetchResult {
  items: ManagedGalleryItem[];
  migrationRequired: boolean;
}

function mapStaticItems(): ManagedGalleryItem[] {
  return STUDIO_GALLERY_ITEMS.map((item, idx) => ({
    ...item,
    sortOrder: idx + 1,
    isActive: true,
    fromDatabase: false,
  }));
}

function isMissingGalleryTable(message: string): boolean {
  const lower = message.toLowerCase();
  return lower.includes("gallery_items") && (lower.includes("does not exist") || lower.includes("schema cache"));
}

const fetchPublicGalleryCached = unstable_cache(
  async (): Promise<GalleryFetchResult> => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("gallery_items")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      if (isMissingGalleryTable(error.message)) {
        return { items: mapStaticItems(), migrationRequired: true };
      }
      throw new Error(error.message);
    }

    if (!data || data.length === 0) {
      return { items: [], migrationRequired: false };
    }

    return {
      migrationRequired: false,
      items: data.map((row) => ({
        id: String(row.id),
        image: String(row.image_url),
        alt: String(row.alt_text || row.title),
        title: String(row.title),
        category: row.category === "undangan_digital" ? "undangan_digital" : "seserahan",
        palette: String(row.palette || ""),
        materialNote: String(row.material_note || ""),
        ctaLabel: String(
          row.cta_label ||
            (row.category === "undangan_digital"
              ? "Lihat Undangan Digital"
              : "Lihat Hias dan Sewa Seserahan")
        ),
        ctaHref: String(
          row.cta_href ||
            (row.category === "undangan_digital"
              ? "/produk?kategori=undangan-digital"
              : "/produk?kategori=seserahan")
        ),
        sortOrder: Number(row.sort_order ?? 0),
        isActive: Boolean(row.is_active),
        fromDatabase: true,
      })),
    };
  },
  ["public-gallery-items"],
  { revalidate: 60, tags: ["gallery"] }
);

export async function getPublicGalleryItems(): Promise<GalleryFetchResult> {
  if (!isSupabaseConfigured()) {
    return { items: mapStaticItems(), migrationRequired: false };
  }

  try {
    return await fetchPublicGalleryCached();
  } catch {
    return { items: mapStaticItems(), migrationRequired: false };
  }
}

export async function getAdminGalleryItems(): Promise<GalleryFetchResult> {
  if (!isSupabaseConfigured()) {
    return { items: mapStaticItems(), migrationRequired: false };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("gallery_items")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      if (isMissingGalleryTable(error.message)) {
        return { items: mapStaticItems(), migrationRequired: true };
      }
      return { items: [], migrationRequired: false };
    }

    return {
      migrationRequired: false,
      items: (data ?? []).map((row) => ({
        id: String(row.id),
        image: String(row.image_url),
        alt: String(row.alt_text || row.title),
        title: String(row.title),
        category: row.category === "undangan_digital" ? "undangan_digital" : "seserahan",
        palette: String(row.palette || ""),
        materialNote: String(row.material_note || ""),
        ctaLabel: String(
          row.cta_label ||
            (row.category === "undangan_digital"
              ? "Lihat Undangan Digital"
              : "Lihat Hias dan Sewa Seserahan")
        ),
        ctaHref: String(
          row.cta_href ||
            (row.category === "undangan_digital"
              ? "/produk?kategori=undangan-digital"
              : "/produk?kategori=seserahan")
        ),
        sortOrder: Number(row.sort_order ?? 0),
        isActive: Boolean(row.is_active),
        fromDatabase: true,
      })),
    };
  } catch {
    return { items: mapStaticItems(), migrationRequired: true };
  }
}
