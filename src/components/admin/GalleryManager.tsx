"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import Image from "next/image";
import {
  deleteGalleryItemAction,
  saveGalleryItemAction,
  toggleGalleryItemActiveAction,
} from "@/app/admin/gallery-actions";
import type { AdminActionState } from "@/app/admin/actions";
import { CatalogFilterManager } from "@/components/admin/CatalogFilterManager";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FilterPopover } from "@/components/ui/FilterPopover";
import type { ManagedGalleryItem } from "@/lib/data/gallery";
import {
  buildFilteredCatalogHref,
  getCatalogFiltersForCategory,
  resolveCatalogFilter,
  type ManagedCatalogFilter,
} from "@/lib/domain/catalogFilters";
import { isUnoptimizedImageUrl } from "@/lib/domain/orders";
import type { ProductType } from "@/types/database";

const initialState: AdminActionState = { status: "idle" };

const STUDIO_PRESETS = [
  { label: "Akrilik Cahaya", url: "/images/hero-sunlit-arch.jpg" },
  { label: "Seri Kayu", url: "/images/hero-seserahan.jpg" },
  { label: "Pita Sage", url: "/images/prod-seserahan-acrylic.jpg" },
  { label: "Dusty Rose", url: "/images/prod-seserahan-wood.jpg" },
  { label: "Undangan", url: "/images/cat-undangan.jpg" },
  { label: "Cotton", url: "/images/hero-detail.jpg" },
];

