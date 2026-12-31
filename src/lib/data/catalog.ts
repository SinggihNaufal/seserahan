import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { MAX_PRODUCT_IMAGES } from "@/lib/domain/orders";
import type { CatalogSuggestion } from "@/lib/domain/search";
import type { Category, ProductType, ProductWithRelations } from "@/types/database";

function sortProductImages<T extends ProductWithRelations>(rows: T[]): T[] {
  return rows.map((row) => ({
    ...row,
    images: Array.isArray(row.images)
      ? [...row.images]
          .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
          .slice(0, MAX_PRODUCT_IMAGES)
      : [],
  }));
}

export interface CatalogQueryParams {
  categorySlug: string;
  productType: ProductType;
  q?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export interface CatalogQueryResult {
  configured: boolean;
  error: string | null;
  category: Category | null;
  products: ProductWithRelations[];
  totalCount: number;
  page: number;
  totalPages: number;
}

export async function getFeaturedProducts(limit = 6): Promise<{
  configured: boolean;
  error: string | null;
  products: ProductWithRelations[];
}> {
  if (!isSupabaseConfigured()) {
    return { configured: false, error: null, products: [] };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("products")
      .select("*, category:categories(*), images:product_images(id, product_id, image_url, alt_text, sort_order)")
      .eq("is_active", true)
      .eq("is_featured", true)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      return {
        configured: true,
        error: "Gagal memuat daftar produk unggulan. Silakan coba muat ulang halaman.",
        products: [],
      };
    }

    return {
      configured: true,
      error: null,
      products: sortProductImages((data ?? []) as ProductWithRelations[]),
    };
  } catch {
    return {
      configured: true,
      error: "Terjadi kendala saat menghubungkan ke database katalog.",
      products: [],
    };
  }
}

