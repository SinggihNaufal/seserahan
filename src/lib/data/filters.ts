import "server-only";
import { unstable_cache } from "next/cache";
import {
  CATALOG_FILTER_SLUG_PREFIX,
  CATALOG_FILTERS,
  parseFilterCategoryRow,
  type CatalogFilterOption,
  type ManagedCatalogFilter,
} from "@/lib/domain/catalogFilters";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

function mapDefaultAdminFilters(): ManagedCatalogFilter[] {
  return CATALOG_FILTERS.map((opt, idx) => ({
    ...opt,
    id: `default:${opt.key}`,
    sortOrder: idx + 1,
    fromDatabase: false,
  }));
}

const fetchPublicCatalogFiltersCached = unstable_cache(
  async (): Promise<CatalogFilterOption[]> => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, slug, description, sort_order, is_active")
      .like("slug", `${CATALOG_FILTER_SLUG_PREFIX}%`)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    if (!data || data.length === 0) {
      return [...CATALOG_FILTERS];
    }

    const parsed: CatalogFilterOption[] = [];
    for (const row of data) {
      const opt = parseFilterCategoryRow(row);
      if (opt) {
        parsed.push({
          key: opt.key,
          category: opt.category,
          label: opt.label,
          keywords: opt.keywords,
        });
      }
    }
    return parsed;
  },
  ["public-catalog-filters"],
  { revalidate: 60, tags: ["filters"] }
);

export async function getPublicCatalogFilters(): Promise<CatalogFilterOption[]> {
  if (!isSupabaseConfigured()) {
    return [...CATALOG_FILTERS];
  }
  try {
    return await fetchPublicCatalogFiltersCached();
  } catch {
    return [...CATALOG_FILTERS];
  }
}

export async function getAdminCatalogFilters(): Promise<ManagedCatalogFilter[]> {
  if (!isSupabaseConfigured()) {
    return mapDefaultAdminFilters();
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, slug, description, sort_order, is_active")
      .like("slug", `${CATALOG_FILTER_SLUG_PREFIX}%`)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (error || !data || data.length === 0) {
      return mapDefaultAdminFilters();
    }

    const parsed: ManagedCatalogFilter[] = [];
    for (const row of data) {
      const opt = parseFilterCategoryRow(row);
      if (opt) {
        parsed.push({
          ...opt,
          fromDatabase: true,
        });
      }
    }
    return parsed;
  } catch {
    return mapDefaultAdminFilters();
  }
}
