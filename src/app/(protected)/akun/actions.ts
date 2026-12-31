"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validators/schemas";

export interface ProfileActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

export async function updateProfileAction(
  _prev: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const { user } = await requireUser("/akun/profil");
  const parsed = profileSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone") || "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Periksa kembali data profil Anda.",
    };
  }

  const supabase = await createClient();
  // Role is intentionally omitted here and guarded by DB trigger/RLS.
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
    })
    .eq("id", user.id);

  if (error) {
    return {
      status: "error",
      message: "Profil belum berhasil disimpan. Silakan coba kembali.",
    };
  }

  revalidatePath("/akun");
  revalidatePath("/akun/profil");
  revalidatePath("/admin", "layout");
  revalidatePath("/admin/profil");
  revalidatePath("/admin/pengguna");
  revalidatePath("/admin/log-aktivitas");
  return {
    status: "success",
    message: "Perubahan profil telah disimpan.",
  };
}
