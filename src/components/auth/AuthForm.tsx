"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
  type AuthActionState,
} from "@/app/(auth)/actions";

const initialState: AuthActionState = { status: "idle" };

interface AuthFormProps {
  mode: "login" | "register" | "forgot" | "reset";
  nextPath?: string;
  initialError?: string;
  initialNotice?: string;
  configured?: boolean;
}

export function AuthForm({
  mode,
  nextPath = "/",
  initialError,
  initialNotice,
  configured = true,
}: AuthFormProps) {
  const actionFn =
    mode === "login"
      ? loginAction
      : mode === "register"
        ? registerAction
        : mode === "forgot"
          ? forgotPasswordAction
          : resetPasswordAction;

  const [state, formAction, pending] = useActionState(actionFn, initialState);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [agreePolicy, setAgreePolicy] = useState(false);

  const feedbackMessage = state.message || initialError || initialNotice;
  const isSuccessFeedback =
    state.status === "success" || (!state.message && !initialError && Boolean(initialNotice));
  const feedbackTone = isSuccessFeedback
    ? "border-success bg-success-bg text-success-ink"
    : "border-danger bg-danger-bg text-danger-ink";

  const nextQuery = nextPath && nextPath !== "/" ? `?next=${encodeURIComponent(nextPath)}` : "";

  return (
    <div className="w-full max-w-md rounded-[18px] border border-border bg-paper p-6 sm:p-8">
      <div className="mb-6">
        <Link href="/" className="editorial-heading text-2xl tracking-tight text-charcoal">
          Serah.in
        </Link>
        <h1 className="editorial-heading mt-5 text-3xl sm:text-4xl">
          {mode === "login" && "Masuk ke Akun"}
          {mode === "register" && "Daftar Akun Baru"}
          {mode === "forgot" && "Atur Ulang Kata Sandi"}
          {mode === "reset" && "Buat Kata Sandi Baru"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {mode === "login" && "Masuk untuk melihat detail produk, membuat pesanan, dan memantau status."}
          {mode === "register" && "Buat akun customer untuk memesan paket seserahan atau undangan digital."}
          {mode === "forgot" && "Masukkan email akun Anda untuk menerima tautan pemulihan kata sandi."}
          {mode === "reset" && "Gunakan kata sandi minimal 8 karakter untuk mengamankan akun Anda."}
        </p>
      </div>

      {!configured ? (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-warning bg-warning-bg px-4 py-3 text-sm leading-relaxed text-warning-ink"
        >
          Koneksi Supabase belum dikonfigurasi pada file <code>.env.local</code>. Formulir ini tetap
          memvalidasi input, namun autentikasi aktif setelah kunci proyek diisi.
        </div>
      ) : null}

      {feedbackMessage ? (
        <div
          role={isSuccessFeedback ? "status" : "alert"}
          className={`mb-5 rounded-xl border px-4 py-3 text-sm leading-relaxed ${feedbackTone}`}
        >
          {feedbackMessage}
        </div>
      ) : null}

      <form action={formAction} noValidate className="space-y-4">
        <input type="hidden" name="next" value={nextPath} />

        {mode === "register" ? (
          <div>
            <label htmlFor="fullName" className="mb-1.5 block text-sm font-medium text-charcoal">
              Nama lengkap
            </label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nama lengkap Anda"
              aria-invalid={Boolean(state.fieldErrors?.fullName)}
              aria-describedby={state.fieldErrors?.fullName ? "fullName-error" : undefined}
              className="form-field"
              required
            />
            {state.fieldErrors?.fullName ? (
              <p id="fullName-error" className="mt-1.5 text-sm text-danger-ink">
                {state.fieldErrors.fullName}
              </p>
            ) : null}
          </div>
        ) : null}

        {mode !== "reset" ? (
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-charcoal">
              Email
            </label>
            <input
              id="email"
              name="email"
              type={mode === "login" ? "text" : "email"}
              inputMode="email"
              autoComplete={mode === "login" ? "username" : "email"}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={mode === "login" ? "nama@email.com atau admin" : "nama@email.com"}
              aria-invalid={Boolean(state.fieldErrors?.email)}
              aria-describedby={state.fieldErrors?.email ? "email-error" : undefined}
              className="form-field"
              required
            />
            {state.fieldErrors?.email ? (
              <p id="email-error" className="mt-1.5 text-sm text-danger-ink">
                {state.fieldErrors.email}
              </p>
            ) : null}
          </div>
        ) : null}

        {mode === "register" ? (
          <div>
            <label htmlFor="phone" className="mb-1.5 block text-sm font-medium text-charcoal">
              Nomor WhatsApp <span className="font-normal text-muted">(opsional)</span>
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              aria-invalid={Boolean(state.fieldErrors?.phone)}
              aria-describedby={state.fieldErrors?.phone ? "phone-error" : undefined}
              className="form-field"
            />
            {state.fieldErrors?.phone ? (
              <p id="phone-error" className="mt-1.5 text-sm text-danger-ink">
                {state.fieldErrors.phone}
              </p>
            ) : null}
          </div>
        ) : null}

        {mode !== "forgot" ? (
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="password" className="text-sm font-medium text-charcoal">
                {mode === "reset" ? "Kata sandi baru" : "Kata sandi"}
              </label>
              {mode === "login" ? (
                <Link
                  href="/forgot-password"
                  className="text-sm font-medium text-deep-sage underline-offset-4 hover:underline"
                >
                  Lupa kata sandi?
                </Link>
              ) : null}
            </div>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder={mode === "login" ? "Masukkan kata sandi" : "Minimal 8 karakter"}
                aria-invalid={Boolean(state.fieldErrors?.password)}
                aria-describedby={state.fieldErrors?.password ? "password-error" : undefined}
                className="form-field pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                aria-pressed={showPassword}
                className="absolute top-0 right-0 flex h-[44px] w-[44px] items-center justify-center rounded-r-xl text-muted hover:text-charcoal"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {state.fieldErrors?.password ? (
              <p id="password-error" className="mt-1.5 text-sm text-danger-ink">
                {state.fieldErrors.password}
              </p>
            ) : null}
          </div>
        ) : null}

        {mode === "register" || mode === "reset" ? (
          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-1.5 block text-sm font-medium text-charcoal"
            >
              Konfirmasi kata sandi
            </label>
            <div className="relative">
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Ulangi kata sandi"
                aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
                aria-describedby={
                  state.fieldErrors?.confirmPassword ? "confirmPassword-error" : undefined
                }
                className="form-field pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={
                  showConfirm ? "Sembunyikan konfirmasi kata sandi" : "Tampilkan konfirmasi kata sandi"
                }
                aria-pressed={showConfirm}
                className="absolute top-0 right-0 flex h-[44px] w-[44px] items-center justify-center rounded-r-xl text-muted hover:text-charcoal"
              >
                {showConfirm ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {state.fieldErrors?.confirmPassword ? (
              <p id="confirmPassword-error" className="mt-1.5 text-sm text-danger-ink">
                {state.fieldErrors.confirmPassword}
              </p>
            ) : null}
          </div>
        ) : null}

        {mode === "register" ? (
          <div>
            <label className="flex min-h-[44px] items-start gap-3 py-1 text-sm text-charcoal">
              <input
                type="checkbox"
                name="agreePolicy"
                checked={agreePolicy}
                onChange={(e) => setAgreePolicy(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-border-strong accent-deep-sage"
                aria-invalid={Boolean(state.fieldErrors?.agreePolicy)}
              />
              <span className="leading-snug text-muted">
                Saya menyetujui ketentuan hias dan sewa seserahan dan layanan undangan digital yang berlaku.
              </span>
            </label>
            {state.fieldErrors?.agreePolicy ? (
              <p className="mt-1 text-sm text-danger-ink">{state.fieldErrors.agreePolicy}</p>
            ) : null}
          </div>
        ) : null}

        <button type="submit" disabled={pending} className="button-primary mt-2 w-full">
          {pending && "Memproses..."}
          {!pending && mode === "login" && "Masuk"}
          {!pending && mode === "register" && "Buat Akun"}
          {!pending && mode === "forgot" && "Kirim Tautan Pemulihan"}
          {!pending && mode === "reset" && "Simpan Kata Sandi Baru"}
        </button>
      </form>

      <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted">
        {mode === "login" ? (
          <>
            Belum punya akun?{" "}
            <Link
              href={`/register${nextQuery}`}
              className="font-medium text-deep-sage underline-offset-4 hover:underline"
            >
              Daftar sekarang
            </Link>
          </>
        ) : (
          <>
            Sudah punya akun?{" "}
            <Link
              href={`/login${nextQuery}`}
              className="font-medium text-deep-sage underline-offset-4 hover:underline"
            >
              Kembali ke halaman masuk
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
