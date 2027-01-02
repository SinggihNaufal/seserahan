import "server-only";
import { unstable_cache } from "next/cache";
import { getAdminCatalogFilters, getPublicCatalogFilters } from "@/lib/data/filters";
import { STUDIO_GALLERY_ITEMS, type StudioGalleryItem } from "@/lib/data/studioContent";
import {
  buildFilteredCatalogHref,
  buildGalleryCtaLabel,
  hasStructuredGallerySpecs,
  parseGalleryFilterFromHref,
  parseGallerySpecs,
  type CatalogFilterOption,
} from "@/lib/domain/catalogFilters";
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

function mapStaticItems(activeFilters: readonly CatalogFilterOption[]): ManagedGalleryItem[] {
  return STUDIO_GALLERY_ITEMS.map((item, idx) => ({
    ...item,
    ctaLabel: buildGalleryCtaLabel(item.category, item.filterKey, activeFilters),
    ctaHref: buildFilteredCatalogHref(item.category, item.filterKey, activeFilters),
    sortOrder: idx + 1,
    isActive: true,
    fromDatabase: false,
  }));
}

function isMissingGalleryTable(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("gallery_items") &&
    (lower.includes("does not exist") || lower.includes("schema cache"))
  );
}

function isGenericLegacyHref(href: string): boolean {
  const clean = href.trim();
  return (
    !clean ||
    clean === "/produk" ||
    clean === "/produk?kategori=seserahan" ||
    clean === "/produk?kategori=undangan-digital" ||
    clean.startsWith("/undangan/")
  );
}

function mapGalleryRow(
  row: Record<string, unknown>,
  activeFilters: readonly CatalogFilterOption[]
): ManagedGalleryItem {
  const category = row.category === "undangan_digital" ? "undangan_digital" : "seserahan";
  const title = String(row.title || "");
  const image = String(row.image_url || "");
  const rawNote = String(row.material_note || "");
  const rawHref = String(row.cta_href || "");

  const preset = STUDIO_GALLERY_ITEMS.find(
    (it) =>
      it.title.toLowerCase() === title.trim().toLowerCase() ||
      (image && it.image === image && it.category === category)
  );

  const isStructured = hasStructuredGallerySpecs(rawNote);
  const specs = parseGallerySpecs(rawNote, isStructured ? undefined : preset);
  const hrefFilter = parseGalleryFilterFromHref(rawHref, category, activeFilters);
  const filterKey =
    hrefFilter ||
    (!isStructured && isGenericLegacyHref(rawHref) ? preset?.filterKey ?? "" : "");

  return {
    id: String(row.id),
    image,
    alt: String(row.alt_text || title),
    title,
    category,
    palette: String(row.palette || ""),
    materials: specs.materials,
    tools: specs.tools,
    extraNote: specs.extraNote,
    materialNote: specs.extraNote || rawNote,
    filterKey,
    ctaLabel: buildGalleryCtaLabel(category, filterKey, activeFilters),
    ctaHref: buildFilteredCatalogHref(category, filterKey, activeFilters),
    sortOrder: Number(row.sort_order ?? 0),
    isActive: Boolean(row.is_active),
    fromDatabase: true,
  };
}

const fetchPublicGalleryRowsCached = unstable_cache(
  async (): Promise<{ rows: Record<string, unknown>[]; migrationRequired: boolean }> => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("gallery_items")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      if (isMissingGalleryTable(error.message)) {
        return { rows: [], migrationRequired: true };
      }
      throw new Error(error.message);
    }

    return {
      rows: (data ?? []) as Record<string, unknown>[],
      migrationRequired: false,
    };
  },
  ["public-gallery-items-raw"],
  { revalidate: 60, tags: ["gallery"] }
);

export async function getPublicGalleryItems(): Promise<GalleryFetchResult> {
  const activeFilters = await getPublicCatalogFilters();
  if (!isSupabaseConfigured()) {
    return { items: mapStaticItems(activeFilters), migrationRequired: false };
  }

  try {
    const { rows, migrationRequired } = await fetchPublicGalleryRowsCached();
    if (migrationRequired) {
      return { items: mapStaticItems(activeFilters), migrationRequired: true };
    }
    if (rows.length === 0) {
      return { items: [], migrationRequired: false };
    }
    return {
      migrationRequired: false,
      items: rows.map((row) => mapGalleryRow(row, activeFilters)),
    };
  } catch {
    return { items: mapStaticItems(activeFilters), migrationRequired: false };
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getAdminGalleryItems(): Promise<GalleryFetchResult> {
  const activeFilters = await getAdminCatalogFilters();
  if (!isSupabaseConfigured()) {
    return { items: mapStaticItems(activeFilters), migrationRequired: false };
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
        return { items: mapStaticItems(activeFilters), migrationRequired: true };
      }
      return { items: [], migrationRequired: false };
    }

    return {
      migrationRequired: false,
      items: (data ?? []).map((row) =>
        mapGalleryRow(row as Record<string, unknown>, activeFilters)
      ),
    };
  } catch {
    return { items: [], migrationRequired: false };
  }
}

export async function getAdminGalleryItemById(
  id: string
): Promise<{ item: ManagedGalleryItem | null; migrationRequired: boolean }> {
  if (!UUID_RE.test(id) || !isSupabaseConfigured()) {
    return { item: null, migrationRequired: false };
  }

  try {
    const supabase = await createClient();
    const [{ data, error }, activeFilters] = await Promise.all([
      supabase.from("gallery_items").select("*").eq("id", id).maybeSingle(),
      getAdminCatalogFilters(),
    ]);

    if (error) {
      if (isMissingGalleryTable(error.message)) {
        return { item: null, migrationRequired: true };
      }
      return { item: null, migrationRequired: false };
    }

    if (!data) {
      return { item: null, migrationRequired: false };
    }

    return {
      item: mapGalleryRow(data as Record<string, unknown>, activeFilters),
      migrationRequired: false,
    };
  } catch {
    return { item: null, migrationRequired: false };
  }
}
