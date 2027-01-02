"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import {
  deleteGalleryItemAction,
  toggleGalleryItemActiveAction,
} from "@/app/admin/gallery-actions";
import { CatalogFilterManager } from "@/components/admin/CatalogFilterManager";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterPopover } from "@/components/ui/FilterPopover";
import { useToast } from "@/components/ui/Toast";
import type { ManagedGalleryItem } from "@/lib/data/gallery";
import { buildGallerySummaryMetrics } from "@/lib/domain/analytics";
import {
  getCatalogFiltersForCategory,
  resolveCatalogFilter,
  type ManagedCatalogFilter,
} from "@/lib/domain/catalogFilters";
import { isUnoptimizedImageUrl } from "@/lib/domain/orders";

export function GalleryManager({
  items,
  catalogFilters,
  migrationRequired,
  saved,
}: {
  items: ManagedGalleryItem[];
  catalogFilters: ManagedCatalogFilter[];
  migrationRequired: boolean;
  saved?: string;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [filter, setFilter] = useState<"semua" | "seserahan" | "undangan_digital">("semua");
  const [subFilter, setSubFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "tampil" | "disembunyikan">("");
  const [searchQuery, setSearchQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedGalleryItem | null>(null);
  const [rowPending, startTransition] = useTransition();

  function handleToggle(item: ManagedGalleryItem) {
    setBusyId(item.id);
    startTransition(async () => {
      const res = await toggleGalleryItemActiveAction(item.id, !item.isActive);
      pushToast(res.message || "", res.status === "success" ? "success" : "error");
      setBusyId(null);
      if (res.status === "success") {
        router.refresh();
      }
    });
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setBusyId(target.id);
    startTransition(async () => {
      const res = await deleteGalleryItemAction(target.id);
      pushToast(res.message || "", res.status === "success" ? "success" : "error");
      setBusyId(null);
      setDeleteTarget(null);
      if (res.status === "success") {
        router.refresh();
      }
    });
  }

  function resetFilters() {
    setFilter("semua");
    setSubFilter("");
    setStatusFilter("");
    setSearchQuery("");
  }

  const filterScope =
    filter === "undangan_digital"
      ? "undangan_digital"
      : filter === "seserahan"
        ? "seserahan"
        : "semua";
  const listFilterOptions = getCatalogFiltersForCategory(filterScope, catalogFilters);
  const dedupedFilterOptions =
    filterScope === "semua"
      ? Array.from(new Map(listFilterOptions.map((opt) => [opt.key, opt])).values())
      : listFilterOptions;
  const activeListSubFilter = resolveCatalogFilter(filterScope, subFilter, catalogFilters);
  const q = searchQuery.trim().toLowerCase();

  const visibleItems = items.filter((item) => {
    if (filter !== "semua" && item.category !== filter) return false;
    if (activeListSubFilter && item.filterKey !== activeListSubFilter.key) return false;
    if (statusFilter === "tampil" && !item.isActive) return false;
    if (statusFilter === "disembunyikan" && item.isActive) return false;
    if (q) {
      return (
        item.title.toLowerCase().includes(q) ||
        (item.palette || "").toLowerCase().includes(q) ||
        (item.materials || "").toLowerCase().includes(q) ||
        (item.tools || "").toLowerCase().includes(q) ||
        (item.extraNote || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const summary = buildGallerySummaryMetrics(visibleItems, dedupedFilterOptions.length);
  const activePopoverCount = (activeListSubFilter ? 1 : 0) + (statusFilter ? 1 : 0);

  const savedBanner =
    saved === "created"
      ? "Foto material & suasana berhasil ditambahkan dan langsung tampil di website."
      : saved === "updated"
        ? "Perubahan foto material & suasana berhasil disimpan dan disinkronkan ke website."
        : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="editorial-heading text-3xl sm:text-4xl">Detail Material &amp; Suasana</h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <CatalogFilterManager
            filters={catalogFilters}
            defaultCategory={filter === "undangan_digital" ? "undangan_digital" : "seserahan"}
          />
          <Link
            href={filter === "semua" ? "/admin/galeri/baru" : `/admin/galeri/baru?tipe=${filter}`}
            className="button-primary shrink-0 text-sm"
          >
            + Tambah Foto Galeri
          </Link>
        </div>
      </header>

      <section
        aria-label="Ringkasan galeri"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Total Foto Galeri</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
            {summary.totalItems}
          </p>
          <p className="mt-1 text-xs tabular-nums text-muted">
            {summary.activeCount} tampil · {summary.hiddenCount} disembunyikan
          </p>
        </div>

        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Hias dan Sewa Seserahan</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
            {summary.seserahanCount}
          </p>
          <p className="mt-1 text-xs text-muted">Foto box &amp; material sewa</p>
        </div>

        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Undangan Digital</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
            {summary.digitalCount}
          </p>
          <p className="mt-1 text-xs text-muted">Foto tema &amp; suasana undangan</p>
        </div>

        <div className="rounded-[14px] border border-border bg-paper p-4 sm:p-5">
          <p className="text-xs font-medium text-muted">Filter Terhubung</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-charcoal">
            {summary.linkedFilterCount} filter
          </p>
          <p className="mt-1 text-xs tabular-nums text-muted">
            Dari {summary.totalFiltersCount} filter tersedia
          </p>
        </div>
      </section>

      {savedBanner ? (
        <div
          role="status"
          className="rounded-[10px] border border-success bg-success-bg px-4 py-3 text-sm text-success-ink"
        >
          {savedBanner}
        </div>
      ) : null}

      {migrationRequired ? (
        <div
          role="alert"
          className="rounded-[14px] border border-warning bg-warning-bg px-5 py-3.5 text-sm text-warning-ink"
        >
          Menampilkan foto bawaan studio. Jalankan{" "}
          <code>supabase/migrations/0006_gallery_items.sql</code> di SQL Editor Supabase agar
          tambah, ubah urutan, dan hapus foto tersimpan permanen.
        </div>
      ) : null}

      <div className="border-b border-border">
        <nav
          aria-label="Pemisah kategori galeri"
          className="flex flex-wrap items-center gap-x-6 gap-y-1"
        >
          {[
            { key: "semua" as const, label: `Semua (${items.length})` },
            {
              key: "seserahan" as const,
              label: `Hias dan Sewa Seserahan (${items.filter((i) => i.category === "seserahan").length})`,
            },
            {
              key: "undangan_digital" as const,
              label: `Undangan Digital (${items.filter((i) => i.category === "undangan_digital").length})`,
            },
          ].map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setFilter(tab.key);
                  setSubFilter("");
                }}
                className={`inline-flex min-h-[44px] items-center border-b-2 text-[11px] font-medium tracking-[0.14em] whitespace-nowrap uppercase transition-colors ${
                  active
                    ? "border-deep-sage text-deep-sage"
                    : "border-transparent text-muted hover:text-charcoal"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="gal-search" className="sr-only">
              Cari judul, palet, atau bahan foto galeri
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <input
              id="gal-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul, palet warna, atau bahan..."
              className="form-field !pl-10"
            />
          </div>

          <div className="shrink-0">
            <FilterPopover
              label="Filter galeri"
              title="Filter Galeri"
              activeCount={activePopoverCount}
            >
              {(close) => (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-charcoal">Filter bahan / tema</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSubFilter("");
                          close();
                        }}
                        className={`inline-flex min-h-[44px] items-center rounded-full border px-3 text-xs font-medium transition-colors sm:min-h-[36px] ${
                          !activeListSubFilter
                            ? "border-deep-sage bg-deep-sage text-paper"
                            : "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
                        }`}
                      >
                        Semua Filter
                      </button>
                      {dedupedFilterOptions.map((opt) => {
                        const active = activeListSubFilter?.key === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              setSubFilter(opt.key);
                              close();
                            }}
                            className={`inline-flex min-h-[44px] items-center rounded-full border px-3 text-xs font-medium transition-colors sm:min-h-[36px] ${
                              active
                                ? "border-deep-sage bg-deep-sage text-paper"
                                : "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5 border-t border-border pt-3">
                    <label
                      htmlFor="gal-status-filter"
                      className="block text-xs font-medium text-charcoal"
                    >
                      Status tampil
                    </label>
                    <select
                      id="gal-status-filter"
                      value={statusFilter}
                      onChange={(e) => {
                        const v = e.target.value;
                        setStatusFilter(
                          v === "tampil" || v === "disembunyikan" ? v : ""
                        );
                        close();
                      }}
                      className="form-field"
                    >
                      <option value="">Semua status</option>
                      <option value="tampil">Tampil</option>
                      <option value="disembunyikan">Disembunyikan</option>
                    </select>
                  </div>
                </div>
              )}
            </FilterPopover>
          </div>
        </div>

        {activeListSubFilter || statusFilter ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-ivory px-4 py-2 text-xs">
            <p className="text-charcoal">
              Filter aktif:
              {activeListSubFilter ? (
                <strong className="ml-1 text-deep-sage">{activeListSubFilter.label}</strong>
              ) : null}
              {statusFilter ? (
                <strong className="ml-1 text-deep-sage">
                  {activeListSubFilter ? "· " : ""}
                  {statusFilter === "tampil" ? "Tampil" : "Disembunyikan"}
                </strong>
              ) : null}
            </p>
            <button
              type="button"
              onClick={() => {
                setSubFilter("");
                setStatusFilter("");
              }}
              className="inline-flex min-h-[44px] items-center font-medium text-muted underline underline-offset-4 hover:text-charcoal sm:min-h-0"
            >
              Hapus filter
            </button>
          </div>
        ) : null}
      </div>

      {visibleItems.length === 0 ? (
        items.length === 0 ? (
          <EmptyState
            title="Belum ada foto galeri"
            description="Tambahkan foto detail material & suasana pertama Anda agar tampil di Beranda dan halaman Galeri."
            actionLabel="Tambah Foto Galeri"
            actionHref="/admin/galeri/baru"
          />
        ) : (
          <div className="space-y-4">
            <EmptyState
              title="Tidak ada foto yang cocok"
              description="Ubah kata kunci pencarian, kategori, atau filter status untuk melihat foto lain."
            />
            <div className="flex justify-center">
              <button
                type="button"
                onClick={resetFilters}
                className="button-secondary text-sm"
              >
                Reset Filter
              </button>
            </div>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleItems.map((item, idx) => {
            const isBusy = rowPending && busyId === item.id;
            const filterOpt = resolveCatalogFilter(item.category, item.filterKey, catalogFilters);
            const isDigital = item.category === "undangan_digital";
            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-[10px] border border-border bg-paper"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-subtle">
                  <Image
                    src={item.image}
                    alt={item.alt}
                    fill
                    quality={75}
                    priority={idx === 0}
                    sizes="(max-width: 639px) 100vw, (max-width: 1279px) 50vw, 33vw"
                    unoptimized={isUnoptimizedImageUrl(item.image)}
                    className="object-cover"
                  />
                  <div className="absolute top-3 right-3 left-3 flex flex-wrap items-center justify-between gap-1.5">
                    <span className="status-badge bg-paper/95 text-charcoal">
                      #{item.sortOrder} ·{" "}
                      {isDigital ? "Undangan Digital" : "Hias dan Sewa Seserahan"}
                    </span>
                    <span
                      className={`status-badge ${
                        item.isActive
                          ? "bg-success-bg text-success-ink"
                          : "bg-surface-subtle text-muted"
                      }`}
                    >
                      {item.isActive ? "Tampil" : "Disembunyikan"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex rounded-full border border-border bg-ivory px-2.5 py-0.5 text-[10px] font-medium text-deep-sage">
                      {filterOpt
                        ? filterOpt.label
                        : isDigital
                          ? "Semua Undangan"
                          : "Semua Seserahan"}
                    </span>
                    {item.palette ? (
                      <p className="text-[11px] text-muted">{item.palette}</p>
                    ) : null}
                  </div>
                  <h2 className="mt-1.5 font-serif text-xl font-medium text-charcoal">
                    {item.title}
                  </h2>

                  <dl className="mt-2.5 space-y-1.5 border-t border-border/70 pt-2.5 text-[11px] leading-relaxed">
                    {item.materials ? (
                      <div>
                        <dt className="font-semibold text-charcoal">Bahan</dt>
                        <dd className="line-clamp-2 text-muted">{item.materials}</dd>
                      </div>
                    ) : null}
                    {item.tools ? (
                      <div>
                        <dt className="font-semibold text-charcoal">
                          {isDigital ? "Fitur" : "Alat"}
                        </dt>
                        <dd className="line-clamp-2 text-muted">{item.tools}</dd>
                      </div>
                    ) : null}
                    {item.extraNote ? (
                      <div>
                        <dt className="font-semibold text-charcoal">Lainnya</dt>
                        <dd className="line-clamp-2 text-muted">{item.extraNote}</dd>
                      </div>
                    ) : null}
                  </dl>

                  <p className="mt-2 truncate text-[10px] text-deep-sage" title={item.ctaHref}>
                    {item.ctaHref}
                  </p>

                  {item.fromDatabase ? (
                    <div className="mt-auto flex flex-wrap gap-2 pt-3">
                      <Link
                        href={`/admin/galeri/${item.id}/edit`}
                        aria-label={`Edit foto ${item.title}`}
                        className="inline-flex min-h-[44px] items-center rounded-full border border-deep-sage bg-deep-sage px-3.5 text-xs font-medium text-paper hover:bg-deep-sage-hover sm:min-h-[36px]"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleToggle(item)}
                        disabled={isBusy}
                        aria-label={`${item.isActive ? "Sembunyikan" : "Tampilkan"} foto ${item.title}`}
                        className="inline-flex min-h-[44px] items-center rounded-full border border-button-secondary-border bg-button-secondary px-3 text-xs font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover disabled:opacity-50 sm:min-h-[36px]"
                      >
                        {isBusy
                          ? "Menyimpan..."
                          : item.isActive
                            ? "Sembunyikan"
                            : "Tampilkan"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        disabled={isBusy}
                        aria-label={`Hapus foto ${item.title}`}
                        className="inline-flex min-h-[44px] items-center rounded-full border border-danger/70 bg-danger-bg px-3 text-xs font-medium text-danger-ink transition-colors hover:border-danger hover:bg-danger-bg-hover disabled:opacity-50 sm:min-h-[36px]"
                      >
                        Hapus
                      </button>
                    </div>
                  ) : (
                    <p className="mt-auto pt-3 text-[11px] text-muted">
                      Aktifkan lewat migrasi 0006 untuk mengedit.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus foto galeri?"
        description={`Foto "${deleteTarget?.title || ""}" akan dihapus dari Detail Material & Suasana di Beranda dan halaman Galeri.`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        destructive
        pending={rowPending && busyId === deleteTarget?.id}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!rowPending) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
