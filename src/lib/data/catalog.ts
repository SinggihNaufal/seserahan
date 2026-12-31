import "server-only";
import { unstable_cache } from "next/cache";
import { MAX_PRODUCT_IMAGES } from "@/lib/domain/orders";
import type { CatalogSuggestion } from "@/lib/domain/search";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/public";
import type { Category, ProductType, ProductWithRelations } from "@/types/database";

const CATALOG_REVALIDATE_SECONDS = 60;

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

const fetchFeaturedProductsCached = unstable_cache(
  async (limit: number): Promise<ProductWithRelations[]> => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("products")
      .select(
        "*, category:categories(*), images:product_images(id, product_id, image_url, alt_text, sort_order)"
      )
      .eq("is_active", true)
      .eq("is_featured", true)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(error.message);
    }

    return sortProductImages((data ?? []) as ProductWithRelations[]);
  },
  ["catalog-featured-products"],
  { revalidate: CATALOG_REVALIDATE_SECONDS, tags: ["catalog"] }
);

export async function getFeaturedProducts(limit = 6): Promise<{
  configured: boolean;
  error: string | null;
  products: ProductWithRelations[];
}> {
  if (!isSupabaseConfigured()) {
    return { configured: false, error: null, products: [] };
  }

  try {
    const products = await fetchFeaturedProductsCached(limit);
    return { configured: true, error: null, products };
  } catch {
    return {
      configured: true,
      error: "Gagal memuat daftar produk unggulan. Silakan coba muat ulang halaman.",
      products: [],
    };
  }
}

const fetchCatalogProductsCached = unstable_cache(
  async (
    categorySlug: string,
    productType: ProductType,
    q: string,
    sort: string,
    page: number,
    pageSize: number
  ): Promise<{
    category: Category | null;
    products: ProductWithRelations[];
    totalCount: number;
  }> => {
    const supabase = createPublicClient();

    const { data: category } = await supabase
      .from("categories")
      .select("*")
      .eq("slug", categorySlug)
      .eq("is_active", true)
      .maybeSingle();

    let query = supabase
      .from("products")
      .select(
        "*, category:categories(*), images:product_images(id, product_id, image_url, alt_text, sort_order)",
        { count: "exact" }
      )
      .eq("is_active", true)
      .eq("product_type", productType);

    if (category?.id) {
      query = query.eq("category_id", category.id);
    }

    const searchTerm = q.trim();
    if (searchTerm) {
      const escaped = searchTerm.replace(/[%_,]/g, "");
      if (escaped) {
        query = query.or(`name.ilike.%${escaped}%,short_description.ilike.%${escaped}%`);
      }
    }

    switch (sort) {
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
      throw new Error(error.message);
    }

    return {
      category: (category as Category | null) ?? null,
      products: sortProductImages((data ?? []) as ProductWithRelations[]),
      totalCount: count ?? 0,
    };
  },
  ["catalog-products-by-category"],
  { revalidate: CATALOG_REVALIDATE_SECONDS, tags: ["catalog"] }
);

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
    const result = await fetchCatalogProductsCached(
      params.categorySlug,
      params.productType,
      params.q?.trim() ?? "",
      params.sort ?? "newest",
      page,
      pageSize
    );

    return {
      configured: true,
      error: null,
      category: result.category,
      products: result.products,
      totalCount: result.totalCount,
      page,
      totalPages: Math.max(1, Math.ceil(result.totalCount / pageSize)),
    };
  } catch {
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
}

