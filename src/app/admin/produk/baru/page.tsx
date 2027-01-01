import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminCatalogFilters } from "@/lib/data/filters";
import { isMainCategorySlug } from "@/lib/domain/catalogFilters";
import { createClient } from "@/lib/supabase/server";
import { ProductForm } from "@/components/admin/ProductForm";
import type { Category, ProductType } from "@/types/database";

export const metadata: Metadata = {
  title: "Tambah Produk",
};

export const dynamic = "force-dynamic";

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ tipe?: string }>;
}) {
  const params = await searchParams;
  const defaultType: ProductType =
    params.tipe === "undangan_digital" ? "undangan_digital" : "seserahan";

  await requireAdmin("/admin/produk/baru");
  const supabase = await createClient();
  const [{ data: categories }, catalogFilters] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order", { ascending: true }),
    getAdminCatalogFilters(),
  ]);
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
      <h1 className="editorial-heading text-3xl sm:text-4xl">
        {defaultType === "undangan_digital"
          ? "Tambah Undangan Digital"
          : "Tambah Paket Hias dan Sewa Seserahan"}
      </h1>
      <ProductForm
        categories={mainCategories}
        catalogFilters={catalogFilters}
        defaultProductType={defaultType}
      />
    </div>
  );
}
