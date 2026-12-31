import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { sanitizeBrandDisplayName } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { formatDateId } from "@/lib/domain/orders";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = {
  title: "Log Aktivitas Admin",
};

export const dynamic = "force-dynamic";

const ACTION_LABELS: Record<string, string> = {
  create_product: "Tambah Produk",
  update_product: "Perbarui Produk",
  delete_product: "Hapus Produk",
  activate_product: "Aktifkan Produk",
  deactivate_product: "Nonaktifkan Produk",
  feature_product: "Tandai Favorit Beranda",
  unfeature_product: "Hapus Favorit Beranda",
  create_category: "Tambah Kategori",
  update_category: "Perbarui Kategori",
  delete_category: "Hapus Kategori",
  activate_category: "Aktifkan Kategori",
  deactivate_category: "Nonaktifkan Kategori",
  update_order_status: "Ubah Status Pesanan",
  confirm_payment: "Konfirmasi Pembayaran Lunas",
  update_return_status: "Perbarui Pengembalian Sewa",
  update_invitation_delivery: "Kirim Link & Revisi Undangan Digital",
  create_gallery_item: "Tambah Foto Detail Material & Suasana",
  update_gallery_item: "Perbarui Foto Detail Material & Suasana",
  delete_gallery_item: "Hapus Foto Detail Material & Suasana",
  activate_gallery_item: "Tampilkan Foto Galeri",
  deactivate_gallery_item: "Sembunyikan Foto Galeri",
};

export default async function AdminLogsPage() {
  await requireAdmin("/admin/log-aktivitas");
  const supabase = await createClient();

  const { data: logs } = await supabase
    .from("admin_logs")
    .select("*, admin_profile:profiles(full_name)")
    .order("created_at", { ascending: false })
    .limit(100);

  const list = logs ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="editorial-heading text-3xl sm:text-4xl">Log Aktivitas</h1>
      </header>

      {list.length === 0 ? (
        <EmptyState
          title="Belum ada aktivitas tercatat"
          description="Perubahan status pesanan, produk, dan kategori oleh admin akan tercatat otomatis di sini."
        />
      ) : (
        <div className="space-y-3">
          {list.map((entry) => {
            const actor = Array.isArray(entry.admin_profile)
              ? entry.admin_profile[0]
              : entry.admin_profile;
            const actorName = sanitizeBrandDisplayName(actor?.full_name) || "Admin";
            const actionLabel = ACTION_LABELS[entry.action] || entry.action;
            return (
              <article
                key={entry.id}
                className="rounded-[18px] border border-border bg-paper p-5 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-charcoal">
                    {actionLabel} · <span className="text-deep-sage capitalize">{entry.entity_type}</span>
                  </p>
                  <p className="text-xs text-muted">{formatDateId(entry.created_at, true)}</p>
                </div>
                <p className="mt-1 text-xs text-muted">Admin: {actorName}</p>
                {entry.metadata && Object.keys(entry.metadata).length > 0 ? (
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-ivory p-3 font-sans text-xs text-charcoal">
                    {JSON.stringify(entry.metadata, null, 2)}
                  </pre>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
