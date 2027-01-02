"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { getUserCart } from "@/lib/data/cart";
import {
  DEFAULT_DIGITAL_TERMS,
  DEFAULT_RENTAL_TERMS,
  filterSelectedCartItems,
  normalizeInvitationLiveUrl,
  summarizeCart,
} from "@/lib/domain/orders";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  cartAddSchema,
  cartCheckoutSchema,
  cartUpdateQtySchema,
} from "@/lib/validators/schemas";

export interface CartActionResult {
  status: "success" | "error";
  message: string;
}

export interface CartCheckoutState {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function addToCartAction(input: {
  productId: string;
  variantId?: string | null;
  quantity: number;
  redirectToCheckout?: boolean;
}): Promise<CartActionResult> {
  const { user } = await requireUser("/produk");

  const parsed = cartAddSchema.safeParse({
    productId: input.productId,
    variantId: input.variantId || "",
    quantity: input.quantity,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message || "Pilihan produk tidak valid.",
    };
  }

  const supabase = await createClient();
  const variantId = parsed.data.variantId || null;

  const { data: product } = await supabase
    .from("products")
    .select("id, is_active")
    .eq("id", parsed.data.productId)
    .maybeSingle();

  if (!product || !product.is_active) {
    return { status: "error", message: "Produk tidak tersedia saat ini." };
  }

  let existingQuery = supabase
    .from("cart_items")
    .select("id, quantity")
    .eq("user_id", user.id)
    .eq("product_id", parsed.data.productId);

  existingQuery = variantId
    ? existingQuery.eq("variant_id", variantId)
    : existingQuery.is("variant_id", null);

  const { data: existing, error: fetchErr } = await existingQuery.maybeSingle();

  if (fetchErr && fetchErr.message.toLowerCase().includes("cart_items")) {
    return {
      status: "error",
      message: "Tabel keranjang belum tersedia. Jalankan migrasi SQL 0004 terlebih dahulu.",
    };
  }

  let cartItemId: string;
  if (existing?.id) {
    const nextQty = Math.min(50, existing.quantity + parsed.data.quantity);
    const { error } = await supabase
      .from("cart_items")
      .update({ quantity: nextQty })
      .eq("id", existing.id)
      .eq("user_id", user.id);

    if (error) {
      return { status: "error", message: "Gagal memperbarui jumlah item di keranjang." };
    }
    cartItemId = existing.id;
  } else {
    const { data: inserted, error } = await supabase
      .from("cart_items")
      .insert({
        user_id: user.id,
        product_id: parsed.data.productId,
        variant_id: variantId,
        quantity: parsed.data.quantity,
      })
      .select("id")
      .single();

    if (error || !inserted?.id) {
      return { status: "error", message: "Gagal menambahkan produk ke keranjang." };
    }
    cartItemId = inserted.id;
  }

  revalidatePath("/", "layout");
  revalidatePath("/keranjang");
  revalidatePath("/checkout");

  if (input.redirectToCheckout) {
    redirect(`/checkout?items=${encodeURIComponent(cartItemId)}`);
  }

  return { status: "success", message: "Produk berhasil ditambahkan ke keranjang." };
}

export async function updateCartItemQtyAction(
  cartItemId: string,
  quantity: number
): Promise<CartActionResult> {
  const { user } = await requireUser("/keranjang");
  const parsed = cartUpdateQtySchema.safeParse({ cartItemId, quantity });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message || "Jumlah tidak valid." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("cart_items")
    .update({ quantity: parsed.data.quantity })
    .eq("id", parsed.data.cartItemId)
    .eq("user_id", user.id);

  if (error) {
    return { status: "error", message: "Jumlah item gagal diperbarui." };
  }

  revalidatePath("/", "layout");
  revalidatePath("/keranjang");
  revalidatePath("/checkout");
  return { status: "success", message: "Jumlah item diperbarui." };
}

export async function removeCartItemAction(cartItemId: string): Promise<CartActionResult> {
  const { user } = await requireUser("/keranjang");
  const supabase = await createClient();
  const { error } = await supabase
    .from("cart_items")
    .delete()
    .eq("id", cartItemId)
    .eq("user_id", user.id);

  if (error) {
    return { status: "error", message: "Item gagal dihapus dari keranjang." };
  }

  revalidatePath("/", "layout");
  revalidatePath("/keranjang");
  revalidatePath("/checkout");
  return { status: "success", message: "Item dihapus dari keranjang." };
}

export async function createCartOrderAction(
  _prev: CartCheckoutState,
  formData: FormData
): Promise<CartCheckoutState> {
  const { user } = await requireUser("/checkout");
  const cart = await getUserCart(user.id);

  if (cart.migrationRequired) {
    return {
      status: "error",
      message: "Jalankan migrasi supabase/migrations/0004_cart_rental_terms.sql di Supabase terlebih dahulu.",
    };
  }

  if (cart.items.length === 0) {
    return {
      status: "error",
      message: "Keranjang Anda masih kosong. Tambahkan produk terlebih dahulu.",
    };
  }

  const rawSelected = String(formData.get("selectedItemIds") || "").trim();
  const requestedIds = rawSelected
    ? rawSelected
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    : null;
  const selectedItems = filterSelectedCartItems(cart.items, requestedIds);

  if (selectedItems.length === 0) {
    return {
      status: "error",
      message: "Pilih minimal satu produk di keranjang untuk di-checkout.",
    };
  }

  const summary = summarizeCart(selectedItems);

  const parsed = cartCheckoutSchema.safeParse({
    hasSeserahan: summary.hasSeserahan,
    hasDigital: summary.hasDigital,
    customerName: formData.get("customerName"),
    customerPhone: formData.get("customerPhone"),
    eventDate: formData.get("eventDate") || formData.get("akadDate") || "",
    rentalStartDate: formData.get("rentalStartDate") || "",
    returnDate: formData.get("returnDate") || "",
    shippingAddress: formData.get("shippingAddress") || "",
    customerNote: formData.get("customerNote") || "",
    colorPreference: formData.get("colorPreference") || "",
    groomName: formData.get("groomName") || "",
    groomParents: formData.get("groomParents") || "",
    groomInstagram: formData.get("groomInstagram") || "",
    brideName: formData.get("brideName") || "",
    brideParents: formData.get("brideParents") || "",
    brideInstagram: formData.get("brideInstagram") || "",
    akadDate: formData.get("akadDate") || "",
    akadTime: formData.get("akadTime") || "",
    resepsiDate: formData.get("resepsiDate") || "",
    resepsiTime: formData.get("resepsiTime") || "",
    akadAddress: formData.get("akadAddress") || "",
    akadMapsUrl: formData.get("akadMapsUrl") || "",
    resepsiAddress: formData.get("resepsiAddress") || "",
    resepsiMapsUrl: formData.get("resepsiMapsUrl") || "",
    loveStory: formData.get("loveStory") || "",
    giftBankName: formData.get("giftBankName") || "",
    giftInfo: formData.get("giftInfo") || "",
    agreeTerms: formData.get("agreeTerms"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      status: "error",
      message: "Periksa kembali data pesanan yang ditandai.",
      fieldErrors,
    };
  }

  const customDetails: Record<string, string> = {};
  if (summary.hasDigital) {
    customDetails.mempelai_pria = parsed.data.groomName;
    customDetails.orang_tua_pria = parsed.data.groomParents;
    if (parsed.data.groomInstagram) customDetails.instagram_pria = parsed.data.groomInstagram;
    customDetails.mempelai_wanita = parsed.data.brideName;
    customDetails.orang_tua_wanita = parsed.data.brideParents;
    if (parsed.data.brideInstagram) customDetails.instagram_wanita = parsed.data.brideInstagram;
    customDetails.tanggal_akad = parsed.data.akadDate;
    customDetails.jam_akad = parsed.data.akadTime;
    customDetails.tanggal_resepsi = parsed.data.resepsiDate;
    customDetails.jam_resepsi = parsed.data.resepsiTime;
    customDetails.alamat_akad = parsed.data.akadAddress;
    customDetails.google_maps_akad =
      normalizeInvitationLiveUrl(parsed.data.akadMapsUrl) ?? parsed.data.akadMapsUrl;
    customDetails.alamat_resepsi = parsed.data.resepsiAddress;
    customDetails.google_maps_resepsi =
      normalizeInvitationLiveUrl(parsed.data.resepsiMapsUrl) ?? parsed.data.resepsiMapsUrl;
    if (parsed.data.loveStory) customDetails.cerita_pembuka = parsed.data.loveStory;
    if (parsed.data.giftBankName) customDetails.bank_amplop_digital = parsed.data.giftBankName;
    if (parsed.data.giftInfo) customDetails.amplop_digital = parsed.data.giftInfo;
    customDetails.total_undangan_digital = `${summary.digitalUnits} unit`;
  }
  if (summary.hasSeserahan) {
    if (parsed.data.colorPreference) customDetails.preferensi_warna = parsed.data.colorPreference;
    customDetails.total_set_sewa = `${summary.seserahanUnits} set`;
  }

  const inactiveItem = selectedItems.find(
    (item) => !item.product.is_active || (item.variant && !item.variant.is_active)
  );
  if (inactiveItem) {
    return {
      status: "error",
      message:
        "Salah satu produk di keranjang sedang tidak aktif. Hapus produk tersebut lalu coba lagi.",
    };
  }

  let orderNumber: string | null = null;

  if (selectedItems.length === cart.items.length) {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("create_cart_order_atomic", {
      p_customer_name: parsed.data.customerName,
      p_customer_phone: parsed.data.customerPhone,
      p_event_date: parsed.data.akadDate || parsed.data.eventDate || null,
      p_rental_start_date: parsed.data.rentalStartDate || null,
      p_return_date: parsed.data.returnDate || null,
      p_shipping_address: parsed.data.shippingAddress || null,
      p_customer_note: parsed.data.customerNote || null,
      p_custom_details: customDetails,
    });

    if (!error && data && Array.isArray(data) && data[0]?.order_number) {
      orderNumber = String(data[0].order_number);
    } else if (
      error?.message?.includes("gen_random_bytes") &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      console.warn(
        "create_cart_order_atomic hit gen_random_bytes error; falling back to server-side insert for user",
        user.id
      );
    } else {
      console.error("create_cart_order_atomic failed for user", user.id, error?.message);
      return {
        status: "error",
        message:
          "Pesanan belum dapat dibuat. Pastikan produk di keranjang masih aktif dan coba lagi.",
      };
    }
  }

  if (!orderNumber) {
    // Fallback for RPC gen_random_bytes issue and partial checkout (keeps unchecked items in cart).
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return {
        status: "error",
        message: "Checkout sebagian membutuhkan SUPABASE_SERVICE_ROLE_KEY di .env.local.",
      };
    }

    const admin = createAdminClient();
    const dateTag = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
    })
      .format(new Date())
      .replace(/-/g, "");
    orderNumber = `WA-${dateTag}-${randomBytes(3).toString("hex").toUpperCase()}`;

