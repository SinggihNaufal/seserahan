import { z } from "zod";
import { validateRentalDates } from "../domain/orders.ts";

const phoneRegex = /^[0-9+\-\s()]{9,20}$/;

export const loginSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter."),
  next: z.string().optional(),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(100),
    email: z.string().trim().email("Masukkan alamat email yang valid."),
    phone: z
      .string()
      .trim()
      .refine((v) => v === "" || phoneRegex.test(v), "Nomor WhatsApp belum sesuai format.")
      .optional()
      .default(""),
    password: z.string().min(8, "Kata sandi minimal 8 karakter.").max(128),
    confirmPassword: z.string(),
    agreePolicy: z.literal("on", {
      errorMap: () => ({ message: "Setujui kebijakan pemesanan untuk melanjutkan." }),
    }),
    next: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi kata sandi tidak sama.",
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Kata sandi baru minimal 8 karakter.").max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi kata sandi tidak sama.",
  });

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(100),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || phoneRegex.test(v), "Nomor WhatsApp belum sesuai format."),
});

export const cartAddSchema = z.object({
  productId: z.string().uuid("Produk tidak valid."),
  variantId: z.string().uuid().optional().or(z.literal("")),
  quantity: z.coerce.number().int().min(1, "Jumlah minimal 1.").max(50, "Jumlah maksimal 50."),
});

export const cartUpdateQtySchema = z.object({
  cartItemId: z.string().uuid("Item keranjang tidak valid."),
  quantity: z.coerce.number().int().min(1, "Jumlah minimal 1.").max(50, "Jumlah maksimal 50."),
});

export const cartCheckoutSchema = z
  .object({
    hasSeserahan: z.boolean(),
    hasDigital: z.boolean(),
    customerName: z.string().trim().min(2, "Nama pembeli wajib diisi.").max(120),
    customerPhone: z
      .string()
      .trim()
      .regex(phoneRegex, "Masukkan nomor WhatsApp aktif yang valid."),
    eventDate: z.string().trim().optional().default(""),
    rentalStartDate: z.string().trim().optional().default(""),
    returnDate: z.string().trim().optional().default(""),
    shippingAddress: z.string().trim().max(500).optional().default(""),
    customerNote: z.string().trim().max(1000).optional().default(""),
    colorPreference: z.string().trim().max(160).optional().default(""),
    groomName: z.string().trim().max(140).optional().default(""),
    groomParents: z.string().trim().max(200).optional().default(""),
    brideName: z.string().trim().max(140).optional().default(""),
    brideParents: z.string().trim().max(200).optional().default(""),
    akadDate: z.string().trim().optional().default(""),
    akadTime: z.string().trim().max(60).optional().default(""),
    resepsiDate: z.string().trim().optional().default(""),
    resepsiTime: z.string().trim().max(60).optional().default(""),
    eventAddress: z.string().trim().max(500).optional().default(""),
    mapsUrl: z.string().trim().max(600).optional().default(""),
    loveStory: z.string().trim().max(1000).optional().default(""),
    giftInfo: z.string().trim().max(400).optional().default(""),
    agreeTerms: z.literal("on", {
      errorMap: () => ({
        message: "Anda wajib menyetujui ketentuan sewa / layanan sebelum membuat pesanan.",
      }),
    }),
  })
  .superRefine((data, ctx) => {
    if (data.hasSeserahan) {
      const dateError = validateRentalDates(data.rentalStartDate, data.returnDate);
      if (dateError) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["returnDate"],
          message: dateError,
        });
      }
      if (!data.shippingAddress) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["shippingAddress"],
          message: "Alamat pengantaran atau rencana pengambilan wajib diisi untuk hias dan sewa seserahan.",
        });
      }
    }
    if (data.hasDigital) {
      if (!data.groomName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["groomName"],
          message: "Nama lengkap mempelai pria wajib diisi.",
        });
      }
      if (!data.brideName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["brideName"],
          message: "Nama lengkap mempelai wanita wajib diisi.",
        });
      }
      if (!data.akadDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["akadDate"],
          message: "Tanggal akad / pernikahan wajib diisi.",
        });
      }
      if (!data.eventAddress) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["eventAddress"],
          message: "Alamat lengkap lokasi acara wajib diisi.",
        });
      }
      if (!data.mapsUrl || !/^https?:\/\//i.test(data.mapsUrl)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["mapsUrl"],
          message: "Masukkan tautan Google Maps yang valid (diawali https://).",
        });
      }
    }
  });

