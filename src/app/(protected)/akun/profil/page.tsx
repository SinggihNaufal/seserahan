import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { ProfileForm } from "@/components/account/ProfileForm";

export const metadata: Metadata = {
  title: "Profil Akun",
};

export const dynamic = "force-dynamic";

export default async function AccountProfilePage() {
  const { user, profile } = await requireUser("/akun/profil");

  return (
    <div className="space-y-6">
      <header>
        <h1 className="editorial-heading text-3xl sm:text-4xl">Profil Saya</h1>
        <p className="mt-1.5 text-sm text-muted">
          Perbarui nama lengkap dan nomor WhatsApp yang digunakan saat checkout.
        </p>
      </header>

      <ProfileForm
        email={user.email || ""}
        fullName={profile.full_name}
        phone={profile.phone}
        role={profile.role}
      />
    </div>
  );
}
