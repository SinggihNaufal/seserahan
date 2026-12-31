import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Profile } from "@/types/database";

export interface AuthenticatedContext {
  user: User;
  profile: Profile;
}

export const getOptionalUser = cache(async (): Promise<AuthenticatedContext | null> => {
  if (!isSupabaseConfigured()) return null;

  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore.getAll().some((c) => c.name.startsWith("sb-"));
  if (!hasAuthCookie) return null;

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, phone, role, created_at, updated_at")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return {
      user,
      profile: {
        id: user.id,
        full_name: String(user.user_metadata?.full_name || ""),
        phone: String(user.user_metadata?.phone || ""),
        role: "customer",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    };
  }

  return { user, profile: profile as Profile };
});

export async function requireUser(nextPath = "/akun"): Promise<AuthenticatedContext> {
  const ctx = await getOptionalUser();
  if (!ctx) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return ctx;
}

export async function requireAdmin(nextPath = "/admin"): Promise<AuthenticatedContext> {
  const ctx = await requireUser(nextPath);
  if (ctx.profile.role !== "admin") {
    redirect("/akun?error=akses-ditolak");
  }
  return ctx;
}