export async function getCatalogProducts(params: CatalogQueryParams): Promise<CatalogQueryResult> {
  const pageSize = params.pageSize ?? 9;
  const page = Math.max(1, Number.isFinite(params.page) ? Number(params.page) : 1);

  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      error: null,
      category: null,
      products: [],
      totalCount: 0,
      page: 1,
      totalPages: 1,
    };
  }

  try {
    const supabase = await createClient();

    const { data: category } = await supabase
      .from("categories")
      .select("*")
      .eq("slug", params.categorySlug)
      .eq("is_active", true)
      .maybeSingle();

    let query = supabase
      .from("products")
      .select("*, category:categories(*), images:product_images(id, product_id, image_url, alt_text, sort_order)", { count: "exact" })
      .eq("is_active", true)
      .eq("product_type", params.productType);

    if (category?.id) {
      query = query.eq("category_id", category.id);
    }

    const searchTerm = params.q?.trim();
    if (searchTerm) {
      const escaped = searchTerm.replace(/[%_,]/g, "");
      if (escaped) {
        query = query.or(`name.ilike.%${escaped}%,short_description.ilike.%${escaped}%`);
      }
    }

    switch (params.sort) {
      case "price_asc":
        query = query.order("base_price", { ascending: true });
        break;
      case "price_desc":
        query = query.order("base_price", { ascending: false });
        break;
      default:
        query = query.order("created_at", { ascending: false });
        break;
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await query.range(from, to);

    if (error) {
      return {
        configured: true,
        error: "Daftar produk belum dapat dimuat. Silakan coba kembali beberapa saat lagi.",
        category: (category as Category | null) ?? null,
        products: [],
        totalCount: 0,
        page,
        totalPages: 1,
      };
    }

    const totalCount = count ?? 0;
    return {
      configured: true,
      error: null,
      category: (category as Category | null) ?? null,
      products: sortProductImages((data ?? []) as ProductWithRelations[]),
      totalCount,
      page,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  } catch {
    return {
      configured: true,
      error: "Koneksi katalog mengalami kendala. Periksa konfigurasi database dan coba lagi.",
      category: null,
      products: [],
      totalCount: 0,
      page: 1,
      totalPages: 1,
    };
  }
}

export interface UnifiedCatalogParams {
  categoryFilter?: "semua" | "seserahan" | "undangan-digital";
  q?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export async function getUnifiedCatalogProducts(
  params: UnifiedCatalogParams
): Promise<CatalogQueryResult> {
  const pageSize = params.pageSize ?? 9;
  const page = Math.max(1, Number.isFinite(params.page) ? Number(params.page) : 1);
  const filter = params.categoryFilter ?? "semua";

  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      error: null,
      category: null,
      products: [],
      totalCount: 0,
      page: 1,
      totalPages: 1,
    };
  }

  try {
    const supabase = await createClient();

    let query = supabase
      .from("products")
      .select("*, category:categories(*), images:product_images(id, product_id, image_url, alt_text, sort_order)", { count: "exact" })
      .eq("is_active", true);

    if (filter === "seserahan") {
      query = query.eq("product_type", "seserahan");
    } else if (filter === "undangan-digital") {
      query = query.eq("product_type", "undangan_digital");
    }

    const searchTerm = params.q?.trim();
    if (searchTerm) {
      const escaped = searchTerm.replace(/[%_,]/g, "");
      if (escaped) {
        query = query.or(`name.ilike.%${escaped}%,short_description.ilike.%${escaped}%`);
      }
    }

    switch (params.sort) {
      case "price_asc":
        query = query.order("base_price", { ascending: true });
        break;
      case "price_desc":
        query = query.order("base_price", { ascending: false });
        break;
      default:
        query = query.order("is_featured", { ascending: false }).order("created_at", { ascending: false });
        break;
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await query.range(from, to);

    if (error) {
      return {
        configured: true,
        error: "Daftar produk belum dapat dimuat. Silakan coba kembali beberapa saat lagi.",
        category: null,
        products: [],
        totalCount: 0,
        page,
        totalPages: 1,
      };
    }

    const totalCount = count ?? 0;
    return {
      configured: true,
      error: null,
      category: null,
      products: sortProductImages((data ?? []) as ProductWithRelations[]),
      totalCount,
      page,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  } catch {
    return {
      configured: true,
      error: "Koneksi katalog mengalami kendala. Periksa konfigurasi database dan coba lagi.",
      category: null,
      products: [],
      totalCount: 0,
      page: 1,
      totalPages: 1,
    };
  }
}

export async function getActiveCatalogSuggestions(
  categoryFilter: "semua" | "seserahan" | "undangan-digital" = "semua"
): Promise<CatalogSuggestion[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const supabase = await createClient();
    let query = supabase
      .from("products")
      .select("id, slug, name, short_description, product_type, base_price")
      .eq("is_active", true)
      .order("is_featured", { ascending: false })
      .order("name", { ascending: true });

    if (categoryFilter === "seserahan") {
      query = query.eq("product_type", "seserahan");
    } else if (categoryFilter === "undangan-digital") {
      query = query.eq("product_type", "undangan_digital");
    }

    const { data, error } = await query;
    if (error || !data) return [];

    return data.map((row) => ({
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      shortDescription: String(row.short_description || ""),
      productType: row.product_type as ProductType,
      basePrice: Number(row.base_price || 0),
    }));
  } catch {
    return [];
  }
}

export async function getProductBySlug(slug: string): Promise<{
  product: ProductWithRelations | null;
  related: ProductWithRelations[];
}> {
  if (!isSupabaseConfigured()) {
    return { product: null, related: [] };
  }

  const supabase = await createClient();
  const { data: product } = await supabase
    .from("products")
    .select("*, category:categories(*), images:product_images(*), variants:product_variants(*)")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!product) {
    return { product: null, related: [] };
  }

  const typed = product as ProductWithRelations;
  typed.images = (typed.images ?? [])
    .sort((a, b) => a.sort_order - b.sort_order)
    .slice(0, MAX_PRODUCT_IMAGES);
  typed.variants = (typed.variants ?? [])
    .filter((v) => v.is_active)
    .sort((a, b) => Number(a.price) - Number(b.price));

  const { data: related } = await supabase
    .from("products")
    .select("*, category:categories(*), images:product_images(id, product_id, image_url, alt_text, sort_order)")
    .eq("is_active", true)
    .eq("product_type", typed.product_type)
    .neq("id", typed.id)
    .limit(3);

  return {
    product: typed,
    related: sortProductImages((related ?? []) as ProductWithRelations[]),
  };
}
