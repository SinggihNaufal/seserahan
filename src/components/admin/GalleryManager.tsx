"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import Image from "next/image";
import {
  deleteGalleryItemAction,
  saveGalleryItemAction,
  toggleGalleryItemActiveAction,
} from "@/app/admin/gallery-actions";
import type { AdminActionState } from "@/app/admin/actions";
import type { ManagedGalleryItem } from "@/lib/data/gallery";
import { isUnoptimizedImageUrl } from "@/lib/domain/orders";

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
  migrationRequired,
}: {
  items: ManagedGalleryItem[];
  migrationRequired: boolean;
}) {
  const [filter, setFilter] = useState<"semua" | "seserahan" | "undangan_digital">("semua");
  const [editing, setEditing] = useState<ManagedGalleryItem | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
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
        setImageUrl("");
        formRef.current?.reset();
      }
      return res;
    },
    initialState
  );

  function startEdit(item: ManagedGalleryItem) {
    setEditing(item);
    setImageUrl(item.image);
    setRowMessage(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEdit() {
    setEditing(null);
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

  function handleDelete(item: ManagedGalleryItem) {
    if (!window.confirm(`Hapus foto "${item.title}" dari Detail Material & Suasana?`)) return;
    setBusyId(item.id);
    setRowMessage(null);
    startTransition(async () => {
      const res = await deleteGalleryItemAction(item.id);
      setRowMessage({
        type: res.status === "success" ? "success" : "error",
        text: res.message || "",
      });
      setBusyId(null);
    });
  }

  const visibleItems = items.filter((item) =>
    filter === "semua" ? true : item.category === filter
  );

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
              defaultValue={editing?.category || "seserahan"}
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

          <div>
            <label htmlFor="gal-note" className="mb-1.5 block text-sm font-medium text-charcoal">
              Catatan material / suasana
            </label>
            <input
              id="gal-note"
              name="materialNote"
              type="text"
              defaultValue={editing?.materialNote || ""}
              placeholder="Deskripsi singkat bahan & nuansa"
              className="form-field"
            />
          </div>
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
                  className="rounded-full border border-border-strong bg-ivory px-2.5 py-1 text-[11px] font-medium text-charcoal hover:border-deep-sage"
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

      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-border">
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
              onClick={() => setFilter(tab.key)}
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {visibleItems.map((item) => {
          const isBusy = rowPending && busyId === item.id;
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
                    Urutan #{item.sortOrder}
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
                <p className="text-[10px] font-semibold tracking-[0.14em] text-clay uppercase">
                  {item.category === "undangan_digital" ? "Undangan Digital" : "Hias dan Sewa Seserahan"}
                </p>
                <h3 className="mt-1 font-serif text-xl font-medium text-charcoal">{item.title}</h3>
                {item.palette ? <p className="mt-0.5 text-xs text-deep-sage">{item.palette}</p> : null}
                {item.materialNote ? (
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{item.materialNote}</p>
                ) : null}

                {item.fromDatabase ? (
                  <div className="mt-auto flex flex-wrap gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      disabled={isBusy}
                      className="inline-flex min-h-[34px] items-center rounded-full border border-deep-sage bg-deep-sage px-3 text-xs font-medium text-paper hover:bg-deep-sage-hover"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggle(item)}
                      disabled={isBusy}
                      className="inline-flex min-h-[34px] items-center rounded-full border border-border-strong bg-paper px-3 text-xs font-medium text-charcoal hover:bg-ivory"
                    >
                      {item.isActive ? "Sembunyikan" : "Tampilkan"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      disabled={isBusy}
                      className="inline-flex min-h-[34px] items-center rounded-full border border-danger/50 bg-paper px-3 text-xs font-medium text-danger-ink hover:bg-danger-bg/60"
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
    </div>
  );
}
