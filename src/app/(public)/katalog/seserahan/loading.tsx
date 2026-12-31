import { ProductGridSkeleton } from "@/components/ui/LoadingSkeleton";

export default function SeserahanLoading() {
  return (
    <div className="page-container py-10 lg:py-16">
      <div className="mb-8 h-24 max-w-xl animate-pulse rounded-xl bg-surface-subtle" />
      <ProductGridSkeleton count={6} />
    </div>
  );
}
