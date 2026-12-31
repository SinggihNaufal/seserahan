import type {
  CartItemWithProduct,
  OrderItem,
  OrderStatus,
  PaymentStatus,
  ProductType,
  ReturnStatus,
} from "@/types/database";

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number | string): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) return "Rp0";
  return rupiahFormatter.format(numeric);
}

export function formatDateId(value: string | null | undefined, withTime = false): string {
  if (!value) return "Belum ditentukan";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return "Tanggal tidak valid";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(withTime && !dateOnly ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export function calculateLineTotal(unitPrice: number, quantity: number): number {
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    throw new Error("Harga satuan tidak valid.");
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    throw new Error("Jumlah harus bilangan bulat antara 1 sampai 50.");
  }
  return Math.round(unitPrice * quantity);
}

export const DEFAULT_RENTAL_TERMS = [
  "Khusus sewa (bukan beli putus).",
  "Masa sewa standar 3 hari (pengambilan H-1, pengembalian sesuai tanggal yang disepakati).",
  "Denda kerusakan ringan/sedang box atau properti Rp50.000 per unit.",
  "Biaya keterlambatan pengembalian Rp25.000 per hari per set.",
  "Barang hilang atau pecah total dikenakan penggantian sesuai harga unit.",
].join("\n");

export const DEFAULT_DIGITAL_TERMS = [
  "Masa aktif hosting website undangan digital maksimal 1 tahun sejak tanggal publikasi atau acara.",
  "Revisi data teks mengikuti kuota paket yang dipilih.",
  "Materi foto, jadwal, dan data acara disediakan oleh pemesan.",
  "Pesanan dicatat sebagai layanan pembuatan undangan (tidak otomatis mempublikasikan subdomain).",
].join("\n");

export function getProductTerms(productType: ProductType, customTerms?: string | null): string[] {
  const source =
    customTerms && customTerms.trim().length > 0
      ? customTerms
      : productType === "seserahan"
        ? DEFAULT_RENTAL_TERMS
        : DEFAULT_DIGITAL_TERMS;
  return source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export interface CartSummary {
  lineCount: number;
  totalUnits: number;
  seserahanUnits: number;
  digitalUnits: number;
  subtotal: number;
  hasSeserahan: boolean;
  hasDigital: boolean;
}

export function summarizeCart(
  items: Pick<CartItemWithProduct, "quantity" | "product" | "variant">[]
): CartSummary {
  let totalUnits = 0;
  let seserahanUnits = 0;
  let digitalUnits = 0;
  let subtotal = 0;

  for (const item of items) {
    const unitPrice = item.variant ? Number(item.variant.price) : Number(item.product.base_price);
    const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
    totalUnits += qty;
    subtotal += unitPrice * qty;
    if (item.product.product_type === "seserahan") {
      seserahanUnits += qty;
    } else {
      digitalUnits += qty;
    }
  }

  return {
    lineCount: items.length,
    totalUnits,
    seserahanUnits,
    digitalUnits,
    subtotal: Math.round(subtotal),
    hasSeserahan: seserahanUnits > 0,
    hasDigital: digitalUnits > 0,
  };
}

export function filterSelectedCartItems<T extends { id: string }>(
  items: T[],
  selectedIds: string[] | null | undefined
): T[] {
  if (selectedIds == null) return items;
  const allow = new Set(selectedIds.map((id) => id.trim()).filter(Boolean));
  return items.filter((item) => allow.has(item.id));
}

export function validateRentalDates(startDate: string, returnDate: string): string | null {
  if (!returnDate) return "Tanggal pengembalian wajib diisi untuk sewa seserahan.";
  const ret = new Date(`${returnDate}T00:00:00`);
  if (Number.isNaN(ret.getTime())) return "Tanggal pengembalian tidak valid.";
  if (startDate) {
    const start = new Date(`${startDate}T00:00:00`);
    if (Number.isNaN(start.getTime())) return "Tanggal mulai sewa tidak valid.";
    if (ret < start) return "Tanggal pengembalian tidak boleh sebelum tanggal mulai sewa.";
  }
  return null;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Menunggu Pembayaran",
  payment_submitted: "Bukti Dikirim",
  confirmed: "Dikonfirmasi",
  in_progress: "Sedang Diproses",
  ready: "Siap Dikirim",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const RETURN_STATUS_LABELS: Record<ReturnStatus, string> = {
  not_applicable: "Tidak Perlu Kembali",
  scheduled: "Dijadwalkan",
  rented: "Sedang Disewa",
  returned: "Sudah Dikembalikan",
  late: "Terlambat",
  damaged: "Ada Kerusakan",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Belum Dibayar",
  paid_demo: "Lunas",
  submitted_for_review: "Menunggu Verifikasi",
  paid_manual: "Lunas (Manual)",
  failed: "Gagal",
  expired: "Kedaluwarsa",
  refunded: "Dikembalikan",
};

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_payment: ["payment_submitted", "confirmed", "cancelled"],
  payment_submitted: ["confirmed", "pending_payment", "cancelled"],
  confirmed: ["in_progress", "cancelled"],
  in_progress: ["ready", "cancelled"],
  ready: ["completed"],
  completed: [],
  cancelled: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return false;
  return ORDER_TRANSITIONS[from].includes(to);
}

// Intentionally non-EMVCo payload so real banking apps cannot process it as a live transfer.
export function buildDemoQrisPayload(orderNumber: string, amount: number): string {
  const safeOrder = orderNumber.replace(/[^A-Z0-9-]/gi, "");
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  return `DEMO-QRIS-SIMULATION-ONLY|ORDER:${safeOrder}|AMOUNT:${safeAmount}|NON_PAYABLE`;
}

export function getInvitationPreviewHref(product: {
  slug: string;
  product_type: ProductType;
  preview_url?: string | null;
}): { href: string; isExternal: boolean } | null {
  if (product.product_type !== "undangan_digital") return null;
  const raw = (product.preview_url ?? "").trim();
  if (/^https?:\/\//i.test(raw)) {
    return { href: raw, isExternal: true };
  }
  if (raw.startsWith("/")) {
    return { href: raw, isExternal: false };
  }
  return { href: `/undangan/${product.slug}`, isExternal: false };
}

export const MAX_PRODUCT_IMAGES = 7;

export function normalizeProductImages(
  urls: string[],
  max = MAX_PRODUCT_IMAGES
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of urls) {
    const clean = String(raw || "").trim();
    if (!clean) continue;
    if (!clean.startsWith("/") && !/^https?:\/\//i.test(clean)) continue;
    if (seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

export interface OrderInvitationDetails {
  groomName: string;
  groomParents: string;
  brideName: string;
  brideParents: string;
  akadDate: string;
  akadTime: string;
  resepsiDate: string;
  resepsiTime: string;
  eventAddress: string;
  mapsUrl: string;
  loveStory: string;
  giftInfo: string;
  hasAny: boolean;
}

export interface OrderDetailSummary {
  totalUnits: number;
  hasSeserahan: boolean;
  hasDigital: boolean;
  invitation: OrderInvitationDetails;
  rentalPreference: string;
  extraDetails: { label: string; value: string; isUrl: boolean }[];
  uniqueTerms: { type: ProductType; label: string; text: string }[];
}

const KNOWN_INVITATION_KEYS = new Set([
  "mempelai_pria",
  "orang_tua_pria",
  "mempelai_wanita",
  "orang_tua_wanita",
  "tanggal_akad",
  "jam_akad",
  "tanggal_resepsi",
  "jam_resepsi",
  "alamat_acara",
  "google_maps",
  "cerita_pembuka",
  "amplop_digital",
]);

const SKIPPED_DETAIL_KEYS = new Set([
  "preferensi_warna",
  "total_undangan_digital",
  "total_set_sewa",
]);

export function extractOrderDetailSummary(
  items: Pick<
    OrderItem,
    "quantity" | "product_type_snapshot" | "terms_snapshot" | "custom_details"
  >[]
): OrderDetailSummary {
  let totalUnits = 0;
  let hasSeserahan = false;
  let hasDigital = false;

  const merged: Record<string, string> = {};
  const termsByType = new Map<ProductType, string>();

  for (const item of items) {
    totalUnits += Math.max(0, Number(item.quantity || 0));
    const type: ProductType =
      item.product_type_snapshot === "undangan_digital" ? "undangan_digital" : "seserahan";
    if (type === "undangan_digital") hasDigital = true;
    else hasSeserahan = true;

    const terms = (item.terms_snapshot ?? "").trim();
    if (terms && !termsByType.has(type)) {
      termsByType.set(type, terms);
    }

    for (const [k, raw] of Object.entries(item.custom_details ?? {})) {
      if (raw === null || raw === undefined) continue;
      const val = String(raw).trim();
      if (!val || merged[k]) continue;
      merged[k] = val;
    }
  }

  const invitation: OrderInvitationDetails = {
    groomName: merged.mempelai_pria ?? "",
    groomParents: merged.orang_tua_pria ?? "",
    brideName: merged.mempelai_wanita ?? "",
    brideParents: merged.orang_tua_wanita ?? "",
    akadDate: merged.tanggal_akad ?? "",
    akadTime: merged.jam_akad ?? "",
    resepsiDate: merged.tanggal_resepsi ?? "",
    resepsiTime: merged.jam_resepsi ?? "",
    eventAddress: merged.alamat_acara ?? "",
    mapsUrl: merged.google_maps ?? "",
    loveStory: merged.cerita_pembuka ?? "",
    giftInfo: merged.amplop_digital ?? "",
    hasAny: false,
  };
  invitation.hasAny = Boolean(
    invitation.groomName ||
      invitation.groomParents ||
      invitation.brideName ||
      invitation.brideParents ||
      invitation.akadDate ||
      invitation.akadTime ||
      invitation.resepsiDate ||
      invitation.resepsiTime ||
      invitation.eventAddress ||
      invitation.mapsUrl ||
      invitation.loveStory ||
      invitation.giftInfo
  );

  const extraDetails: { label: string; value: string; isUrl: boolean }[] = [];
  for (const [key, value] of Object.entries(merged)) {
    if (KNOWN_INVITATION_KEYS.has(key) || SKIPPED_DETAIL_KEYS.has(key)) continue;
    extraDetails.push({
      label: key.replace(/_/g, " "),
      value,
      isUrl: /^https?:\/\//i.test(value),
    });
  }

  const uniqueTerms: { type: ProductType; label: string; text: string }[] = [];
  for (const [type, text] of termsByType.entries()) {
    uniqueTerms.push({
      type,
      label:
        type === "undangan_digital"
          ? "Ketentuan Undangan Digital"
          : "Ketentuan Sewa Seserahan",
      text,
    });
  }

  return {
    totalUnits,
    hasSeserahan,
    hasDigital,
    invitation,
    rentalPreference: merged.preferensi_warna ?? "",
    extraDetails,
    uniqueTerms,
  };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
