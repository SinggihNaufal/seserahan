"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Pencil, SlidersHorizontal, Trash2, X } from "lucide-react";
import type { AdminActionState } from "@/app/admin/actions";
import {
  deleteCatalogFilterAction,
  saveCatalogFilterAction,
} from "@/app/admin/filter-actions";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { ManagedCatalogFilter } from "@/lib/domain/catalogFilters";
import type { ProductType } from "@/types/database";

const initialState: AdminActionState = { status: "idle" };

export function CatalogFilterManager({
  filters,
  compact = false,
  defaultCategory = "seserahan",
}: {
  filters: ManagedCatalogFilter[];
  compact?: boolean;
  defaultCategory?: ProductType;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ProductType>(defaultCategory);
  const [editing, setEditing] = useState<ManagedCatalogFilter | null>(null);
  const [label, setLabel] = useState("");
  const [category, setCategory] = useState<ProductType>(defaultCategory);
  const [keywords, setKeywords] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ManagedCatalogFilter | null>(null);
  const [feedbackDismissed, setFeedbackDismissed] = useState(false);
  const [rowMessage, setRowMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [deletePending, startDeleteTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  function closeModal() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  const [state, formAction, pending] = useActionState(
    async (prev: AdminActionState, formData: FormData) => {
      const res = await saveCatalogFilterAction(prev, formData);
      setFeedbackDismissed(false);
      if (res.status === "success") {
        setEditing(null);
        setLabel("");
        setKeywords("");
        setRowMessage(null);
        router.refresh();
      }
      return res;
    },
    initialState
  );

  function startEdit(item: ManagedCatalogFilter) {
    setEditing(item);
    setLabel(item.label);
    setCategory(item.category);
    setKeywords(item.keywords.join(", "));
    setRowMessage(null);
  }

  function resetForm() {
    setEditing(null);
    setLabel("");
    setCategory(activeTab);
    setKeywords("");
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setRowMessage(null);
    startDeleteTransition(async () => {
      const res = await deleteCatalogFilterAction(target.id, target.category, target.key);
      setRowMessage({
        type: res.status === "success" ? "success" : "error",
        text: res.message || "",
      });
      setDeleteTarget(null);
      if (res.status === "success") {
        if (editing?.id === target.id) resetForm();
        router.refresh();
      }
    });
  }

  const visibleFilters = filters.filter((f) => f.category === activeTab);
  const feedback =
    rowMessage ??
    (!feedbackDismissed && state.message
      ? { type: state.status === "success" ? "success" : "error", text: state.message }
      : null);

  const modalContent = open ? (
    <dialog
      ref={dialogRef}
      aria-label="Kelola filter produk dan galeri"
      onCancel={(e) => {
        e.preventDefault();
        if (!pending && !deletePending) closeModal();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !pending && !deletePending) {
          closeModal();
        }
      }}
      className="m-auto w-[min(94vw,560px)] max-h-[88dvh] overflow-y-auto rounded-[16px] border border-border bg-paper p-0 text-charcoal shadow-2xl backdrop:bg-charcoal/40"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-paper px-5 py-4">
        <div>
          <h2 className="editorial-heading text-2xl">Kelola Filter Produk &amp; Galeri</h2>
          <p className="text-xs text-muted">
            Tambah, ubah, atau hapus filter yang tampil di Produk, Galeri, dan Beranda.
          </p>
        </div>
        <button
          type="button"
          disabled={pending || deletePending}
          onClick={closeModal}
          aria-label="Tutup kelola filter"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-ivory hover:text-charcoal disabled:opacity-50"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-5 p-5">
        {feedback?.text ? (
          <div
            role={feedback.type === "success" ? "status" : "alert"}
            className={`rounded-xl border px-4 py-2.5 text-sm ${
              feedback.type === "success"
                ? "border-success bg-success-bg text-success-ink"
                : "border-danger bg-danger-bg text-danger-ink"
            }`}
          >
            {feedback.text}
          </div>
        ) : null}

        <form
          action={formAction}
          onSubmit={(e) => e.stopPropagation()}
          className="space-y-3 rounded-[12px] border border-border bg-ivory p-4"
        >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-charcoal uppercase tracking-[0.1em]">
                  {editing ? `Ubah Filter: ${editing.label}` : "Tambah Filter Baru"}
                </p>
                {editing ? (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs font-medium text-muted underline underline-offset-4 hover:text-charcoal"
                  >
                    Batal
                  </button>
                ) : null}
              </div>

              {editing ? (
                <>
                  <input type="hidden" name="id" value={editing.id} />
                  <input type="hidden" name="prevCategory" value={editing.category} />
                  <input type="hidden" name="prevKey" value={editing.key} />
                </>
              ) : null}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="flt-label" className="mb-1 block text-xs font-medium text-charcoal">
                    Nama Filter
                  </label>
                  <input
                    id="flt-label"
                    name="label"
                    type="text"
                    required
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Contoh: Box Rotan"
                    className="form-field bg-paper"
                  />
                </div>
                <div>
                  <label htmlFor="flt-cat" className="mb-1 block text-xs font-medium text-charcoal">
                    Kategori
                  </label>
                  <select
                    id="flt-cat"
                    name="category"
                    value={category}
                    onChange={(e) =>
                      setCategory(
                        e.target.value === "undangan_digital" ? "undangan_digital" : "seserahan"
                      )
                    }
                    className="form-field bg-paper"
                  >
                    <option value="seserahan">Hias dan Sewa Seserahan</option>
                    <option value="undangan_digital">Undangan Digital</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="flt-kw" className="mb-1 block text-xs font-medium text-charcoal">
                  Kata kunci otomatis <span className="font-normal text-muted">(opsional, pisahkan koma)</span>
                </label>
                <input
                  id="flt-kw"
                  name="keywords"
                  type="text"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="Contoh: rotan, anyaman, rattan"
                  className="form-field bg-paper"
                />
              </div>

              <button type="submit" disabled={pending} className="button-primary w-full text-sm">
                {pending
                  ? "Menyimpan..."
                  : editing
                    ? "Simpan Perubahan Filter"
                    : "+ Tambah Filter"}
              </button>
            </form>

            <div className="space-y-3">
              <div role="tablist" aria-label="Kategori filter" className="flex items-center gap-5 border-b border-border">
                {(
                  [
                    { key: "seserahan", label: "Hias dan Sewa Seserahan" },
                    { key: "undangan_digital", label: "Undangan Digital" },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.key;
                  const count = filters.filter((f) => f.category === tab.key).length;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setActiveTab(tab.key);
                        if (!editing) setCategory(tab.key);
                      }}
                      className={`inline-flex min-h-[44px] items-center border-b-2 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors ${
                        active
                          ? "border-deep-sage text-deep-sage"
                          : "border-transparent text-muted hover:text-charcoal"
                      }`}
                    >
                      {tab.label} ({count})
                    </button>
                  );
                })}
              </div>

              {visibleFilters.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border-strong bg-ivory px-4 py-5 text-center text-xs text-muted">
                  Belum ada filter pada kategori ini. Tambahkan melalui formulir di atas.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-[12px] border border-border">
                  {visibleFilters.map((item) => (
                    <li
                      key={`${item.category}-${item.key}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-charcoal">{item.label}</p>
                        <p className="truncate text-[11px] text-muted">
                          Kunci: {item.key}
                          {item.keywords.length > 0 ? ` · Kata kunci: ${item.keywords.join(", ")}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label={`Ubah filter ${item.label}`}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-button-secondary-border bg-button-secondary px-3 text-xs font-medium text-button-secondary-ink transition-colors hover:border-button-secondary-border-hover hover:bg-button-secondary-hover sm:min-h-[34px]"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          <span>Ubah</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus filter ${item.label}`}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-danger/70 bg-danger-bg px-3 text-xs font-medium text-danger-ink transition-colors hover:border-danger hover:bg-danger-bg-hover sm:min-h-[34px]"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </dialog>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setActiveTab(defaultCategory);
          setCategory(defaultCategory);
          setRowMessage(null);
          setFeedbackDismissed(true);
          setOpen(true);
        }}
        className={
          compact
            ? "inline-flex min-h-[44px] items-center gap-1 text-xs font-medium text-deep-sage underline underline-offset-4 hover:opacity-80 sm:min-h-0"
            : "button-secondary shrink-0 text-sm"
        }
      >
        <SlidersHorizontal className={compact ? "h-3 w-3" : "h-4 w-4"} aria-hidden="true" />
        <span>Kelola Filter</span>
      </button>

      {modalContent && typeof document !== "undefined"
        ? createPortal(modalContent, document.body)
        : null}

      {typeof document !== "undefined"
        ? createPortal(
            <ConfirmDialog
              open={Boolean(deleteTarget)}
              title="Hapus filter?"
              description={`Filter "${deleteTarget?.label || ""}" akan dihapus dari daftar filter di Produk, Galeri, dan Beranda.`}
              confirmLabel="Ya, Hapus"
              cancelLabel="Batal"
              destructive
              pending={deletePending}
              onConfirm={confirmDelete}
              onCancel={() => {
                if (!deletePending) setDeleteTarget(null);
              }}
            />,
            document.body
          )
        : null}
    </>
  );
}
