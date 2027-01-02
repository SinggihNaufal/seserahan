import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GalleryForm } from "@/components/admin/GalleryForm";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminCatalogFilters } from "@/lib/data/filters";
import { getAdminGalleryItems } from "@/lib/data/gallery";
import type { ProductType } from "@/types/database";

export const metadata: Metadata = {
  title: "Tambah Foto Galeri",
};

export const dynamic = "force-dynamic";

export default async function NewGalleryPage({
  searchParams,
}: {
  searchParams: Promise<{ tipe?: string }>;
}) {
  const params = await searchParams;
  const defaultCategory: ProductType =
    params.tipe === "undangan_digital" ? "undangan_digital" : "seserahan";

  await requireAdmin("/admin/galeri/baru");
  const [{ items, migrationRequired }, catalogFilters] = await Promise.all([
    getAdminGalleryItems(),
    getAdminCatalogFilters(),
  ]);

  return (
    <div className="space-y-6">
      <Link
        href="/admin/galeri"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted hover:text-charcoal"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke daftar galeri
      </Link>
      <h1 className="editorial-heading text-3xl sm:text-4xl">
        {defaultCategory === "undangan_digital"
          ? "Tambah Foto Undangan Digital"
          : "Tambah Foto Hias dan Sewa Seserahan"}
      </h1>
      <GalleryForm
        catalogFilters={catalogFilters}
        defaultCategory={defaultCategory}
        defaultSortOrder={items.length + 1}
        migrationRequired={migrationRequired}
      />
    </div>
  );
}