export function GalleryManager({
  items,
  catalogFilters,
  migrationRequired,
}: {
  items: ManagedGalleryItem[];
  catalogFilters: ManagedCatalogFilter[];
  migrationRequired: boolean;
}) {
  const [filter, setFilter] = useState<"semua" | "seserahan" | "undangan_digital">("semua");
  const [subFilter, setSubFilter] = useState("");
  const [editing, setEditing] = useState<ManagedGalleryItem | null>(null);
  const [formCategory, setFormCategory] = useState<ProductType>("seserahan");
  const [formProductFilter, setFormProductFilter] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedGalleryItem | null>(null);
  const [rowMessage, setRowMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [rowPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const [state, formAction, pending] = useActionState(
    async (prev: AdminActionState, formData: FormData) => {
      const res = await saveGalleryItemAction(prev, formData);
      if (res.status === "success") {
        setEditing(null);
        setFormCategory("seserahan");
        setFormProductFilter("");
        setImageUrl("");
        formRef.current?.reset();
      }
      return res;
    },
    initialState
  );

  function startEdit(item: ManagedGalleryItem) {
    setEditing(item);
    setFormCategory(item.category);
    setFormProductFilter(item.filterKey || "");
    setImageUrl(item.image);
    setRowMessage(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditing(null);
    setFormCategory("seserahan");
    setFormProductFilter("");
    setImageUrl("");
  }

  function handleToggle(item: ManagedGalleryItem) {
    setBusyId(item.id);
    setRowMessage(null);
    startTransition(async () => {
      const res = await toggleGalleryItemActiveAction(item.id, !item.isActive);
      setRowMessage({
        type: res.status === "success" ? "success" : "error",
        text: res.message || "",
      });
      setBusyId(null);
    });
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setBusyId(target.id);
    setRowMessage(null);
    startTransition(async () => {
      const res = await deleteGalleryItemAction(target.id);
      setRowMessage({
        type: res.status === "success" ? "success" : "error",
        text: res.message || "",
      });
      setBusyId(null);
      setDeleteTarget(null);
    });
  }

  const formFilterOptions = getCatalogFiltersForCategory(formCategory, catalogFilters);
  const resolvedFormTargetHref = buildFilteredCatalogHref(
    formCategory,
    formProductFilter,
    catalogFilters
  );
  const isFormDigital = formCategory === "undangan_digital";

  const listFilterOptions = getCatalogFiltersForCategory(
    filter === "undangan_digital"
      ? "undangan_digital"
      : filter === "seserahan"
        ? "seserahan"
        : "semua",
    catalogFilters
  );
  const activeListSubFilter = resolveCatalogFilter(
    filter === "undangan_digital"
      ? "undangan_digital"
      : filter === "seserahan"
        ? "seserahan"
        : "semua",
    subFilter,
    catalogFilters
  );

  const visibleItems = items.filter((item) => {
    if (filter !== "semua" && item.category !== filter) return false;
    if (activeListSubFilter && item.filterKey !== activeListSubFilter.key) return false;
    return true;
  });

  return (
    <div className="space-y-6">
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

      <form
        key={editing ? editing.id : "new"}
        ref={formRef}
        action={formAction}
        className="space-y-4 rounded-[14px] border border-border bg-paper p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="editorial-heading text-2xl">
            {editing ? `Edit: ${editing.title}` : "Tambah Foto Material & Suasana"}
          </h2>
          {editing ? (
            <button
              type="button"
              onClick={cancelEdit}
              className="text-xs font-medium text-muted underline underline-offset-4 hover:text-charcoal"
            >
              Batal Edit
            </button>
          ) : null}
        </div>

        {editing ? <input type="hidden" name="id" value={editing.id} /> : null}

        {state.message ? (
          <div
            role={state.status === "success" ? "status" : "alert"}
            className={`rounded-xl border px-4 py-3 text-sm ${
              state.status === "success"
                ? "border-success bg-success-bg text-success-ink"
                : "border-danger bg-danger-bg text-danger-ink"
            }`}
          >
            {state.message}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label htmlFor="gal-title" className="mb-1.5 block text-sm font-medium text-charcoal">
              Judul foto
            </label>
            <input
              id="gal-title"
              name="title"
              type="text"
              defaultValue={editing?.title || ""}
              placeholder="Contoh: Akrilik Cahaya Pagi"
              className="form-field"
              required
            />
          </div>

          <div>
            <label htmlFor="gal-cat" className="mb-1.5 block text-sm font-medium text-charcoal">
              Kategori
            </label>
            <select
              id="gal-cat"
              name="category"
              value={formCategory}
              onChange={(e) => {
                const nextCategory: ProductType =
                  e.target.value === "undangan_digital" ? "undangan_digital" : "seserahan";
                setFormCategory(nextCategory);
                setFormProductFilter((prev) =>
                  resolveCatalogFilter(nextCategory, prev, catalogFilters) ? prev : ""
                );
              }}
              className="form-field"
            >
              <option value="seserahan">Hias dan Sewa Seserahan</option>
              <option value="undangan_digital">Undangan Digital</option>
            </select>
          </div>

          <div>
            <label htmlFor="gal-order" className="mb-1.5 block text-sm font-medium text-charcoal">
              Urutan tampil
            </label>
            <input
              id="gal-order"
              name="sortOrder"
              type="number"
              min={0}
              defaultValue={editing?.sortOrder ?? items.length + 1}
              className="form-field"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="gal-filter" className="text-sm font-medium text-charcoal">
                Filter produk tujuan
              </label>
              <CatalogFilterManager
                filters={catalogFilters}
                defaultCategory={formCategory}
                compact
              />
            </div>
            <select
              id="gal-filter"
              name="productFilter"
              value={formProductFilter}
              onChange={(e) => setFormProductFilter(e.target.value)}
              className="form-field"
            >
              <option value="">
                Semua {isFormDigital ? "Undangan Digital" : "Hias dan Sewa Seserahan"}
              </option>
              {formFilterOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">
              Tautan tujuan: <code className="text-deep-sage">{resolvedFormTargetHref}</code>
            </p>
          </div>

          <div>
            <label htmlFor="gal-palette" className="mb-1.5 block text-sm font-medium text-charcoal">
              Palet warna
            </label>
            <input
              id="gal-palette"
              name="palette"
              type="text"
              defaultValue={editing?.palette || ""}
              placeholder="Ivory · Putih · Sage"
              className="form-field"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="gal-materials" className="mb-1.5 block text-sm font-medium text-charcoal">
              Bahan / Material
            </label>
            <textarea
              id="gal-materials"
              name="materials"
              rows={2}
              required
              defaultValue={editing?.materials || ""}
              placeholder={
                isFormDigital
                  ? "Contoh: Tipografi serif editorial, latar kertas cotton, ornamen SVG ringan"
                  : "Contoh: Akrilik bening 3mm, alas kayu oak, pita satin ivory"
              }
              className="form-field"
            />
          </div>

          <div>
            <label htmlFor="gal-tools" className="mb-1.5 block text-sm font-medium text-charcoal">
              {isFormDigital ? "Fitur & Kelengkapan" : "Alat & Kelengkapan"}
            </label>
            <textarea
              id="gal-tools"
              name="tools"
              rows={2}
              required
              defaultValue={editing?.tools || ""}
              placeholder={
                isFormDigital
                  ? "Contoh: Peta Google Maps, RSVP online, buku ucapan, amplop digital"
                  : "Contoh: Box tutup penuh, penyangga kain, pin non-bekas, label nama"
              }
              className="form-field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="gal-extra" className="mb-1.5 block text-sm font-medium text-charcoal">
            Keterangan Lainnya / Suasana <span className="font-normal text-muted">(opsional)</span>
          </label>
          <input
            id="gal-extra"
            name="extraNote"
            type="text"
            defaultValue={editing?.extraNote || ""}
            placeholder="Contoh: Cocok untuk akad siang terang; tim datang merangkai langsung di lokasi."
            className="form-field"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="gal-url" className="mb-1.5 block text-sm font-medium text-charcoal">
              URL foto
            </label>
            <input
              id="gal-url"
              name="imageUrl"
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="/images/... atau https://..."
              className="form-field"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {STUDIO_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setImageUrl(preset.url)}
                  className="rounded-full border border-button-secondary-border bg-button-secondary px-2.5 py-1 text-[11px] font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="gal-file" className="mb-1.5 block text-sm font-medium text-charcoal">
              Atau unggah foto baru
            </label>
            <input
              id="gal-file"
              name="photoFile"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="form-field !py-2 text-sm"
            />
            <p className="mt-1 text-xs text-muted">JPG, PNG, atau WebP (maks. 5 MB).</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <label className="flex min-h-[40px] items-center gap-2.5 text-sm font-medium text-charcoal">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={editing ? editing.isActive : true}
              className="h-5 w-5 rounded accent-deep-sage"
            />
            <span>Tampilkan di Beranda &amp; Galeri</span>
          </label>

          <button
            type="submit"
            disabled={pending || migrationRequired}
            className="button-primary"
          >
            {pending ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Tambah Foto"}
          </button>
        </div>
      </form>

      {rowMessage?.text ? (
        <div
          role={rowMessage.type === "success" ? "status" : "alert"}
          className={`rounded-xl border px-4 py-3 text-sm ${
            rowMessage.type === "success"
              ? "border-success bg-success-bg text-success-ink"
              : "border-danger bg-danger-bg text-danger-ink"
          }`}
        >
          {rowMessage.text}
        </div>
      ) : null}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-1">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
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
          </div>

          <div className="py-1">
            <FilterPopover
              label="Filter galeri"
              title="Filter Bahan & Tema"
              activeCount={activeListSubFilter ? 1 : 0}
            >
              {(close) => (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSubFilter("");
                      close();
                    }}
                    className={`inline-flex min-h-[36px] items-center rounded-full border px-3 text-xs font-medium transition-colors ${
                      !activeListSubFilter
                        ? "border-deep-sage bg-deep-sage text-paper"
                        : "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
                    }`}
                  >
                    Semua Filter
                  </button>
                  <div className="flex flex-wrap gap-1.5">
                    {listFilterOptions.map((opt) => {
                      const active = activeListSubFilter?.key === opt.key;
                      return (
                        <button
                          key={`${opt.category}-${opt.key}`}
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
              )}
            </FilterPopover>
          </div>
        </div>

        {activeListSubFilter ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-ivory px-4 py-2 text-xs">
            <p className="text-charcoal">
              Filter galeri:{" "}
              <strong className="text-deep-sage">{activeListSubFilter.label}</strong> (
              {visibleItems.length} foto)
            </p>
            <button
              type="button"
              onClick={() => setSubFilter("")}
              className="font-medium text-muted underline underline-offset-4 hover:text-charcoal"
            >
              Hapus filter
            </button>
          </div>
        ) : null}
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-border-strong bg-ivory px-5 py-10 text-center">
          <p className="text-sm font-medium text-charcoal">
            Tidak ada foto galeri pada filter ini.
          </p>
          <p className="mt-1 text-xs text-muted">
            Ubah kategori atau hapus filter bahan/tema untuk melihat foto lainnya.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter("semua");
              setSubFilter("");
            }}
            className="button-secondary mt-4 text-xs"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {visibleItems.map((item) => {
            const isBusy = rowPending && busyId === item.id;
            const filterOpt = resolveCatalogFilter(item.category, item.filterKey, catalogFilters);
          const isDigital = item.category === "undangan_digital";
          return (
            <article
              key={item.id}
              className="flex flex-col overflow-hidden rounded-[12px] border border-border bg-paper"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-subtle">
                <Image
                  src={item.image}
                  alt={item.alt}
                  fill
                  quality={75}
                  sizes="(max-width: 639px) 100vw, (max-width: 1279px) 50vw, 25vw"
                  unoptimized={isUnoptimizedImageUrl(item.image)}
                  className="object-cover"
                />
                <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-1.5">
                  <span className="status-badge bg-paper/95 text-charcoal">
                    #{item.sortOrder} · {isDigital ? "Undangan Digital" : "Hias dan Sewa Seserahan"}
                  </span>
                  <span
                    className={`status-badge ${
                      item.isActive
                        ? "bg-success-bg text-success-ink"
                        : "bg-surface-subtle text-muted"
                    }`}
                  >
                    {item.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex rounded-full border border-border bg-ivory px-2.5 py-0.5 text-[10px] font-medium text-deep-sage">
                    {filterOpt ? filterOpt.label : isDigital ? "Semua Undangan" : "Semua Seserahan"}
                  </span>
                  {item.palette ? <p className="text-[11px] text-muted">{item.palette}</p> : null}
                </div>
                <h3 className="mt-1.5 font-serif text-xl font-medium text-charcoal">{item.title}</h3>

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
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      disabled={isBusy}
                      aria-label={`Edit foto ${item.title}`}
                      className="inline-flex min-h-[44px] items-center rounded-full border border-deep-sage bg-deep-sage px-3 text-xs font-medium text-paper hover:bg-deep-sage-hover sm:min-h-[34px]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggle(item)}
                      disabled={isBusy}
                      aria-label={`${item.isActive ? "Sembunyikan" : "Tampilkan"} foto ${item.title}`}
                      className="inline-flex min-h-[44px] items-center rounded-full border border-button-secondary-border bg-button-secondary px-3 text-xs font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover sm:min-h-[34px]"
                    >
                      {item.isActive ? "Sembunyikan" : "Tampilkan"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      disabled={isBusy}
                      aria-label={`Hapus foto ${item.title}`}
                      className="inline-flex min-h-[44px] items-center rounded-full border border-danger/70 bg-danger-bg px-3 text-xs font-medium text-danger-ink transition-colors hover:border-danger hover:bg-danger-bg-hover sm:min-h-[34px]"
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