    const { data: orderRow, error: ordErr } = await admin
      .from("orders")
      .insert({
        order_number: orderNumber,
        user_id: user.id,
        customer_name: parsed.data.customerName,
        customer_email: user.email || "",
        customer_phone: parsed.data.customerPhone,
        event_date: parsed.data.akadDate || parsed.data.eventDate || null,
        rental_start_date: summary.hasSeserahan ? parsed.data.rentalStartDate || null : null,
        return_date: summary.hasSeserahan ? parsed.data.returnDate || null : null,
        return_status: summary.hasSeserahan ? "scheduled" : "not_applicable",
        damage_fee: 0,
        shipping_address: parsed.data.shippingAddress || null,
        customer_note: parsed.data.customerNote || null,
        subtotal: summary.subtotal,
        total: summary.subtotal,
        order_status: "pending_payment",
      })
      .select("id")
      .single();

    if (ordErr || !orderRow) {
      console.error("partial checkout order insert failed", user.id, ordErr?.message);
      return {
        status: "error",
        message: "Pesanan belum dapat dibuat. Silakan coba kembali.",
      };
    }

    const orderItemsPayload = selectedItems.map((item) => {
      const unitPrice = item.variant
        ? Number(item.variant.price)
        : Number(item.product.base_price);
      return {
        order_id: orderRow.id,
        product_id: item.product.id,
        variant_id: item.variant?.id ?? null,
        product_name_snapshot: item.product.name,
        variant_name_snapshot: item.variant?.name || "Paket Standar",
        product_type_snapshot: item.product.product_type,
        terms_snapshot:
          item.product.terms_conditions?.trim() ||
          (item.product.product_type === "undangan_digital"
            ? DEFAULT_DIGITAL_TERMS
            : DEFAULT_RENTAL_TERMS),
        unit_price: unitPrice,
        quantity: item.quantity,
        line_total: unitPrice * item.quantity,
        custom_details: customDetails,
      };
    });

