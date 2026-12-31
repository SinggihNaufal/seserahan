"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  getBusinessConfig,
  isDemoPaymentEnabled,
  isSupabaseConfigured,
  sanitizeBrandDisplayName,
} from "@/lib/supabase/env";
import { sanitizeNextPath } from "@/lib/auth/redirect";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validators/schemas";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: {
    fullName?: string;
    email?: string;
    phone?: string;
  };
}

function mapFieldErrors(
  issues: { path: (string | number)[]; message: string }[]
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

async function cleanAdminProfileName(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  fullName: string | null | undefined
) {
  if (/wedding atelier/i.test(fullName || "")) {
    const cleaned = sanitizeBrandDisplayName(fullName) || "Admin Serah.in";
    await supabase.from("profiles").update({ full_name: cleaned }).eq("id", userId);
  }
}

export async function loginAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const rawEmail = String(formData.get("email") || "").trim();
  const rawPassword = String(formData.get("password") || "");
  const rawNext = String(formData.get("next") || "").trim();

  // shortcut: local admin/admin login alias, gated by DEMO_PAYMENT_ENABLED env flag.
  const isAdminAlias =
    isDemoPaymentEnabled() &&
    rawEmail.toLowerCase() === "admin" &&
    rawPassword === "admin";

  if (isAdminAlias) {
    if (!isSupabaseConfigured()) {
      return {
        status: "error",
        message: "Konfigurasi Supabase belum lengkap pada .env.local.",
        values: { email: rawEmail },
      };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: process.env.DEMO_ADMIN_EMAIL || "admin@atelier.id",
      password: process.env.DEMO_ADMIN_PASSWORD || "admin12345",
    });

    if (error) {
      return {
        status: "error",
        message: "Akun admin belum tersedia di Supabase.",
        values: { email: rawEmail },
      };
    }

    if (data.user) {
      const { data: adminProfile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", data.user.id)
        .maybeSingle();
      await cleanAdminProfileName(supabase, data.user.id, adminProfile?.full_name);
    }

    redirect(
      rawNext && rawNext !== "/akun" && rawNext !== "/"
        ? sanitizeNextPath(rawNext, "/admin")
        : "/admin"
    );
  }

  const parsed = loginSchema.safeParse({
    email: rawEmail,
    password: rawPassword,
    next: rawNext || undefined,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa kembali email dan kata sandi Anda.",
      fieldErrors: mapFieldErrors(parsed.error.issues),
      values: { email: rawEmail },
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      status: "error",
      message: "Konfigurasi Supabase belum lengkap pada .env.local.",
      values: { email: rawEmail },
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    const errMsg = (error?.message || "").toLowerCase();
    return {
      status: "error",
      message: errMsg.includes("email not confirmed")
        ? "Email Anda belum terverifikasi. Periksa kotak masuk email atau hubungi admin."
        : "Email atau kata sandi tidak cocok. Silakan coba lagi.",
      values: { email: rawEmail },
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profile?.role === "admin") {
    await cleanAdminProfileName(supabase, data.user.id, profile.full_name);
    redirect(
      rawNext && rawNext !== "/akun" && rawNext !== "/"
        ? sanitizeNextPath(rawNext, "/admin")
        : "/admin"
    );
  }

  redirect(sanitizeNextPath(parsed.data.next, "/"));
}

export async function registerAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const rawValues = {
    fullName: String(formData.get("fullName") || ""),
    email: String(formData.get("email") || "").trim(),
    phone: String(formData.get("phone") || "").trim(),
  };

  const parsed = registerSchema.safeParse({
    fullName: rawValues.fullName,
    email: rawValues.email,
    phone: rawValues.phone,
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    agreePolicy: formData.get("agreePolicy"),
    next: formData.get("next") || undefined,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Mohon lengkapi data pendaftaran yang ditandai.",
      fieldErrors: mapFieldErrors(parsed.error.issues),
      values: rawValues,
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      status: "error",
      message: "Konfigurasi Supabase belum lengkap pada .env.local.",
      values: rawValues,
    };
  }

  const supabase = await createClient();
  const nextPath = sanitizeNextPath(parsed.data.next, "/");

  // Auto-confirm new customer accounts via server service role so users can sign in immediately.
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    let createdUserId: string | null = null;
    let adminCreateFailed = false;
    try {
      const admin = createAdminClient();
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: parsed.data.email,
        password: parsed.data.password,
        email_confirm: true,
        user_metadata: {
          full_name: parsed.data.fullName,
          phone: parsed.data.phone,
        },
      });

      if (createErr) {
        const msg = createErr.message.toLowerCase();
        if (
          msg.includes("already") ||
          msg.includes("registered") ||
          msg.includes("exists") ||
          msg.includes("duplicate")
        ) {
          return {
            status: "error",
            message: "Email tersebut sudah terdaftar. Silakan masuk atau gunakan email lain.",
            values: rawValues,
          };
        }
        adminCreateFailed = true;
      } else if (created.user?.id) {
        createdUserId = created.user.id;
        await admin.from("profiles").upsert(
          {
            id: createdUserId,
            full_name: parsed.data.fullName,
            phone: parsed.data.phone,
          },
          { onConflict: "id" }
        );
      } else {
        adminCreateFailed = true;
      }
    } catch {
      adminCreateFailed = true;
    }

    if (createdUserId && !adminCreateFailed) {
      const { error: loginErr } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (loginErr) {
        redirect(`/login?registered=1&next=${encodeURIComponent(nextPath)}`);
      }

      redirect(nextPath);
    }
  }

  const { siteUrl } = getBusinessConfig();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
      },
      emailRedirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent(nextPath)}`,
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    return {
      status: "error",
      message:
        msg.includes("already") || msg.includes("registered") || msg.includes("exists")
          ? "Email tersebut sudah terdaftar. Silakan masuk atau gunakan email lain."
          : "Pendaftaran belum berhasil. Silakan coba kembali.",
      values: rawValues,
    };
  }

  if (data.session) {
    redirect(nextPath);
  }

  return {
    status: "success",
    message:
      "Akun berhasil dibuat. Periksa kotak masuk email Anda untuk memverifikasi akun sebelum masuk.",
  };
}

export async function forgotPasswordAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Masukkan alamat email yang valid.",
      fieldErrors: mapFieldErrors(parsed.error.issues),
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      status: "error",
      message: "Konfigurasi Supabase belum lengkap pada .env.local.",
    };
  }

  const supabase = await createClient();
  const { siteUrl } = getBusinessConfig();

  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
  });

  return {
    status: "success",
    message:
      "Jika email terdaftar, tautan untuk mengatur ulang kata sandi telah dikirim ke kotak masuk Anda.",
  };
}

export async function resetPasswordAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa kembali kata sandi baru Anda.",
      fieldErrors: mapFieldErrors(parsed.error.issues),
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      status: "error",
      message: "Konfigurasi Supabase belum lengkap.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return {
      status: "error",
      message: "Tautan reset sudah tidak berlaku atau sesi berakhir. Minta tautan baru.",
    };
  }

  redirect("/akun?notice=kata-sandi-diperbarui");
}

export async function logoutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
