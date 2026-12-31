"use client";

import { useActionState, useState } from "react";
import { saveCategoryAction, type AdminActionState } from "@/app/admin/actions";

const initialState: AdminActionState = { status: "idle" };

interface CategoryEditFormProps {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export function CategoryEditForm({
  id,
  name,
  slug,
  description,
  sortOrder,
  isActive,
}: CategoryEditFormProps) {
  const [editing, setEditing] = useState(false);
  const [state, formAction, pending] = useActionState(saveCategoryAction, initialState);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="inline-flex min-h-[36px] items-center rounded-full border border-border-strong bg-paper px-3 text-xs font-medium text-charcoal hover:bg-surface-subtle"
      >
        Edit
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="mt-4 w-full space-y-3 border-t border-border pt-4"
    >
      <input type="hidden" name="id" value={id} />
      {state.message ? (
        <div
          role={state.status === "success" ? "status" : "alert"}
          className={`rounded-xl border px-3 py-2 text-xs ${
            state.status === "success"
              ? "border-success bg-success-bg text-success-ink"
              : "border-danger bg-danger-bg text-danger-ink"
          }`}
        >
          {state.message}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={`cat-edit-name-${id}`} className="mb-1 block text-xs font-medium text-charcoal">
            Nama kategori
          </label>
          <input
            id={`cat-edit-name-${id}`}
            name="name"
            type="text"
            defaultValue={name}
            className="form-field"
            required
          />
        </div>
        <div>
          <label htmlFor={`cat-edit-slug-${id}`} className="mb-1 block text-xs font-medium text-charcoal">
            Slug
          </label>
          <input
            id={`cat-edit-slug-${id}`}
            name="slug"
            type="text"
            defaultValue={slug}
            className="form-field"
            required
          />
        </div>
        <div>
          <label htmlFor={`cat-edit-order-${id}`} className="mb-1 block text-xs font-medium text-charcoal">
            Urutan
          </label>
          <input
            id={`cat-edit-order-${id}`}
            name="sortOrder"
            type="number"
            min={0}
            defaultValue={sortOrder}
            className="form-field"
          />
        </div>
      </div>

      <div>
        <label htmlFor={`cat-edit-desc-${id}`} className="mb-1 block text-xs font-medium text-charcoal">
          Deskripsi
        </label>
        <input
          id={`cat-edit-desc-${id}`}
          name="description"
          type="text"
          defaultValue={description}
          className="form-field"
        />
      </div>

      <label className="flex min-h-[38px] items-center gap-2 text-xs font-medium text-charcoal">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={isActive}
          className="h-4 w-4 rounded accent-deep-sage"
        />
        <span>Kategori aktif</span>
      </label>

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="button-primary min-h-[38px] px-4 text-[10px]">
          {pending ? "Menyimpan..." : "Simpan Perubahan"}
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="button-secondary min-h-[38px] px-4 text-[10px]"
        >
          Tutup
        </button>
      </div>
    </form>
  );
}
