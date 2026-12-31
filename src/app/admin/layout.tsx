import { requireAdmin } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { getBusinessConfig, sanitizeBrandDisplayName } from "@/lib/supabase/env";
import { AdminShell } from "@/components/admin/AdminShell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await requireAdmin("/admin");
  const { name } = getBusinessConfig();

  let displayName = sanitizeBrandDisplayName(profile.full_name);
  if (/wedding atelier/i.test(profile.full_name || "")) {
    const cleaned = displayName || "Admin Serah.in";
    const supabase = await createClient();
    await supabase.from("profiles").update({ full_name: cleaned }).eq("id", user.id);
    displayName = cleaned;
  }

  return (
    <AdminShell
      businessName={name}
      adminName={displayName || user.email || "Admin"}
    >
      {children}
    </AdminShell>
  );
}
