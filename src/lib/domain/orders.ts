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
  "Khusus hias di tempat dan sewa properti (bukan beli putus).",
  "Tim studio datang langsung ke lokasi pemesan sesuai jadwal untuk merangkai dan menghias seserahan.",
  "Masa sewa standar 3 hari; box dan properti dikembalikan sesuai tanggal yang disepakati.",
  "Denda kerusakan ringan/sedang box atau properti Rp50.000 per unit.",
  "Biaya keterlambatan pengembalian Rp25.000 per hari per set.",
  "Barang hilang atau pecah total dikenakan penggantian sesuai harga unit.",
  "Setelah layanan dan pengembalian selesai ditandai admin, pesanan otomatis selesai dalam 3 hari jika pembeli belum mengonfirmasi.",
].join("\n");

export const DEFAULT_DIGITAL_TERMS = [
  "Pemesan mengisi data mempelai, jadwal acara, dan lokasi Google Maps saat checkout.",
  "Setelah selesai dikerjakan, admin mengirimkan link website undangan jadi melalui Detail Pesanan.",
  "Revisi data dan teks dilayani sesuai kuota paket yang dipilih.",
  "Masa aktif hosting website undangan digital maksimal 1 tahun sejak tanggal publikasi atau acara.",
  "Setelah link website jadi dikirim admin tanpa revisi tertunda, pesanan otomatis selesai dalam 3 hari jika pembeli belum mengonfirmasi atau mengajukan revisi.",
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
  if (!returnDate) return "Tanggal pengembalian wajib diisi untuk hias dan sewa seserahan.";
  const ret = new Date(`${returnDate}T00:00:00`);
  if (Number.isNaN(ret.getTime())) return "Tanggal pengembalian tidak valid.";
  if (startDate) {
    const start = new Date(`${startDate}T00:00:00`);
    if (Number.isNaN(start.getTime())) return "Tanggal mulai sewa tidak valid.";
    if (ret < start) return "Tanggal pengembalian tidak boleh sebelum tanggal mulai sewa.";
  }
  return null;
}

export const AUTO_COMPLETE_DAYS = 3;
export const AUTO_COMPLETE_MS = AUTO_COMPLETE_DAYS * 24 * 60 * 60 * 1000;

export type OrderServiceScope = "seserahan" | "undangan_digital" | "mixed";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Menunggu Pembayaran",
  payment_submitted: "Bukti Dikirim",
  confirmed: "Dikonfirmasi",
  in_progress: "Sedang Diproses",
  ready: "Menunggu Konfirmasi Pembeli",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

const ORDER_PROGRESS_STEPS: Record<OrderServiceScope, readonly string[]> = {
  seserahan: [
    "Bayar",
    "Jadwal Dikonfirmasi",
    "Hias di Lokasi",
    "Konfirmasi Pembeli",
    "Selesai",
  ],
  undangan_digital: [
    "Bayar",
    "Data Diterima",
    "Pembuatan & Revisi",
    "Link Jadi & Konfirmasi",
    "Selesai",
  ],
  mixed: [
    "Bayar",
    "Dikonfirmasi",
    "Hias & Pembuatan",
    "Konfirmasi Pembeli",
    "Selesai",
  ],
};

export function getOrderServiceScope(
  hasSeserahan: boolean,
  hasDigital: boolean
): OrderServiceScope {
  if (hasSeserahan && hasDigital) return "mixed";
  if (hasDigital) return "undangan_digital";
  return "seserahan";
}

export function getOrderServiceScopeFromItems(
  items: { product_type_snapshot?: string | null }[] | null | undefined
): OrderServiceScope | undefined {
  if (!Array.isArray(items) || items.length === 0) return undefined;
  let hasSeserahan = false;
  let hasDigital = false;
  for (const item of items) {
    if (item.product_type_snapshot === "undangan_digital") {
      hasDigital = true;
    } else if (item.product_type_snapshot === "seserahan") {
      hasSeserahan = true;
    }
  }
  if (!hasSeserahan && !hasDigital) return undefined;
  return getOrderServiceScope(hasSeserahan, hasDigital);
}

