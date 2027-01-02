import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { sanitizeBrandDisplayName } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  formatDateId,
  formatRupiah,
  ORDER_STATUS_LABELS,
  RETURN_STATUS_LABELS,
} from "@/lib/domain/orders";
import { formatPercentId, PARTNER_ROLE_LABELS, type PartnerRole } from "@/lib/domain/revenueSharing";
import { EmptyState } from "@/components/ui/EmptyState";
import type { OrderStatus, ReturnStatus } from "@/types/database";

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
  send_revision_invoice: "Kirim Invoice Revisi Berbayar",
  confirm_revision_payment: "Konfirmasi Pembayaran Invoice Revisi",
  complete_invitation_revision: "Selesaikan Revisi Undangan Digital",
  cancel_invitation_revision: "Batalkan Pengajuan Revisi",
  create_gallery_item: "Tambah Foto Detail Material & Suasana",
  update_gallery_item: "Perbarui Foto Detail Material & Suasana",
  delete_gallery_item: "Hapus Foto Detail Material & Suasana",
  activate_gallery_item: "Tampilkan Foto Galeri",
  deactivate_gallery_item: "Sembunyikan Foto Galeri",
  create_catalog_filter: "Tambah Filter Produk/Galeri",
  update_catalog_filter: "Ubah Filter Produk/Galeri",
  delete_catalog_filter: "Hapus Filter Produk/Galeri",
  revenue_cost_created: "Tambah Pos Biaya Operasional",
  revenue_cost_updated: "Perbarui Pos Biaya Operasional",
  revenue_cost_deleted: "Hapus Pos Biaya Operasional",
  revenue_partner_created: "Tambah Pengelola / Investor",
  revenue_partner_updated: "Perbarui Pengelola / Investor",
  revenue_partner_deleted: "Hapus Pengelola / Investor",
  revenue_partners_distributed_evenly: "Bagi Rata Porsi Pengelola & Investor",
  revenue_partners_distributed_by_capital: "Sesuaikan Porsi Sesuai Modal Awal",
  revenue_payout_batch_created: "Kunci Arsip Pencairan Periode",
  revenue_payout_item_toggled: "Ubah Status Transfer Pencairan",
  revenue_payout_batch_deleted: "Hapus Arsip Pencairan",
};

const ENTITY_LABELS: Record<string, string> = {
  product: "Produk",
  category: "Kategori",
  order: "Pesanan",
  payment: "Pembayaran",
  invitation_revision: "Revisi Undangan",
  gallery: "Galeri",
  gallery_item: "Galeri",
  catalog_filter: "Filter Katalog",
  revenue_cost_item: "Biaya Operasional",
  revenue_partner: "Pengelola & Investor",
  revenue_payout_batch: "Arsip Pencairan",
  revenue_payout_item: "Transfer Pencairan",
};

const META_LABELS: Record<string, string> = {
  name: "Nama",
  role: "Peran",
  amountType: "Tipe Potongan",
  percent: "Persentase",
  fixedAmount: "Nominal Tetap",
  sharePercent: "Porsi Bagi Hasil",
  performanceBonus: "Bonus Gaji",
  initialCapital: "Modal Awal",
  isActive: "Status Aktif",
  count: "Jumlah Orang",
  skippedPayrollOnly: "Dilewati (Khusus Bonus Gaji)",
  percents: "Rincian Porsi",
  totalCapital: "Total Modal Awal",
  periodLabel: "Periode",
  totalDistributed: "Total Dibagikan",
  totalAmount: "Nominal Transfer",
  status: "Status",
  order_number: "No. Pesanan",
  from: "Dari Status",
  to: "Ke Status",
  service_type: "Layanan",
  damage_fee: "Denda Kerusakan",
  return_date: "Tanggal Kembali",
  return_status: "Status Pengembalian",
  live_url: "Link Undangan",
  revision_quota: "Kuota Revisi",
  revisions_used: "Revisi Terpakai",
  invoice_number: "No. Invoice",
  revision_number: "Revisi Ke",
  fee_amount: "Biaya Revisi",
  title: "Judul",
  category: "Kategori",
  product_filter: "Filter Produk",
  slug: "Slug",
};

const RUPIAH_KEYS = new Set([
  "fixedAmount",
  "performanceBonus",
  "initialCapital",
  "totalCapital",
  "totalDistributed",
  "totalAmount",
  "damage_fee",
  "fee_amount",
]);

function formatMetadataValue(key: string, value: unknown): string {
  if (value === null || value === undefined) return "-";
  if ((key === "from" || key === "to") && typeof value === "string") {
    return ORDER_STATUS_LABELS[value as OrderStatus] ?? value;
  }
  if (key === "return_status" && typeof value === "string") {
    return RETURN_STATUS_LABELS[value as ReturnStatus] ?? value;
  }
  if (key === "service_type" && typeof value === "string") {
    if (value === "seserahan") return "Hias dan Sewa Seserahan";
    if (value === "undangan_digital") return "Undangan Digital";
    return value;
  }
  if (key === "return_date" && typeof value === "string") {
    return formatDateId(value) || value;
  }
  if (key === "role" && typeof value === "string") {
    return PARTNER_ROLE_LABELS[value as PartnerRole] ?? value;
  }
  if (key === "amountType") {
    return value === "fixed" ? "Nominal Tetap (Rp)" : "Persentase (%)";
  }
  if (key === "isActive") {
    return value ? "Aktif" : "Nonaktif";
  }
  if (key === "status") {
    if (value === "paid") return "Sudah Transfer";
    if (value === "pending") return "Belum Transfer";
  }
  if (RUPIAH_KEYS.has(key) && typeof value === "number") {
    return formatRupiah(value);
  }
  if ((key === "percent" || key === "sharePercent") && typeof value === "number") {
    return formatPercentId(value);
  }
  if (key === "percents" && Array.isArray(value)) {
    return value.map((v) => formatPercentId(Number(v))).join(" · ");
  }
  if (typeof value === "boolean") return value ? "Ya" : "Tidak";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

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
          description="Perubahan status pesanan, produk, biaya operasional, gaji, dan bagi hasil oleh admin akan tercatat otomatis di sini."
        />
      ) : (
        <div className="space-y-3">
          {list.map((entry) => {
            const actor = Array.isArray(entry.admin_profile)
              ? entry.admin_profile[0]
              : entry.admin_profile;
            const actorName = sanitizeBrandDisplayName(actor?.full_name) || "Admin";
            const actionLabel = ACTION_LABELS[entry.action] || entry.action;
            const entityLabel = ENTITY_LABELS[entry.entity_type] || entry.entity_type;
            const metadataEntries =
              entry.metadata && typeof entry.metadata === "object"
                ? Object.entries(entry.metadata as Record<string, unknown>)
                : [];
            return (
              <article
                key={entry.id}
                className="rounded-[18px] border border-border bg-paper p-5 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-charcoal">
                    {actionLabel} · <span className="text-deep-sage">{entityLabel}</span>
                  </p>
                  <p className="text-xs text-muted">{formatDateId(entry.created_at, true)}</p>
                </div>
                <p className="mt-1 text-xs text-muted">Admin: {actorName}</p>
                {metadataEntries.length > 0 ? (
                  <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 rounded-lg bg-ivory px-3.5 py-2.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    {metadataEntries.map(([key, value]) => (
                      <div key={key} className="min-w-0">
                        <dt className="text-[11px] text-muted">{META_LABELS[key] || key}</dt>
                        <dd className="truncate font-medium text-charcoal">
                          {formatMetadataValue(key, value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
