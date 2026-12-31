"use client";

import { useActionState, useEffect, useRef } from "react";
import { saveCategoryAction, type AdminActionState } from "@/app/admin/actions";

const initialState: AdminActionState = { status: "idle" };

export function CategoryCreateForm() {
  const [state, formAction, pending] = useActionState(saveCategoryAction, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-4 rounded-[18px] border border-border bg-paper p-5"
    >
      <h2 className="editorial-heading text-2xl">Tambah Kategori Baru</h2>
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="cat-name" className="mb-1.5 block text-sm font-medium text-charcoal">
            Nama kategori
          </label>
          <input
            id="cat-name"
            name="name"
            type="text"
            placeholder="Contoh: Mahar Custom"
            className="form-field"
            required
          />
        </div>
        <div>
          <label htmlFor="cat-slug" className="mb-1.5 block text-sm font-medium text-charcoal">
            Slug <span className="font-normal text-muted">(opsional)</span>
          </label>
          <input
            id="cat-slug"
            name="slug"
            type="text"
            placeholder="mahar-custom"
            className="form-field"
          />
        </div>
        <div>
          <label htmlFor="cat-order" className="mb-1.5 block text-sm font-medium text-charcoal">
            Urutan tampil
          </label>
          <input
            id="cat-order"
            name="sortOrder"
            type="number"
            min={0}
            defaultValue={3}
            className="form-field"
          />
        </div>
      </div>

      <div>
        <label htmlFor="cat-desc" className="mb-1.5 block text-sm font-medium text-charcoal">
          Deskripsi singkat
        </label>
        <input
          id="cat-desc"
          name="description"
          type="text"
          placeholder="Ringkasan kategori untuk katalog"
          className="form-field"
        />
      </div>

      <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-charcoal">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked
          className="h-5 w-5 rounded accent-deep-sage"
        />
        <span>Kategori aktif</span>
      </label>

      <button type="submit" disabled={pending} className="button-primary">
        {pending ? "Menyimpan..." : "Simpan Kategori"}
      </button>
    </form>
  );
}
