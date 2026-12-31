import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { CartItemWithProduct } from "@/types/database";

export interface CartFetchResult {
  configured: boolean;
  migrationRequired: boolean;
  error: string | null;
  items: CartItemWithProduct[];
}

export const getUserCartCount = cache(async (userId: string): Promise<number> => {
  if (!isSupabaseConfigured()) return 0;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("cart_items")
      .select("quantity")
      .eq("user_id", userId);
    if (error || !data) return 0;
    return data.reduce((sum, row) => sum + Number(row.quantity || 0), 0);
  } catch {
    return 0;
  }
});

export async function getUserCart(userId: string): Promise<CartFetchResult> {
  if (!isSupabaseConfigured()) {
    return { configured: false, migrationRequired: false, error: null, items: [] };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("cart_items")
      .select(
        "id, user_id, product_id, variant_id, quantity, created_at, updated_at, product:products(*, category:categories(*)), variant:product_variants(*)"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("cart_items") && (msg.includes("does not exist") || msg.includes("schema cache"))) {
        return { configured: true, migrationRequired: true, error: null, items: [] };
      }
      return {
        configured: true,
        migrationRequired: false,
        error: "Keranjang belum dapat dimuat. Silakan coba kembali.",
        items: [],
      };
    }

    const items = (data ?? [])
      .map((row) => {
        const product = Array.isArray(row.product) ? row.product[0] : row.product;
        const variant = Array.isArray(row.variant) ? row.variant[0] : row.variant;
        return {
          ...row,
          product,
          variant: variant ?? null,
        };
      })
      .filter((row) => Boolean(row.product)) as CartItemWithProduct[];

    return { configured: true, migrationRequired: false, error: null, items };
  } catch {
    return {
      configured: true,
      migrationRequired: false,
      error: "Terjadi kendala saat menghubungkan ke database keranjang.",
      items: [],
    };
  }
}