export interface UnifiedCatalogParams {
  categoryFilter?: "semua" | "seserahan" | "undangan-digital";
  q?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

const fetchUnifiedCatalogCached = unstable_cache(
  async (
    filter: "semua" | "seserahan" | "undangan-digital",
    q: string,
    sort: string,
    page: number,
    pageSize: number
  ): Promise<{
    products: ProductWithRelations[];
    totalCount: number;
  }> => {
    const supabase = createPublicClient();

    let query = supabase
      .from("products")
      .select(
        "*, category:categories(*), images:product_images(id, product_id, image_url, alt_text, sort_order)",
        { count: "exact" }
      )
      .eq("is_active", true);

    if (filter === "seserahan") {
      query = query.eq("product_type", "seserahan");
    } else if (filter === "undangan-digital") {
      query = query.eq("product_type", "undangan_digital");
    }

    const searchTerm = q.trim();
    if (searchTerm) {
      const escaped = searchTerm.replace(/[%_,]/g, "");
      if (escaped) {
        query = query.or(`name.ilike.%${escaped}%,short_description.ilike.%${escaped}%`);
      }
    }

    switch (sort) {
      case "price_asc":
        query = query.order("base_price", { ascending: true });
        break;
      case "price_desc":
        query = query.order("base_price", { ascending: false });
        break;
      default:
        query = query
          .order("is_featured", { ascending: false })
          .order("created_at", { ascending: false });
        break;
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await query.range(from, to);

    if (error) {
      throw new Error(error.message);
    }

    return {
      products: sortProductImages((data ?? []) as ProductWithRelations[]),
      totalCount: count ?? 0,
    };
  },
  ["catalog-unified-products"],
  { revalidate: CATALOG_REVALIDATE_SECONDS, tags: ["catalog"] }
);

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
    const result = await fetchUnifiedCatalogCached(
      filter,
      params.q?.trim() ?? "",
      params.sort ?? "newest",
      page,
      pageSize
    );

    return {
      configured: true,
      error: null,
      category: null,
      products: result.products,
      totalCount: result.totalCount,
      page,
      totalPages: Math.max(1, Math.ceil(result.totalCount / pageSize)),
    };
  } catch {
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
}

const fetchSuggestionsCached = unstable_cache(
  async (
    categoryFilter: "semua" | "seserahan" | "undangan-digital"
  ): Promise<CatalogSuggestion[]> => {
    const supabase = createPublicClient();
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
    if (error || !data) {
      throw new Error(error?.message || "Failed to load suggestions");
    }

    return data.map((row) => ({
      id: String(row.id),
      slug: String(row.slug),
      name: String(row.name),
      shortDescription: String(row.short_description || ""),
      productType: row.product_type as ProductType,
      basePrice: Number(row.base_price || 0),
    }));
  },
  ["catalog-suggestions"],
  { revalidate: CATALOG_REVALIDATE_SECONDS, tags: ["catalog"] }
);

export async function getActiveCatalogSuggestions(
  categoryFilter: "semua" | "seserahan" | "undangan-digital" = "semua"
): Promise<CatalogSuggestion[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    return await fetchSuggestionsCached(categoryFilter);
  } catch {
    return [];
  }
}

const fetchProductBySlugCached = unstable_cache(
  async (
    slug: string
  ): Promise<{
    product: ProductWithRelations | null;
    related: ProductWithRelations[];
  }> => {
    const supabase = createPublicClient();
    const { data: product, error } = await supabase
      .from("products")
      .select("*, category:categories(*), images:product_images(*), variants:product_variants(*)")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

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
      .select(
        "*, category:categories(*), images:product_images(id, product_id, image_url, alt_text, sort_order)"
      )
      .eq("is_active", true)
      .eq("product_type", typed.product_type)
      .neq("id", typed.id)
      .limit(3);

    return {
      product: typed,
      related: sortProductImages((related ?? []) as ProductWithRelations[]),
    };
  },
  ["catalog-product-by-slug"],
  { revalidate: CATALOG_REVALIDATE_SECONDS, tags: ["catalog"] }
);

export async function getProductBySlug(slug: string): Promise<{
  product: ProductWithRelations | null;
  related: ProductWithRelations[];
}> {
  if (!isSupabaseConfigured()) {
    return { product: null, related: [] };
  }

  try {
    return await fetchProductBySlugCached(slug);
  } catch {
    return { product: null, related: [] };
  }
}
