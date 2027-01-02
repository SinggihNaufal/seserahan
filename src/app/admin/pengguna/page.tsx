import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { listRevisionFeeSummaryByOrderIds } from "@/lib/data/invitationRevisions";
import { createAdminClient } from "@/lib/supabase/admin";
import { sanitizeBrandDisplayName } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { formatDateId, formatRupiah } from "@/lib/domain/orders";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = {
  title: "Data Pembeli & Pengguna",
};

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdmin("/admin/pengguna");
  const params = await searchParams;
  const q = params.q?.trim().toLowerCase() || "";
  const supabase = await createClient();

  const [{ data: users }, { data: orders }, revisionFeeMap] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, phone, role, created_at")
      .order("created_at", { ascending: false }),
    supabase.from("orders").select("id, user_id, total, order_status"),
    listRevisionFeeSummaryByOrderIds(),
  ]);

  const emailMap = new Map<string, string>();
  try {
    const admin = createAdminClient();
    const perPage = 200;
    for (let page = 1; page <= 5; page += 1) {
      const { data: authUsers } = await admin.auth.admin.listUsers({ page, perPage });
      const batch = authUsers?.users ?? [];
      for (const u of batch) {
        if (u.email) emailMap.set(u.id, u.email);
      }
      if (batch.length < perPage) break;
    }
  } catch {
    // Email lookup requires SUPABASE_SERVICE_ROLE_KEY; gracefully omit if unavailable.
  }

  const statsMap = new Map<string, { count: number; total: number }>();
  for (const ord of orders ?? []) {
    if (ord.order_status === "cancelled") continue;
    const current = statsMap.get(ord.user_id) ?? { count: 0, total: 0 };
    const paidRevisionFee = revisionFeeMap.get(ord.id)?.paidFee ?? 0;
    statsMap.set(ord.user_id, {
      count: current.count + 1,
      total: current.total + Number(ord.total || 0) + paidRevisionFee,
    });
  }

  const list = (users ?? []).filter((person) => {
    if (!q) return true;
    const cleanName = sanitizeBrandDisplayName(person.full_name).toLowerCase();
    const email = (emailMap.get(person.id) || "").toLowerCase();
    const phone = String(person.phone || "").toLowerCase();
    return cleanName.includes(q) || email.includes(q) || phone.includes(q);
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="editorial-heading text-3xl sm:text-4xl">Data Pembeli</h1>
      </header>

      <form
        method="get"
        action="/admin/pengguna"
        className="flex flex-col gap-2 rounded-[18px] border border-border bg-paper p-4 sm:flex-row sm:items-end"
      >
        <div className="min-w-0 flex-1">
          <label htmlFor="usr-q" className="mb-1 block text-xs font-medium text-charcoal">
            Cari nama, email, atau nomor WhatsApp
          </label>
          <input
            id="usr-q"
            name="q"
            type="search"
            defaultValue={params.q || ""}
            placeholder="Ketik nama atau nomor..."
            className="form-field"
          />
        </div>
        <button type="submit" className="button-primary shrink-0">
          Cari
        </button>
      </form>

      {list.length === 0 ? (
        <EmptyState
          title={q ? "Pengguna tidak ditemukan" : "Belum ada pengguna"}
          description={
            q
              ? "Coba kata kunci pencarian yang lain atau reset pencarian."
              : "Akun pembeli yang mendaftar lewat halaman registrasi akan tampil di sini."
          }
          actionLabel={q ? "Reset Pencarian" : undefined}
          actionHref={q ? "/admin/pengguna" : undefined}
        />
      ) : (
        <div className="space-y-3">
          {list.map((person) => {
            const stats = statsMap.get(person.id) ?? { count: 0, total: 0 };
            const email = emailMap.get(person.id);
            const cleanName = sanitizeBrandDisplayName(person.full_name) || "Pengguna tanpa nama";
            const waClean = String(person.phone || "").replace(/\D/g, "");
            const waNumber = waClean.startsWith("0") ? `62${waClean.slice(1)}` : waClean;
            return (
              <article
                key={person.id}
                className="flex flex-col gap-3 rounded-[18px] border border-border bg-paper p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-charcoal">{cleanName}</p>
                    <span
                      className={`status-badge ${
                        person.role === "admin"
                          ? "bg-deep-sage text-paper"
                          : "bg-surface-subtle text-charcoal"
                      }`}
                    >
                      {person.role}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {email ? `${email} · ` : ""}WhatsApp: {person.phone || "Belum diisi"} ·
                    Terdaftar {formatDateId(person.created_at)}
                  </p>
                  {waNumber.length >= 9 ? (
                    <a
                      href={`https://wa.me/${waNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-block text-xs font-medium text-deep-sage underline underline-offset-4"
                    >
                      Chat WhatsApp
                    </a>
                  ) : null}
                </div>

                <div className="shrink-0 text-left sm:text-right">
                  <p className="text-sm font-semibold text-charcoal">
                    {stats.count} pesanan
                  </p>
                  <p className="text-xs text-muted">
                    Total: {formatRupiah(stats.total)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
