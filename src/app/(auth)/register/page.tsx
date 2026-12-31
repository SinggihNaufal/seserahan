import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { getOptionalUser } from "@/lib/auth/guards";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Daftar Akun",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next, "/");

  const session = await getOptionalUser();
  if (session) {
    redirect(session.profile.role === "admin" ? "/admin" : nextPath);
  }

  return (
    <AuthForm
      mode="register"
      nextPath={nextPath}
      configured={isSupabaseConfigured()}
    />
  );
}
