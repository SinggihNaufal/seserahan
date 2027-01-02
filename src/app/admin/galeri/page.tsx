import type { Metadata } from "next";
import { GalleryManager } from "@/components/admin/GalleryManager";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminCatalogFilters } from "@/lib/data/filters";
import { getAdminGalleryItems } from "@/lib/data/gallery";

export const metadata: Metadata = {
  title: "Detail Material & Suasana",
};

export const dynamic = "force-dynamic";

export default async function AdminGalleryPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requireAdmin("/admin/galeri");
  const [params, { items, migrationRequired }, catalogFilters] = await Promise.all([
    searchParams,
    getAdminGalleryItems(),
    getAdminCatalogFilters(),
  ]);

  return (
    <GalleryManager
      items={items}
      catalogFilters={catalogFilters}
      migrationRequired={migrationRequired}
      saved={params.saved}
    />
  );
}
