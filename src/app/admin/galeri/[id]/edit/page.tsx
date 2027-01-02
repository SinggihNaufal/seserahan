import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { GalleryForm } from "@/components/admin/GalleryForm";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminCatalogFilters } from "@/lib/data/filters";
import { getAdminGalleryItemById } from "@/lib/data/gallery";

export const metadata: Metadata = {
  title: "Edit Foto Galeri",
};

export const dynamic = "force-dynamic";

export default async function EditGalleryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdmin(`/admin/galeri/${id}/edit`);

  const [{ item, migrationRequired }, catalogFilters] = await Promise.all([
    getAdminGalleryItemById(id),
    getAdminCatalogFilters(),
  ]);

  if (!item) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin/galeri"
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted hover:text-charcoal"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Kembali ke daftar galeri
      </Link>
      <h1 className="editorial-heading text-3xl sm:text-4xl">Edit Foto Galeri</h1>
      <GalleryForm
        catalogFilters={catalogFilters}
        item={item}
        migrationRequired={migrationRequired}
      />
    </div>
  );
}
