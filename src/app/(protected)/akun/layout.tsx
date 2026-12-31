import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { AccountNav } from "@/components/account/AccountNav";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser("/akun");
  if (profile.role === "admin") {
    redirect("/admin");
  }

  return (
    <div className="page-container py-8 lg:py-12">
      <div className="mx-auto max-w-[900px] space-y-8">
        <AccountNav />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