export function getOrderProgressSteps(scope: OrderServiceScope): readonly string[] {
  return ORDER_PROGRESS_STEPS[scope];
}

export function getOrderProgressIndex(status: OrderStatus): number {
  switch (status) {
    case "pending_payment":
    case "payment_submitted":
      return 0;
    case "confirmed":
      return 1;
    case "in_progress":
      return 2;
    case "ready":
      return 3;
    case "completed":
      return 4;
    case "cancelled":
    default:
      return -1;
  }
}

export function getOrderStatusLabel(
  status: OrderStatus,
  scope?: OrderServiceScope
): string {
  if (scope === "seserahan") {
    if (status === "confirmed") return "Jadwal Dikonfirmasi";
    if (status === "in_progress") return "Hias di Lokasi";
    if (status === "ready") return "Menunggu Konfirmasi Pembeli";
  }
  if (scope === "undangan_digital") {
    if (status === "confirmed") return "Data Diterima";
    if (status === "in_progress") return "Pembuatan & Revisi";
    if (status === "ready") return "Link Jadi · Konfirmasi Pembeli";
  }
  return ORDER_STATUS_LABELS[status];
}

export interface DigitalDeliveryStatus {
  label: string;
  tone: "success" | "warning";
}

export interface ServiceLifecycleState {
  status: OrderStatus;
  readyAt: string;
  completedBy: "customer" | "admin" | "auto_3_days" | "";
  completedAt: string;
}

export interface OrderServiceLifecycles {
  seserahan: ServiceLifecycleState | null;
  undangan_digital: ServiceLifecycleState | null;
}

const VALID_ORDER_STATUS_SET = new Set<OrderStatus>([
  "pending_payment",
  "payment_submitted",
  "confirmed",
  "in_progress",
  "ready",
  "completed",
  "cancelled",
]);

export function parseOrderStatus(raw: unknown): OrderStatus | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim() as OrderStatus;
  return VALID_ORDER_STATUS_SET.has(trimmed) ? trimmed : null;
}

export function extractOrderServiceLifecycles(
  orderStatus: OrderStatus,
  items:
    | {
        product_type_snapshot?: string | null;
        custom_details?: Record<string, string | number | boolean | null> | null;
      }[]
    | null
    | undefined,
  fallbackUpdatedAt?: string | null
): OrderServiceLifecycles {
  const result: OrderServiceLifecycles = {
    seserahan: null,
    undangan_digital: null,
  };

  if (!Array.isArray(items) || items.length === 0) return result;

  const grouped: Record<ProductType, Record<string, string | number | boolean | null>[]> = {
    seserahan: [],
    undangan_digital: [],
  };

  for (const item of items) {
    const type: ProductType =
      item.product_type_snapshot === "undangan_digital" ? "undangan_digital" : "seserahan";
    const details =
      item.custom_details && typeof item.custom_details === "object"
        ? item.custom_details
        : {};
    grouped[type].push(details);
  }

  for (const type of ["seserahan", "undangan_digital"] as const) {
    const group = grouped[type];
    if (group.length === 0) continue;

    let status: OrderStatus | null = null;
    let readyAt = "";
    let completedBy: "customer" | "admin" | "auto_3_days" | "" = "";
    let completedAt = "";

    for (const details of group) {
      if (!status) {
        status = parseOrderStatus(details.service_status);
      }
      if (!readyAt && typeof details.service_ready_at === "string" && details.service_ready_at.trim()) {
        readyAt = details.service_ready_at.trim();
      }
      if (!readyAt && typeof details.admin_ready_at === "string" && details.admin_ready_at.trim()) {
        readyAt = details.admin_ready_at.trim();
      }
      const rawBy = details.service_completed_by ?? details.completed_by;
      if (
        !completedBy &&
        (rawBy === "customer" || rawBy === "admin" || rawBy === "auto_3_days")
      ) {
        completedBy = rawBy;
      }
      const rawAt = details.service_completed_at ?? details.completed_at;
      if (!completedAt && typeof rawAt === "string" && rawAt.trim()) {
        completedAt = rawAt.trim();
      }
    }

    const resolvedStatus = status ?? orderStatus;
    if (!readyAt && resolvedStatus === "ready" && fallbackUpdatedAt) {
      readyAt = fallbackUpdatedAt;
    }

    result[type] = {
      status: resolvedStatus,
      readyAt,
      completedBy,
      completedAt,
    };
  }

  return result;
}

