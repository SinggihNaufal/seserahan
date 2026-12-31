import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AccountDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  if (params.error) qs.set("error", params.error);
  if (params.notice) qs.set("notice", params.notice);
  const query = qs.toString();
  redirect(query ? `/akun/pesanan?${query}` : "/akun/pesanan");
}