    const { error: itemsErr } = await admin.from("order_items").insert(orderItemsPayload);
    if (itemsErr) {
      await admin.from("orders").delete().eq("id", orderRow.id);
      return {
        status: "error",
        message: "Item pesanan gagal disimpan. Silakan coba kembali.",
      };
    }

    const { error: payErr } = await admin.from("payments").insert({
      order_id: orderRow.id,
      method: "qris_demo",
      amount: summary.subtotal,
      payment_status: "unpaid",
      is_demo: true,
    });
    if (payErr) {
      await admin.from("order_items").delete().eq("order_id", orderRow.id);
      await admin.from("orders").delete().eq("id", orderRow.id);
      return {
        status: "error",
        message: "Data pembayaran gagal dibuat. Silakan coba kembali.",
      };
    }

    const { error: deleteCartErr } = await admin
      .from("cart_items")
      .delete()
      .eq("user_id", user.id)
      .in(
        "id",
        selectedItems.map((i) => i.id)
      );
    if (deleteCartErr) {
      console.warn("failed to clear checked-out cart items", user.id, deleteCartErr.message);
    }
  }

  revalidatePath("/", "layout");
  revalidatePath("/keranjang");
  revalidatePath("/checkout");
  revalidatePath("/akun/pesanan");
  revalidatePath("/admin");
  revalidatePath("/admin/pesanan");
  revalidatePath("/admin/pembayaran");
  redirect(`/pembayaran/${encodeURIComponent(orderNumber)}`);
}