export function deriveOverallOrderStatus(statuses: OrderStatus[]): OrderStatus {
  if (statuses.length === 0) return "pending_payment";
  if (statuses.every((s) => s === "cancelled")) return "cancelled";

  const active = statuses.filter((s) => s !== "cancelled");
  if (active.every((s) => s === "completed")) return "completed";
  if (active.some((s) => s === "pending_payment")) return "pending_payment";
  if (active.some((s) => s === "payment_submitted")) return "payment_submitted";
  if (active.every((s) => s === "ready" || s === "completed") && active.some((s) => s === "ready")) {
    return "ready";
  }
  if (active.some((s) => s === "in_progress" || s === "ready" || s === "completed")) {
    return "in_progress";
  }
  return "confirmed";
}

export function getDigitalDeliveryStatus(
  delivery: Pick<OrderInvitationDelivery, "liveUrl" | "userRevisionRequest">
): DigitalDeliveryStatus {
  if (delivery.userRevisionRequest.trim()) {
    return { label: "Permintaan Revisi", tone: "warning" };
  }
  if (delivery.liveUrl.trim()) {
    return { label: "Link Website Siap", tone: "success" };
  }
  return { label: "Menunggu Link", tone: "warning" };
}

export function resolveActiveOrderScope(
  tabId: string,
  baseScope: OrderServiceScope
): OrderServiceScope {
  if (baseScope !== "mixed") return baseScope;
  if (tabId === "undangan" || tabId === "link-undangan") return "undangan_digital";
  if (tabId === "seserahan" || tabId === "sewa") return "seserahan";
  return "mixed";
}

export interface OrderAutoCompleteInfo {
  readyAtIso: string;
  deadlineIso: string;
  isExpired: boolean;
  remainingLabel: string;
}

