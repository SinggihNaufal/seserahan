"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { checkoutSchema } from "@/lib/validators/schemas";

export interface CheckoutActionState {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function createOrderAction(
  _prev: CheckoutActionState,
  formData: FormData
): Promise<CheckoutActionState> {
  const slug = String(formData.get("productSlug") || "");
  const { user } = await requireUser(`/checkout/${slug}`);

  const parsed = checkoutSchema.safeParse({
    productId: formData.get("productId"),
    productSlug: slug,
    productType: formData.get("productType"),
    variantId: formData.get("variantId") || "",
    quantity: formData.get("quantity") || "1",
    customerName: formData.get("customerName"),
    customerPhone: formData.get("customerPhone"),
    eventDate: formData.get("eventDate") || "",
    shippingAddress: formData.get("shippingAddress") || "",
    customerNote: formData.get("customerNote") || "",
    coupleNames: formData.get("coupleNames") || "",
    eventLocation: formData.get("eventLocation") || "",
    colorPreference: formData.get("colorPreference") || "",
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      status: "error",
      message: "Mohon lengkapi data pesanan yang masih kurang.",
      fieldErrors,
    };
  }

  const customDetails: Record<string, string> =
    parsed.data.productType === "undangan_digital"
      ? {
          nama_pasangan: parsed.data.coupleNames,
          lokasi_acara: parsed.data.eventLocation,
        }
      : {
          preferensi_warna: parsed.data.colorPreference,
        };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_order_atomic", {
    p_product_id: parsed.data.productId,
    p_variant_id: parsed.data.variantId || null,
    p_quantity: parsed.data.productType === "undangan_digital" ? 1 : parsed.data.quantity,
    p_customer_name: parsed.data.customerName,
    p_customer_phone: parsed.data.customerPhone,
    p_event_date: parsed.data.eventDate || null,
    p_shipping_address: parsed.data.shippingAddress || null,
    p_customer_note: parsed.data.customerNote || null,
    p_custom_details: customDetails,
  });

  if (error || !data || !Array.isArray(data) || !data[0]?.order_number) {
    console.error("create_order_atomic failed for user", user.id, error?.message);
    return {
      status: "error",
      message:
        "Pesanan belum dapat dibuat. Pastikan produk masih tersedia dan coba kembali.",
    };
  }

  const orderNumber = String(data[0].order_number);
  redirect(`/pembayaran/${encodeURIComponent(orderNumber)}`);
}
