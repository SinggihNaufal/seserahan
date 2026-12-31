import "server-only";
import { createClient } from "@supabase/supabase-js";

// Cookie-free anon client safe for use inside unstable_cache for public read-only data.
export function createPublicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}
