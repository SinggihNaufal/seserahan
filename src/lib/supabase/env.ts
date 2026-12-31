export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && anonKey && /^https?:\/\//.test(url));
}

export function getSupabasePublicEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      "Konfigurasi Supabase belum lengkap. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local."
    );
  }
  return { url, anonKey };
}

export function isDemoPaymentEnabled(): boolean {
  if (typeof window !== "undefined") {
    return process.env.NEXT_PUBLIC_DEMO_PAYMENT_ENABLED !== "false";
  }
  return (
    process.env.DEMO_PAYMENT_ENABLED !== "false" &&
    process.env.NEXT_PUBLIC_DEMO_PAYMENT_ENABLED !== "false"
  );
}

export function getBusinessConfig() {
  const name = process.env.NEXT_PUBLIC_BUSINESS_NAME || "Serah.in";
  const rawWa = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "6281200000000").replace(/\D/g, "");
  const whatsappNumber = rawWa.length >= 9 ? rawWa : "6281200000000";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return { name, whatsappNumber, siteUrl };
}

export function sanitizeBrandDisplayName(value: string | null | undefined): string {
  if (!value) return "";
  return value.replace(/wedding atelier/gi, "Serah.in").trim();
}
