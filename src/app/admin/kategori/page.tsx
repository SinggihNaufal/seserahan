import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { CategoryCreateForm } from "@/components/admin/CategoryCreateForm";
import { CategoryDeleteButton } from "@/components/admin/CategoryDeleteButton";
import { CategoryEditForm } from "@/components/admin/CategoryEditForm";
import { CategoryStatusToggle } from "@/components/admin/CategoryStatusToggle";

export const metadata: Metadata = {
  title: "Kelola Kategori",
};

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  await requireAdmin("/admin/kategori");
  const supabase = await createClient();
  const [{ data: categories }, { data: products }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order", { ascending: true }),
    supabase.from("products").select("id, category_id"),
  ]);

  const countMap = new Map<string, number>();
  for (const p of products ?? []) {
    countMap.set(p.category_id, (countMap.get(p.category_id) ?? 0) + 1);
  }

  const list = categories ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="editorial-heading text-3xl sm:text-4xl">Kategori</h1>
      </header>

      <CategoryCreateForm />

      <div className="space-y-3">
        {list.map((cat) => {
          const count = countMap.get(cat.id) ?? 0;
          return (
            <article
              key={cat.id}
              className="rounded-[18px] border border-border bg-paper p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-charcoal">{cat.name}</h2>
                    <span className="status-badge bg-pistachio text-success-ink">
                      {count} produk
                    </span>
                    <span
                      className={`status-badge ${
                        cat.is_active
                          ? "bg-success-bg text-success-ink"
                          : "bg-surface-subtle text-muted"
                      }`}
                    >
                      {cat.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  {cat.description ? (
                    <p className="mt-1 text-sm text-muted">{cat.description}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryStatusToggle
                    categoryId={cat.id}
                    categoryName={cat.name}
                    isActive={cat.is_active}
                  />
                  <CategoryDeleteButton categoryId={cat.id} categoryName={cat.name} />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-start gap-2">
                <CategoryEditForm
                  id={cat.id}
                  name={cat.name}
                  slug={cat.slug}
                  description={cat.description || ""}
                  sortOrder={Number(cat.sort_order || 0)}
                  isActive={Boolean(cat.is_active)}
                />
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