export const checkoutSchema = z
  .object({
    productId: z.string().uuid("Produk tidak valid."),
    productSlug: z.string().trim().min(1),
    productType: z.enum(["seserahan", "undangan_digital"]),
    variantId: z.string().uuid().optional().or(z.literal("")),
    quantity: z.coerce.number().int().min(1, "Jumlah minimal 1.").max(50, "Jumlah maksimal 50."),
    customerName: z.string().trim().min(2, "Nama pemesan wajib diisi.").max(120),
    customerPhone: z
      .string()
      .trim()
      .regex(phoneRegex, "Masukkan nomor WhatsApp aktif yang valid."),
    eventDate: z.string().trim().optional().default(""),
    shippingAddress: z.string().trim().max(500).optional().default(""),
    customerNote: z.string().trim().max(1000).optional().default(""),
    coupleNames: z.string().trim().max(160).optional().default(""),
    eventLocation: z.string().trim().max(300).optional().default(""),
    colorPreference: z.string().trim().max(160).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (data.productType === "undangan_digital") {
      if (!data.coupleNames) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["coupleNames"],
          message: "Nama pasangan wajib diisi untuk pesanan undangan digital.",
        });
      }
      if (!data.eventDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["eventDate"],
          message: "Tanggal acara wajib diisi untuk pesanan undangan digital.",
        });
      }
    } else if (data.productType === "seserahan" && !data.shippingAddress) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["shippingAddress"],
        message: "Alamat pengantaran atau pengambilan wajib diisi untuk seserahan.",
      });
    }
  });

export const categorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter.").max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung."),
  description: z.string().trim().max(400).optional().default(""),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const productVariantInputSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Nama paket wajib diisi.").max(100),
  description: z.string().trim().max(300).optional().default(""),
  price: z.coerce.number().min(0, "Harga tidak boleh negatif.").max(999999999),
  isActive: z.boolean().default(true),
});

export const productSchema = z.object({
  id: z.string().uuid().optional(),
  categoryId: z.string().uuid("Pilih kategori produk."),
  name: z.string().trim().min(3, "Nama produk minimal 3 karakter.").max(140),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(140)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung."),
  shortDescription: z.string().trim().min(5, "Ringkasan produk minimal 5 karakter.").max(260),
  description: z.string().trim().min(10, "Deskripsi lengkap minimal 10 karakter.").max(4000),
  termsConditions: z.string().trim().max(3000).optional().default(""),
  previewUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => v === "" || v.startsWith("/") || /^https?:\/\//i.test(v),
      "Tautan pratinjau harus diawali / atau https://."
    )
    .optional()
    .default(""),
  basePrice: z.coerce.number().min(0, "Harga dasar tidak boleh negatif.").max(999999999),
  coverImage: z.string().trim().max(500).optional().default(""),
  productType: z.enum(["seserahan", "undangan_digital"]),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  variants: z.array(productVariantInputSchema).optional().default([]),
});

export const orderStatusUpdateSchema = z.object({
  orderId: z.string().uuid("ID pesanan tidak valid."),
  nextStatus: z.enum([
    "pending_payment",
    "payment_submitted",
    "confirmed",
    "in_progress",
    "ready",
    "completed",
    "cancelled",
  ]),
  serviceType: z.enum(["seserahan", "undangan_digital"]).optional(),
});

export const adminReturnUpdateSchema = z.object({
  orderId: z.string().uuid("ID pesanan tidak valid."),
  rentalStartDate: z.string().trim().optional().default(""),
  returnDate: z.string().trim().optional().default(""),
  returnStatus: z.enum([
    "not_applicable",
    "scheduled",
    "rented",
    "returned",
    "late",
    "damaged",
  ]),
  damageFee: z.coerce.number().min(0, "Denda tidak boleh negatif.").max(999999999).default(0),
  returnNotes: z.string().trim().max(1000).optional().default(""),
});

export const ALLOWED_IMAGE_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
