"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { saveGalleryItemAction } from "@/app/admin/gallery-actions";
import type { AdminActionState } from "@/app/admin/actions";
import { CatalogFilterManager } from "@/components/admin/CatalogFilterManager";
import type { ManagedGalleryItem } from "@/lib/data/gallery";
import {
  buildFilteredCatalogHref,
  buildGalleryCtaLabel,
  getCatalogFiltersForCategory,
  resolveCatalogFilter,
  type ManagedCatalogFilter,
} from "@/lib/domain/catalogFilters";
import { isUnoptimizedImageUrl } from "@/lib/domain/orders";
import type { ProductType } from "@/types/database";

const initialState: AdminActionState = { status: "idle" };

const STUDIO_PRESET_IMAGES = [
  { url: "/images/hero-sunlit-arch.jpg", label: "Akrilik Cahaya" },
  { url: "/images/hero-seserahan.jpg", label: "Seri Kayu" },
  { url: "/images/prod-seserahan-acrylic.jpg", label: "Pita Sage" },
  { url: "/images/prod-seserahan-wood.jpg", label: "Dusty Rose" },
  { url: "/images/cat-undangan.jpg", label: "Undangan" },
  { url: "/images/hero-detail.jpg", label: "Cotton" },
];

function isSafePreviewSrc(raw: string): boolean {
  const clean = raw.trim();
  if (!clean) return false;
  if (clean.startsWith("blob:")) return true;
  if (clean.startsWith("/") && !clean.startsWith("//")) return true;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function GalleryForm({
  catalogFilters,
  item,
  defaultCategory = "seserahan",
  defaultSortOrder = 1,
  migrationRequired = false,
}: {
  catalogFilters: ManagedCatalogFilter[];
  item?: ManagedGalleryItem;
  defaultCategory?: ProductType;
  defaultSortOrder?: number;
  migrationRequired?: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveGalleryItemAction, initialState);
  const [title, setTitle] = useState(item?.title ?? "");
  const [category, setCategory] = useState<ProductType>(item?.category ?? defaultCategory);
  const [productFilter, setProductFilter] = useState(item?.filterKey ?? "");
  const [palette, setPalette] = useState(item?.palette ?? "");
  const [materials, setMaterials] = useState(item?.materials ?? "");
  const [tools, setTools] = useState(item?.tools ?? "");
  const [extraNote, setExtraNote] = useState(item?.extraNote ?? "");
  const [sortOrder, setSortOrder] = useState(String(item?.sortOrder ?? defaultSortOrder));
  const [isActive, setIsActive] = useState(item ? item.isActive : true);
  const [imageUrl, setImageUrl] = useState(item?.image ?? "");
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoFileName, setPhotoFileName] = useState<string | null>(null);
  const [failedPreviewSrc, setFailedPreviewSrc] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!photoPreviewUrl) return;
    return () => {
      URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  function clearSelectedFile() {
    setPhotoPreviewUrl(null);
    setPhotoFileName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  const isDigital = category === "undangan_digital";
  const categoryFilterOptions = getCatalogFiltersForCategory(category, catalogFilters);
  const resolvedFilter = resolveCatalogFilter(category, productFilter, catalogFilters);
  const resolvedTargetHref = buildFilteredCatalogHref(
    category,
    resolvedFilter?.key,
    catalogFilters
  );
  const previewCtaLabel = buildGalleryCtaLabel(category, resolvedFilter?.key, catalogFilters);

  const rawPreviewSrc = photoPreviewUrl || imageUrl.trim();
  const validPreviewSrc = isSafePreviewSrc(rawPreviewSrc) ? rawPreviewSrc : "";
  const previewBroken = Boolean(validPreviewSrc && failedPreviewSrc === validPreviewSrc);

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1.45fr_0.55fr] xl:items-start">
      <form
        action={formAction}
        className="space-y-6 rounded-[18px] border border-border bg-paper p-5 sm:p-7"
      >
        {item?.id ? <input type="hidden" name="id" value={item.id} /> : null}

        {migrationRequired ? (
          <div
            role="alert"
            className="rounded-xl border border-warning bg-warning-bg px-4 py-3 text-sm text-warning-ink"
          >
            Tabel galeri belum tersedia. Jalankan{" "}
            <code>supabase/migrations/0006_gallery_items.sql</code> di SQL Editor Supabase agar
            perubahan tersimpan permanen.
          </div>
        ) : null}

        {state.status === "error" && state.message ? (
          <div
            role="alert"
            className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
          >
            {state.message}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="gal-title" className="mb-1.5 block text-sm font-medium text-charcoal">
              Judul foto
            </label>
            <input
              id="gal-title"
              name="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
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
              value={category}
              onChange={(e) => {
                const nextCategory: ProductType =
                  e.target.value === "undangan_digital" ? "undangan_digital" : "seserahan";
                setCategory(nextCategory);
                setProductFilter((prev) =>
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
              inputMode="numeric"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="form-field"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="gal-filter" className="text-sm font-medium text-charcoal">
                Filter produk tujuan
              </label>
              <CatalogFilterManager
                filters={catalogFilters}
                defaultCategory={category}
                compact
              />
            </div>
            <select
              id="gal-filter"
              name="productFilter"
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="form-field"
            >
              <option value="">
                Semua {isDigital ? "Undangan Digital" : "Hias dan Sewa Seserahan"}
              </option>
              {categoryFilterOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="mt-1 truncate text-xs text-muted" title={resolvedTargetHref}>
              Tujuan: <code className="text-deep-sage">{resolvedTargetHref}</code>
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
              value={palette}
              onChange={(e) => setPalette(e.target.value)}
              placeholder="Ivory · Putih · Sage"
              className="form-field"
            />
          </div>
        </div>

        <section className="space-y-4 border-t border-border pt-6">
          <div>
            <h2 className="editorial-heading text-2xl">Foto Material &amp; Suasana</h2>
            <p className="text-xs text-muted">
              Unggah foto baru, masukkan URL gambar, atau pilih dari koleksi studio di bawah.
            </p>
          </div>

          <div>
            <label htmlFor="gal-file" className="mb-1.5 block text-xs font-medium text-charcoal">
              Unggah foto baru (JPG/PNG/WebP, maks. 5 MB)
            </label>
            <input
              ref={fileInputRef}
              id="gal-file"
              name="photoFile"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) {
                  clearSelectedFile();
                  return;
                }
                const objectUrl = URL.createObjectURL(file);
                setPhotoPreviewUrl(objectUrl);
                setPhotoFileName(file.name);
                setFailedPreviewSrc(null);
              }}
              className="form-field py-2"
            />
            {photoFileName ? (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-[8px] border border-border bg-ivory px-3 py-2 text-xs">
                <span className="truncate font-medium text-deep-sage" title={photoFileName}>
                  File dipilih: {photoFileName}
                </span>
                <button
                  type="button"
                  onClick={clearSelectedFile}
                  className="inline-flex min-h-[44px] shrink-0 items-center px-1 font-medium text-danger-ink underline underline-offset-2 hover:opacity-80 sm:min-h-0"
                >
                  Hapus file
                </button>
              </div>
            ) : null}
          </div>

          <div>
            <label htmlFor="gal-url" className="mb-1.5 block text-xs font-medium text-charcoal">
              Atau gunakan URL gambar
            </label>
            <input
              id="gal-url"
              name="imageUrl"
              type="text"
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setFailedPreviewSrc(null);
              }}
              placeholder="/images/... atau https://..."
              className="form-field"
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-muted">
              Atau pilih dari galeri foto studio:
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STUDIO_PRESET_IMAGES.map((preset) => {
                const selected = !photoPreviewUrl && imageUrl.trim() === preset.url;
                return (
                  <button
                    key={preset.url}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      clearSelectedFile();
                      setFailedPreviewSrc(null);
                      setImageUrl(preset.url);
                    }}
                    className={`overflow-hidden rounded-[8px] border-2 text-left transition-colors ${
                      selected ? "border-deep-sage" : "border-border hover:border-sage"
                    }`}
                  >
                    <div className="relative aspect-[4/5] w-full bg-surface-subtle">
                      <Image
                        src={preset.url}
                        alt=""
                        fill
                        sizes="140px"
                        className="object-cover"
                      />
                      {selected ? (
                        <span className="absolute top-1.5 right-1.5 rounded-full bg-deep-sage px-2 py-0.5 text-[10px] font-semibold text-paper">
                          Dipilih
                        </span>
                      ) : null}
                    </div>
                    <span className="block truncate px-2 py-1 text-[10px] font-medium text-charcoal">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-2">
          <div>
            <label
              htmlFor="gal-materials"
              className="mb-1.5 block text-sm font-medium text-charcoal"
            >
              Bahan / Material
            </label>
            <textarea
              id="gal-materials"
              name="materials"
              rows={3}
              required
              value={materials}
              onChange={(e) => setMaterials(e.target.value)}
              placeholder={
                isDigital
                  ? "Contoh: Tipografi serif editorial, latar kertas cotton, ornamen SVG ringan"
                  : "Contoh: Akrilik bening 3mm, alas kayu oak, pita satin ivory"
              }
              className="form-field"
            />
          </div>

          <div>
            <label htmlFor="gal-tools" className="mb-1.5 block text-sm font-medium text-charcoal">
              {isDigital ? "Fitur & Kelengkapan" : "Alat & Kelengkapan"}
            </label>
            <textarea
              id="gal-tools"
              name="tools"
              rows={3}
              required
              value={tools}
              onChange={(e) => setTools(e.target.value)}
              placeholder={
                isDigital
                  ? "Contoh: Peta Google Maps, RSVP online, buku ucapan, amplop digital"
                  : "Contoh: Box tutup penuh, penyangga kain, pin non-bekas, label nama"
              }
              className="form-field"
            />
          </div>
        </div>

        <div>
          <label htmlFor="gal-extra" className="mb-1.5 block text-sm font-medium text-charcoal">
            Keterangan Lainnya / Suasana{" "}
            <span className="font-normal text-muted">(opsional)</span>
          </label>
          <input
            id="gal-extra"
            name="extraNote"
            type="text"
            value={extraNote}
            onChange={(e) => setExtraNote(e.target.value)}
            placeholder="Contoh: Cocok untuk akad siang terang; tim datang merangkai langsung di lokasi."
            className="form-field"
          />
        </div>

        <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-charcoal">
          <input
            type="checkbox"
            name="isActive"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-5 w-5 rounded accent-deep-sage"
          />
          <span>Tampilkan di Beranda &amp; Galeri</span>
        </label>

        <button type="submit" disabled={pending || migrationRequired} className="button-primary">
          {pending
            ? "Menyimpan..."
            : item
              ? "Simpan Perubahan"
              : "Simpan & Terbitkan ke Galeri"}
        </button>
      </form>

      <aside className="space-y-3 xl:sticky xl:top-24">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow">Pratinjau Galeri User</p>
          <div className="flex items-center gap-1.5">
            <span className="status-badge bg-paper text-charcoal">
              #{sortOrder || "1"}
            </span>
            <span
              className={`status-badge ${
                isActive ? "bg-success-bg text-success-ink" : "bg-surface-subtle text-muted"
              }`}
            >
              {isActive ? "Tampil" : "Disembunyikan"}
            </span>
          </div>
        </div>
        <p className="text-xs text-muted">
          Tampilan kartu di bawah mengikuti bentuk nyata yang dilihat pengunjung di halaman /galeri.
        </p>

        <figure className="overflow-hidden rounded-[12px] border border-border bg-paper p-3.5">
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#e5e1d7]">
            {validPreviewSrc && !previewBroken ? (
              <Image
                key={validPreviewSrc}
                src={validPreviewSrc}
                alt={title.trim() || "Pratinjau foto galeri"}
                fill
                sizes="320px"
                unoptimized={
                  validPreviewSrc.startsWith("blob:") || isUnoptimizedImageUrl(validPreviewSrc)
                }
                onError={() => setFailedPreviewSrc(validPreviewSrc)}
                className="object-cover saturate-[0.82]"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-5 text-center text-muted">
                <ImageIcon className="h-8 w-8 text-muted/70" aria-hidden="true" />
                <p className="text-xs leading-relaxed">
                  {previewBroken
                    ? "Foto gagal dimuat. Periksa kembali URL atau unggah file."
                    : "Pilih foto studio, masukkan URL, atau unggah file untuk melihat pratinjau."}
                </p>
              </div>
            )}
            <span className="absolute top-2.5 left-2.5 bg-paper/95 px-2.5 py-1.5 text-[10px] font-medium tracking-[0.1em] text-charcoal uppercase">
              {isDigital ? "Undangan Digital" : "Hias dan Sewa Seserahan"}
            </span>
          </div>

          <figcaption className="mt-3 flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              {resolvedFilter ? (
                <span className="rounded-full border border-border bg-ivory px-2.5 py-0.5 text-[10px] font-medium text-deep-sage">
                  {resolvedFilter.label}
                </span>
              ) : null}
              <p className="text-[10px] font-semibold tracking-[0.16em] text-clay uppercase">
                {palette.trim() || "Ivory · Putih · Sage"}
              </p>
            </div>
            <h3 className="mt-1 font-serif text-2xl leading-snug font-medium text-charcoal">
              {title.trim() || "Judul Foto Material & Suasana"}
            </h3>
            <dl className="mt-2.5 space-y-1.5 border-t border-border/70 pt-2.5 text-xs leading-relaxed">
              <div>
                <dt className="inline font-semibold text-charcoal">Bahan: </dt>
                <dd className="inline text-muted">
                  {materials.trim() || "Detail bahan/material akan tampil di sini."}
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold text-charcoal">
                  {isDigital ? "Fitur & Kelengkapan: " : "Alat & Kelengkapan: "}
                </dt>
                <dd className="inline text-muted">
                  {tools.trim() ||
                    (isDigital
                      ? "Detail fitur undangan akan tampil di sini."
                      : "Detail alat & kelengkapan akan tampil di sini.")}
                </dd>
              </div>
              {extraNote.trim() ? (
                <div>
                  <dt className="inline font-semibold text-charcoal">Lainnya: </dt>
                  <dd className="inline text-muted">{extraNote.trim()}</dd>
                </div>
              ) : null}
            </dl>
            <span className="editorial-underline mt-3 self-start text-deep-sage">
              {previewCtaLabel} ↗
            </span>
            <p className="mt-1.5 truncate text-[11px] text-muted" title={resolvedTargetHref}>
              Tujuan: {resolvedTargetHref}
            </p>
          </figcaption>
        </figure>
      </aside>
    </div>
  );
}
