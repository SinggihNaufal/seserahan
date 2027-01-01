import {
  CATALOG_FILTERS,
  type CatalogFilterOption,
} from "@/lib/domain/catalogFilters";
import type { ProductWithRelations } from "@/types/database";
import { ProductCard } from "./ProductCard";

export function ProductGrid({
  products,
  catalogFilters = CATALOG_FILTERS,
}: {
  products: ProductWithRelations[];
  catalogFilters?: readonly CatalogFilterOption[];
}) {
  return (
    <div className="grid grid-cols-2 gap-x-3.5 gap-y-7 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-3 lg:gap-7">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          catalogFilters={catalogFilters}
        />
      ))}
    </div>
  );
}
