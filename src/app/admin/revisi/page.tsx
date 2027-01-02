import type { Metadata } from "next";
import Link from "next/link";
import { AdminRevisionsManager } from "@/components/admin/AdminRevisionsManager";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireAdmin } from "@/lib/auth/guards";
import { listAllAdminInvitationRevisions } from "@/lib/data/invitationRevisions";
import {
  EXTRA_REVISION_FEE,
  formatRupiah,
  groupRevisionsByCustomer,
  isInvitationRevisionOpen,
  MAX_FREE_REVISIONS,
} from "@/lib/domain/orders";

export const metadata: Metadata = {
  title: "Revisi Undangan Digital",
};

export const dynamic = "force-dynamic";

type RevisionTabKey =
  | "semua"
  | "aksi"
  | "menunggu_invoice"
  | "menunggu_bayar"
  | "siap_dikerjakan"
  | "selesai";

type RevisionTypeFilter = "" | "gratis" | "berbayar";

export default async function AdminRevisionsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; user?: string; jenis?: string; q?: string }>;
}) {
  await requireAdmin("/admin/revisi");
  const params = await searchParams;
  const { revisions, missingTable, loadError } = await listAllAdminInvitationRevisions();

  const selectedUserId = (params.user || "").trim();
  const jenisFilter: RevisionTypeFilter =
    params.jenis === "gratis" || params.jenis === "berbayar" ? params.jenis : "";
  const q = (params.q || "").trim();
  const qLower = q.toLowerCase();

  const allCustomerGroups = groupRevisionsByCustomer(revisions);
  const customerOptions = allCustomerGroups
    .map((g) => ({
      userId: g.userId,
      name: g.customerName,
      total: g.totalRevisions,
      actionable: g.actionableCount,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "id"));

  const scopedByFilters = revisions.filter((rev) => {
    if (selectedUserId && rev.user_id !== selectedUserId) return false;
    if (jenisFilter === "gratis" && rev.is_paid_extra) return false;
    if (jenisFilter === "berbayar" && !rev.is_paid_extra) return false;
    if (qLower) {
      const hay = [
        rev.customer_name,
        rev.customer_phone,
        rev.customer_email,
        rev.order_number,
        rev.invoice_number || "",
        rev.request_note,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  const needsInvoice = scopedByFilters.filter(
    (r) => r.is_paid_extra && r.status === "requested"
  );
  const awaitingPay = scopedByFilters.filter(
    (r) => r.is_paid_extra && r.status === "invoice_sent"
  );
  const readyWork = scopedByFilters.filter(
    (r) =>
      (!r.is_paid_extra && r.status === "requested") ||
      (r.is_paid_extra && r.status === "paid")
  );
  const completed = scopedByFilters.filter((r) => r.status === "completed");
  const needsAction = scopedByFilters.filter((r) => isInvitationRevisionOpen(r.status));

  const actionableCustomersCount = allCustomerGroups.filter((g) => g.actionableCount > 0).length;

  const rawTab = params.tab || (selectedUserId ? "semua" : "aksi");
  const tab: RevisionTabKey =
    rawTab === "semua" ||
    rawTab === "aksi" ||
    rawTab === "menunggu_invoice" ||
    rawTab === "menunggu_bayar" ||
    rawTab === "siap_dikerjakan" ||
    rawTab === "selesai"
      ? rawTab
      : "aksi";

  const filtered =
    tab === "semua"
      ? scopedByFilters
      : tab === "menunggu_invoice"
        ? needsInvoice
        : tab === "menunggu_bayar"
          ? awaitingPay
          : tab === "siap_dikerjakan"
            ? readyWork
            : tab === "selesai"
              ? completed
              : needsAction;

  const grouped = groupRevisionsByCustomer(filtered);
  const hasActiveFilter = Boolean(selectedUserId || jenisFilter || q);

  function buildTabHref(nextTab: RevisionTabKey) {
    const p = new URLSearchParams();
    if (nextTab !== "aksi") p.set("tab", nextTab);
    if (selectedUserId) p.set("user", selectedUserId);
    if (jenisFilter) p.set("jenis", jenisFilter);
    if (q) p.set("q", q);
    const qs = p.toString();
    return qs ? `/admin/revisi?${qs}` : "/admin/revisi";
  }

  const tabs: { key: RevisionTabKey; label: string; count: number }[] = [
    { key: "aksi", label: "Perlu Aksi", count: needsAction.length },
    { key: "menunggu_invoice", label: "Perlu Invoice", count: needsInvoice.length },
    { key: "menunggu_bayar", label: "Menunggu Bayar", count: awaitingPay.length },
    { key: "siap_dikerjakan", label: "Siap Dikerjakan", count: readyWork.length },
    { key: "selesai", label: "Selesai", count: completed.length },
    { key: "semua", label: "Semua", count: scopedByFilters.length },
  ];

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="editorial-heading text-3xl sm:text-4xl">Revisi Undangan</h1>
        <p className="text-sm text-muted">
          Dikelompokkan per pembeli dan nomor pesanan agar mudah dilacak. Kuota otomatis{" "}
          {MAX_FREE_REVISIONS}x revisi gratis; tambahan dikenakan{" "}
          {formatRupiah(EXTRA_REVISION_FEE)} per revisi via invoice QRIS sebelum pengerjaan.
        </p>
      </header>

      {loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
        >
          Gagal memuat data revisi dari database. Silakan muat ulang halaman.
        </div>
      ) : null}

      {missingTable ? (
        <div
          role="alert"
          className="rounded-[14px] border border-warning bg-warning-bg px-5 py-3.5 text-sm text-warning-ink"
        >
          Tabel <code>invitation_revisions</code> belum tersedia di Supabase. Jalankan file
          migrasi SQL <code>supabase/migrations/0012_invitation_revisions.sql</code> di SQL
          Editor Supabase untuk mengaktifkan antrian revisi dan invoice QRIS berbayar.
        </div>
      ) : null}

      <section
        aria-label="Ringkasan revisi"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        <div className="rounded-[14px] border border-border bg-paper p-4">
          <p className="text-xs font-medium text-muted">Pembeli Perlu Aksi</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-charcoal">
            {actionableCustomersCount}
          </p>
        </div>
        <div className="rounded-[14px] border border-border bg-paper p-4">
          <p className="text-xs font-medium text-muted">Perlu Invoice</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-charcoal">
            {needsInvoice.length}
          </p>
        </div>
        <div className="rounded-[14px] border border-border bg-paper p-4">
          <p className="text-xs font-medium text-muted">Menunggu Bayar</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-charcoal">
            {awaitingPay.length}
          </p>
        </div>
        <div className="rounded-[14px] border border-border bg-paper p-4">
          <p className="text-xs font-medium text-muted">Siap Dikerjakan</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-charcoal">
            {readyWork.length}
          </p>
        </div>
      </section>

      {revisions.length > 0 ? (
        <form
          method="get"
          action="/admin/revisi"
          className="grid grid-cols-1 gap-3 rounded-[14px] border border-border bg-paper p-4 sm:grid-cols-[1.2fr_0.8fr_1.2fr_auto] sm:items-end"
        >
          {tab !== "aksi" ? <input type="hidden" name="tab" value={tab} /> : null}
          <div>
            <label
              htmlFor="rev-filter-user"
              className="mb-1 block text-xs font-medium text-charcoal"
            >
              Pembeli
            </label>
            <select
              id="rev-filter-user"
              name="user"
              defaultValue={selectedUserId}
              className="form-field"
            >
              <option value="">Semua pembeli ({customerOptions.length})</option>
              {customerOptions.map((opt) => (
                <option key={opt.userId} value={opt.userId}>
                  {opt.name} ({opt.total} revisi
                  {opt.actionable > 0 ? `, ${opt.actionable} aktif` : ""})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="rev-filter-jenis"
              className="mb-1 block text-xs font-medium text-charcoal"
            >
              Jenis Revisi
            </label>
            <select
              id="rev-filter-jenis"
              name="jenis"
              defaultValue={jenisFilter}
              className="form-field"
            >
              <option value="">Semua jenis</option>
              <option value="gratis">Gratis (1-3)</option>
              <option value="berbayar">Berbayar (Rp25.000+)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="rev-filter-q"
              className="mb-1 block text-xs font-medium text-charcoal"
            >
              Cari nama / pesanan / invoice
            </label>
            <input
              id="rev-filter-q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Contoh: WA-2027... atau Nadia"
              className="form-field"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="submit" className="button-primary !min-h-[44px] text-xs">
              Filter
            </button>
            {hasActiveFilter ? (
              <Link
                href={tab !== "aksi" ? `/admin/revisi?tab=${tab}` : "/admin/revisi"}
                className="button-secondary !min-h-[44px] text-xs"
              >
                Reset
              </Link>
            ) : null}
          </div>
        </form>
      ) : null}

      <div className="border-b border-border">
        <nav
          aria-label="Filter status revisi"
          className="flex flex-wrap items-center gap-x-5 gap-y-1"
        >
          {tabs.map((item) => {
            const active = tab === item.key;
            return (
              <Link
                key={item.key}
                href={buildTabHref(item.key)}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center border-b-2 text-[11px] font-medium tracking-[0.12em] whitespace-nowrap uppercase transition-colors ${
                  active
                    ? "border-deep-sage text-deep-sage"
                    : "border-transparent text-muted hover:text-charcoal"
                }`}
              >
                {item.label} ({item.count})
              </Link>
            );
          })}
        </nav>
      </div>

      {grouped.length === 0 ? (
        <EmptyState
          title="Belum ada pengajuan revisi"
          description={
            hasActiveFilter
              ? "Tidak ada revisi yang sesuai dengan filter pembeli atau pencarian saat ini."
              : tab === "aksi"
                ? "Semua pengajuan revisi undangan digital sudah selesai ditangani."
                : "Tidak ada data revisi pada kategori filter ini."
          }
          actionLabel={tab === "semua" && !hasActiveFilter ? undefined : "Lihat Semua Revisi"}
          actionHref={tab === "semua" && !hasActiveFilter ? undefined : "/admin/revisi?tab=semua"}
        />
      ) : (
        <AdminRevisionsManager groups={grouped} selectedUserId={selectedUserId} />
      )}
    </div>
  );
}
