import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { GalleryManager } from "@/components/admin/GalleryManager";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminCatalogFilters } from "@/lib/data/filters";
import { getAdminGalleryItems } from "@/lib/data/gallery";

export const metadata: Metadata = {
  title: "Detail Material & Suasana",
};

export const dynamic = "force-dynamic";

export default async function AdminGalleryPage() {
  await requireAdmin("/admin/galeri");
  const [{ items, migrationRequired }, catalogFilters] = await Promise.all([
    getAdminGalleryItems(),
    getAdminCatalogFilters(),
  ]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="editorial-heading text-3xl sm:text-4xl">Detail Material &amp; Suasana</h1>
        <Link
          href="/galeri"
          target="_blank"
          className="button-secondary shrink-0 text-sm"
        >
          <span>Lihat di Website</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </header>

      <GalleryManager
        items={items}
        catalogFilters={catalogFilters}
        migrationRequired={migrationRequired}
      />
    </div>
  );
}