export function getOrderAutoCompleteInfo(
  orderStatus: OrderStatus,
  readyAtIso: string | null | undefined,
  now = new Date()
): OrderAutoCompleteInfo | null {
  if (orderStatus !== "ready" || !readyAtIso) return null;
  const readyDate = new Date(readyAtIso);
  if (Number.isNaN(readyDate.getTime())) return null;

  const deadlineDate = new Date(readyDate.getTime() + AUTO_COMPLETE_MS);
  const diffMs = deadlineDate.getTime() - now.getTime();
  if (diffMs <= 0) {
    return {
      readyAtIso: readyDate.toISOString(),
      deadlineIso: deadlineDate.toISOString(),
      isExpired: true,
      remainingLabel: "Sudah jatuh tempo",
    };
  }

  const totalHours = Math.floor(diffMs / 3_600_000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  let remainingLabel: string;
  if (days > 0) {
    remainingLabel = hours > 0 ? `${days} hari ${hours} jam lagi` : `${days} hari lagi`;
  } else if (hours > 0) {
    remainingLabel = `${hours} jam lagi`;
  } else {
    remainingLabel = "Kurang dari 1 jam lagi";
  }

  return {
    readyAtIso: readyDate.toISOString(),
    deadlineIso: deadlineDate.toISOString(),
    isExpired: false,
    remainingLabel,
  };
}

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

export function isUnoptimizedImageUrl(url: string): boolean {
  const clean = String(url || "").trim();
  if (!clean) return false;
  if (clean.startsWith("/")) return false;
  if (!/^https?:\/\//i.test(clean)) return true;
  const rawBase = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!rawBase) return true;
  try {
    const supabaseHost = new URL(rawBase).hostname;
    const parsed = new URL(clean);
    return !(
      parsed.hostname === supabaseHost &&
      parsed.pathname.startsWith("/storage/v1/object/public/")
    );
  } catch {
    return true;
  }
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

export interface OrderInvitationDelivery {
  liveUrl: string;
  revisionQuota: number;
  revisionsUsed: number;
  adminNote: string;
  userRevisionRequest: string;
  userRevisionRequestedAt: string;
}

export interface OrderLifecycleMeta {
  adminReadyAt: string;
  completedBy: "customer" | "admin" | "auto_3_days" | "";
  completedAt: string;
}

export interface OrderDetailSummary {
  totalUnits: number;
  hasSeserahan: boolean;
  hasDigital: boolean;
  invitation: OrderInvitationDetails;
  invitationDelivery: OrderInvitationDelivery;
  lifecycle: OrderLifecycleMeta;
  rentalPreference: string;
  extraDetails: { label: string; value: string; isUrl: boolean }[];
  uniqueTerms: { type: ProductType; label: string; text: string }[];
}

export function getDefaultRevisionQuota(variantName: string | null | undefined): number {
  const lower = (variantName || "").toLowerCase();
  if (lower.includes("eksklusif") || lower.includes("vip") || lower.includes("unlimited")) {
    return 10;
  }
  if (lower.includes("lengkap") || lower.includes("premium") || lower.includes("gold")) {
    return 5;
  }
  return 2;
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
  "link_undangan_jadi",
  "kuota_revisi",
  "revisi_terpakai",
  "catatan_undangan_admin",
  "permintaan_revisi_user",
  "waktu_permintaan_revisi",
  "admin_ready_at",
  "completed_by",
  "completed_at",
  "service_status",
  "service_ready_at",
  "service_completed_by",
  "service_completed_at",
]);

export function extractOrderDetailSummary(
  items: (Pick<
    OrderItem,
    "quantity" | "product_type_snapshot" | "terms_snapshot" | "custom_details"
  > & { variant_name_snapshot?: string | null })[]
): OrderDetailSummary {
  let totalUnits = 0;
  let hasSeserahan = false;
  let hasDigital = false;
  let firstDigitalVariant = "";

  const merged: Record<string, string> = {};
  const termsByType = new Map<ProductType, string>();

  for (const item of items) {
    totalUnits += Math.max(0, Number(item.quantity || 0));
    const type: ProductType =
      item.product_type_snapshot === "undangan_digital" ? "undangan_digital" : "seserahan";
    if (type === "undangan_digital") {
      hasDigital = true;
      if (!firstDigitalVariant && item.variant_name_snapshot) {
        firstDigitalVariant = item.variant_name_snapshot;
      }
    } else {
      hasSeserahan = true;
    }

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

  const parsedQuota = Number(merged.kuota_revisi);
  const parsedUsed = Number(merged.revisi_terpakai);
  const defaultQuota = getDefaultRevisionQuota(firstDigitalVariant);
  const invitationDelivery: OrderInvitationDelivery = {
    liveUrl: merged.link_undangan_jadi ?? "",
    revisionQuota:
      Number.isFinite(parsedQuota) && merged.kuota_revisi !== undefined
        ? Math.max(0, Math.round(parsedQuota))
        : defaultQuota,
    revisionsUsed:
      Number.isFinite(parsedUsed) && merged.revisi_terpakai !== undefined
        ? Math.max(0, Math.round(parsedUsed))
        : 0,
    adminNote: merged.catatan_undangan_admin ?? "",
    userRevisionRequest: merged.permintaan_revisi_user ?? "",
    userRevisionRequestedAt: merged.waktu_permintaan_revisi ?? "",
  };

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
          : "Ketentuan Hias dan Sewa Seserahan",
      text,
    });
  }

  const rawCompletedBy = merged.completed_by ?? "";
  const lifecycle: OrderLifecycleMeta = {
    adminReadyAt: merged.admin_ready_at ?? "",
    completedBy:
      rawCompletedBy === "customer" ||
      rawCompletedBy === "admin" ||
      rawCompletedBy === "auto_3_days"
        ? rawCompletedBy
        : "",
    completedAt: merged.completed_at ?? "",
  };

  return {
    totalUnits,
    hasSeserahan,
    hasDigital,
    invitation,
    invitationDelivery,
    lifecycle,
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
