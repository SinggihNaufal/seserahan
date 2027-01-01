import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminCatalogFilters } from "@/lib/data/filters";
import { isMainCategorySlug } from "@/lib/domain/catalogFilters";
import { createClient } from "@/lib/supabase/server";
import { ProductForm } from "@/components/admin/ProductForm";
import type { Category, ProductWithRelations } from "@/types/database";

export const metadata: Metadata = {
  title: "Edit Produk",
};

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdmin(`/admin/produk/${id}/edit`);
  const supabase = await createClient();

  const [{ data: product }, { data: categories }, catalogFilters] = await Promise.all([
    supabase
      .from("products")
      .select("*, variants:product_variants(*), images:product_images(*)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("categories").select("*").order("sort_order", { ascending: true }),
    getAdminCatalogFilters(),
  ]);

  if (!product) {
    notFound();
  }

  if (Array.isArray(product.images)) {
    product.images.sort(
      (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order
    );
  }

  const mainCategories = ((categories ?? []) as Category[]).filter((c) =>
    isMainCategorySlug(c.slug)
  );

  return (
    <div className="space-y-6">
      <Link
        href="/admin/produk"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted hover:text-charcoal"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke daftar produk
      </Link>
      <h1 className="editorial-heading text-3xl sm:text-4xl">Edit Produk</h1>
      <ProductForm
        categories={mainCategories}
        catalogFilters={catalogFilters}
        product={product as ProductWithRelations}
      />
    </div>
  );
}
