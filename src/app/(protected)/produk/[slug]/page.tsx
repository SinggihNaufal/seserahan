import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductPurchasePanel } from "@/components/product/ProductPurchasePanel";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { requireUser } from "@/lib/auth/guards";
import { getProductBySlug } from "@/lib/data/catalog";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: slug
      .split("-")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" "),
  };
}

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await requireUser(`/produk/${slug}`);

  const { product, related } = await getProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const isInvitation = product.product_type === "undangan_digital";
  const categoryHref = isInvitation
    ? "/produk?kategori=undangan-digital"
    : "/produk?kategori=seserahan";
  const categoryName =
    product.category?.name || (isInvitation ? "Undangan Digital" : "Seserahan");

  return (
    <div className="page-container py-8 lg:py-14">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="hover:text-deep-sage">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <Link href={categoryHref} className="hover:text-deep-sage">
          {categoryName}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span aria-current="page" className="font-medium text-charcoal">
          {product.name}
        </span>
      </nav>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[55%_1fr] lg:items-start lg:gap-12">
        <ProductGallery
          productName={product.name}
          productSlug={product.slug}
          productType={product.product_type}
          coverImage={product.cover_image}
          images={product.images ?? []}
        />
        <ProductPurchasePanel product={product} />
      </div>

      {related.length > 0 ? (
        <section className="mt-16 border-t border-border pt-12">
          <h2 className="editorial-heading text-3xl">Pilihan Terkait</h2>
          <div className="mt-6">
            <ProductGrid products={related} />
          </div>
        </section>
      ) : null}
    </div>
  );
}
