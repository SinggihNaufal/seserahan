"use client";

import { useActionState } from "react";
import { updateProfileAction, type ProfileActionState } from "@/app/(protected)/akun/actions";

const initialState: ProfileActionState = { status: "idle" };

export function ProfileForm({
  email,
  fullName,
  phone,
  role,
}: {
  email: string;
  fullName: string;
  phone: string;
  role: string;
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initialState);

  return (
    <form
      action={formAction}
      noValidate
      className="w-full space-y-5 rounded-[10px] border border-border bg-paper p-6 sm:p-8"
    >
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

      <div>
        <label htmlFor="profile-email" className="mb-1.5 block text-sm font-medium text-charcoal">
          Email akun
        </label>
        <input id="profile-email" type="email" value={email} disabled className="form-field" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="profile-name" className="mb-1.5 block text-sm font-medium text-charcoal">
            Nama lengkap
          </label>
          <input
            id="profile-name"
            name="fullName"
            type="text"
            defaultValue={fullName}
            placeholder="Nama lengkap Anda"
            className="form-field"
            required
          />
        </div>

        <div>
          <label htmlFor="profile-phone" className="mb-1.5 block text-sm font-medium text-charcoal">
            Nomor WhatsApp
          </label>
          <input
            id="profile-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={phone}
            placeholder="08xxxxxxxxxx"
            className="form-field"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-xs text-muted">
          Peran akun: <span className="font-medium text-charcoal">{role}</span>
        </p>

        <button type="submit" disabled={pending} className="button-primary">
          {pending ? "Menyimpan..." : "Simpan Perubahan"}
        </button>
      </div>
    </form>
  );
}
