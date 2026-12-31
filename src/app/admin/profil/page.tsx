import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { sanitizeBrandDisplayName } from "@/lib/supabase/env";
import { ProfileForm } from "@/components/account/ProfileForm";

export const metadata: Metadata = {
  title: "Profil Admin",
};

export const dynamic = "force-dynamic";

export default async function AdminProfilePage() {
  const { user, profile } = await requireAdmin("/admin/profil");

  return (
    <div className="space-y-6">
      <header>
        <h1 className="editorial-heading text-3xl sm:text-4xl">Profil Admin</h1>
      </header>

      <ProfileForm
        email={user.email || ""}
        fullName={sanitizeBrandDisplayName(profile.full_name)}
        phone={profile.phone}
        role={profile.role}
      />
    </div>
  );
}
