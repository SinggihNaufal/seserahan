import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { getOptionalUser } from "@/lib/auth/guards";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Masuk",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; registered?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next, "/");

  const session = await getOptionalUser();
  if (session) {
    redirect(session.profile.role === "admin" ? "/admin" : nextPath);
  }

  const initialError =
    params.error === "tautan-tidak-valid"
      ? "Tautan verifikasi tidak valid atau sudah kedaluwarsa."
      : params.error === "supabase-belum-siap"
        ? "Konfigurasi Supabase belum diisi di file .env.local."
        : undefined;

  const initialNotice =
    params.registered === "1"
      ? "Akun berhasil dibuat. Silakan masuk dengan email dan kata sandi Anda."
      : undefined;

  return (
    <AuthForm
      mode="login"
      nextPath={nextPath}
      initialError={initialError}
      initialNotice={initialNotice}
      configured={isSupabaseConfigured()}
    />
  );
}
