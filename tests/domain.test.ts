import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeNextPath } from "../src/lib/auth/redirect.ts";
import {
  buildDashboardAudit,
  buildPaymentPeriodReport,
  buildSparklineGeometry,
} from "../src/lib/domain/analytics.ts";
import {
  buildDemoQrisPayload,
  calculateLineTotal,
  canTransitionOrderStatus,
  deriveOverallOrderStatus,
  extractOrderDetailSummary,
  extractOrderServiceLifecycles,
  filterSelectedCartItems,
  formatDateId,
  formatRupiah,
  getDefaultRevisionQuota,
  getDigitalDeliveryStatus,
  getInvitationPreviewHref,
  getOrderAutoCompleteInfo,
  getOrderProgressIndex,
  getOrderProgressSteps,
  getOrderServiceScope,
  getOrderServiceScopeFromItems,
  getOrderStatusLabel,
  getProductTerms,
  isUnoptimizedImageUrl,
  MAX_PRODUCT_IMAGES,
  normalizeProductImages,
  resolveActiveOrderScope,
  slugify,
  summarizeCart,
  validateRentalDates,
} from "../src/lib/domain/orders.ts";
import {
  filterGalleryItems,
  STUDIO_FAQS,
  STUDIO_GALLERY_ITEMS,
} from "../src/lib/data/studioContent.ts";
import {
  filterCatalogSuggestions,
  splitHighlightMatches,
} from "../src/lib/domain/search.ts";
import {
  cartCheckoutSchema,
  loginSchema,
  productSchema,
} from "../src/lib/validators/schemas.ts";

test("sanitizeNextPath allows safe internal paths and blocks open redirects", () => {
  assert.equal(sanitizeNextPath("/produk/paket-ivory"), "/produk/paket-ivory");
  assert.equal(sanitizeNextPath("/checkout/a?variant=1&qty=2"), "/checkout/a?variant=1&qty=2");
  assert.equal(sanitizeNextPath("//evil.com/path", "/akun"), "/akun");
  assert.equal(sanitizeNextPath("https://evil.com", "/akun"), "/akun");
  assert.equal(sanitizeNextPath("/\\evil.com", "/akun"), "/akun");
  assert.equal(sanitizeNextPath("/login?next=/admin", "/akun"), "/akun");
  assert.equal(sanitizeNextPath(undefined, "/"), "/");
});

test("calculateLineTotal computes exact totals and rejects invalid quantities", () => {
  assert.equal(calculateLineTotal(1850000, 1), 1850000);
  assert.equal(calculateLineTotal(450000, 3), 1350000);
  assert.throws(() => calculateLineTotal(100000, 0));
  assert.throws(() => calculateLineTotal(100000, 51));
  assert.throws(() => calculateLineTotal(-1, 1));
});

test("formatRupiah formats IDR without decimals", () => {
  const formatted = formatRupiah(1850000);
  assert.match(formatted, /1\.850\.000/);
  assert.equal(formatRupiah("not-a-number"), "Rp0");
});

test("summarizeCart calculates multi-product counts and subtotal accurately", () => {
  const summary = summarizeCart([
    {
      quantity: 2,
      product: {
        id: "p1",
        category_id: "c1",
        name: "Seserahan A",
        slug: "seserahan-a",
        short_description: "",
        description: "",
        base_price: 1500000,
        cover_image: "",
        is_active: true,
        is_featured: false,
        product_type: "seserahan",
        created_at: "",
        updated_at: "",
      },
      variant: null,
    },
    {
      quantity: 3,
      product: {
        id: "p2",
        category_id: "c2",
        name: "Undangan B",
        slug: "undangan-b",
        short_description: "",
        description: "",
        base_price: 299000,
        cover_image: "",
        is_active: true,
        is_featured: false,
        product_type: "undangan_digital",
        created_at: "",
        updated_at: "",
      },
      variant: {
        id: "v2",
        product_id: "p2",
        name: "Lengkap",
        description: "",
        price: 499000,
        is_active: true,
      },
    },
  ]);

  assert.equal(summary.lineCount, 2);
  assert.equal(summary.totalUnits, 5);
  assert.equal(summary.seserahanUnits, 2);
  assert.equal(summary.digitalUnits, 3);
  assert.equal(summary.hasSeserahan, true);
  assert.equal(summary.hasDigital, true);
  assert.equal(summary.subtotal, 4497000);
});

test("validateRentalDates rejects empty or reversed dates", () => {
  assert.equal(validateRentalDates("2026-12-30", "2027-01-02"), null);
  assert.equal(validateRentalDates("", "2027-01-02"), null);
  assert.ok(validateRentalDates("2026-12-30", ""));
  assert.ok(validateRentalDates("2027-01-05", "2027-01-02"));
});

test("getProductTerms supplies rental fine and 1-year digital defaults", () => {
  const rental = getProductTerms("seserahan", "");
  assert.ok(rental.some((l) => l.includes("Rp50.000")));
  assert.ok(rental.some((l) => l.toLowerCase().includes("sewa")));

  const digital = getProductTerms("undangan_digital", "");
  assert.ok(digital.some((l) => l.includes("1 tahun")));

  const custom = getProductTerms("seserahan", "Baris 1\nBaris 2");
  assert.deepEqual(custom, ["Baris 1", "Baris 2"]);
});

test("canTransitionOrderStatus enforces allowed transitions and terminal states", () => {
  assert.equal(canTransitionOrderStatus("pending_payment", "confirmed"), true);
  assert.equal(canTransitionOrderStatus("confirmed", "in_progress"), true);
  assert.equal(canTransitionOrderStatus("in_progress", "ready"), true);
  assert.equal(canTransitionOrderStatus("ready", "completed"), true);
  assert.equal(canTransitionOrderStatus("completed", "cancelled"), false);
  assert.equal(canTransitionOrderStatus("cancelled", "confirmed"), false);
  assert.equal(canTransitionOrderStatus("pending_payment", "completed"), false);
  assert.equal(canTransitionOrderStatus("confirmed", "confirmed"), false);
});

test("buildDemoQrisPayload never emits a real EMVCo prefix", () => {
  const payload = buildDemoQrisPayload("WA-20261231-ABC123", 1850000);
  assert.equal(payload.startsWith("000201"), false);
  assert.match(payload, /^DEMO-QRIS-SIMULATION-ONLY\|/);
  assert.match(payload, /ORDER:WA-20261231-ABC123/);
  assert.match(payload, /AMOUNT:1850000/);
  assert.match(payload, /NON_PAYABLE$/);
});

test("slugify produces clean lowercase slugs", () => {
  assert.equal(slugify("Paket Seserahan Ivory & Sage!"), "paket-seserahan-ivory-sage");
});

test("getInvitationPreviewHref resolves external, relative, fallback, and null for seserahan", () => {
  assert.equal(
    getInvitationPreviewHref({ slug: "paket-box", product_type: "seserahan", preview_url: "" }),
    null
  );
  assert.deepEqual(
    getInvitationPreviewHref({
      slug: "tema-zaitun",
      product_type: "undangan_digital",
      preview_url: "https://contoh-undangan.id/nadia-rafi",
    }),
    { href: "https://contoh-undangan.id/nadia-rafi", isExternal: true }
  );
  assert.deepEqual(
    getInvitationPreviewHref({
      slug: "tema-zaitun",
      product_type: "undangan_digital",
      preview_url: "",
    }),
    { href: "/undangan/tema-zaitun", isExternal: false }
  );
});

test("cartCheckoutSchema enforces rental return date, digital details, and terms agreement", () => {
  const validMixed = cartCheckoutSchema.safeParse({
    hasSeserahan: true,
    hasDigital: true,
    customerName: "Pembeli Uji",
    customerPhone: "081234567890",
    rentalStartDate: "2027-01-10",
    returnDate: "2027-01-13",
    shippingAddress: "Jl. Contoh No. 12",
    groomName: "Rafi Pratama",
    brideName: "Nadia Putri",
    akadDate: "2027-01-11",
    eventAddress: "Paviliun Taman Botanical, Bandung",
    mapsUrl: "https://maps.google.com/?q=Bandung",
    agreeTerms: "on",
  });
  assert.equal(validMixed.success, true);

  const badMaps = cartCheckoutSchema.safeParse({
    hasSeserahan: false,
    hasDigital: true,
    customerName: "Pembeli Uji",
    customerPhone: "081234567890",
    groomName: "Rafi Pratama",
    brideName: "Nadia Putri",
    akadDate: "2027-01-11",
    eventAddress: "Paviliun Taman Botanical, Bandung",
    mapsUrl: "bukan-link-maps",
    agreeTerms: "on",
  });
  assert.equal(badMaps.success, false);

  const missingAgree = cartCheckoutSchema.safeParse({
    hasSeserahan: true,
    hasDigital: false,
    customerName: "Pembeli Uji",
    customerPhone: "081234567890",
    returnDate: "2027-01-13",
    shippingAddress: "Jl. Contoh No. 12",
  });
  assert.equal(missingAgree.success, false);

  const validLogin = loginSchema.safeParse({ email: "user@email.com", password: "password123" });
  assert.equal(validLogin.success, true);

  const badProduct = productSchema.safeParse({
    categoryId: "00000000-0000-4000-8000-000000000001",
    name: "AB",
    slug: "INVALID SLUG",
    shortDescription: "ok",
    description: "short",
    basePrice: -10,
    productType: "seserahan",
  });
  assert.equal(badProduct.success, false);
});

test("filterCatalogSuggestions prioritizes name matches and splitHighlightMatches escapes regex chars", () => {
  const sample = [
    {
      id: "1",
      slug: "nampan-kayu-akrilik",
      name: "Nampan Kayu & Akrilik",
      shortDescription: "Set elegan bernuansa sage",
      productType: "seserahan" as const,
      basePrice: 1200000,
    },
    {
      id: "2",
      slug: "akrilik-ivory",
      name: "Akrilik Ivory Box",
      shortDescription: "Kotak bening minimalis",
      productType: "seserahan" as const,
      basePrice: 950000,
    },
    {
      id: "3",
      slug: "tema-zaitun",
      name: "Tema Daun Zaitun",
      shortDescription: "Senada dengan box akrilik",
      productType: "undangan_digital" as const,
      basePrice: 299000,
    },
  ];

  const results = filterCatalogSuggestions(sample, "akrilik", 2);
  assert.equal(results.length, 2);
  assert.equal(results[0].slug, "akrilik-ivory");
  assert.equal(results[1].slug, "nampan-kayu-akrilik");

  const segs = splitHighlightMatches("Paket (Ivory) Sage", "(ivory)");
  assert.deepEqual(segs, [
    { text: "Paket ", match: false },
    { text: "(Ivory)", match: true },
    { text: " Sage", match: false },
  ]);
  assert.deepEqual(filterCatalogSuggestions(sample, "   "), []);
});

test("filterSelectedCartItems supports all items, subset, unknown IDs, and empty selection", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(filterSelectedCartItems(items, null), items);
  assert.deepEqual(filterSelectedCartItems(items, undefined), items);
  assert.deepEqual(filterSelectedCartItems(items, ["c", "a", "unknown"]), [
    { id: "a" },
    { id: "c" },
  ]);
  assert.deepEqual(filterSelectedCartItems(items, []), []);
});

test("filterGalleryItems filters accurately and studio content stays clean", () => {
  assert.equal(filterGalleryItems("semua").length, STUDIO_GALLERY_ITEMS.length);
  const seserahan = filterGalleryItems("seserahan");
  const digital = filterGalleryItems("undangan-digital");
  assert.ok(seserahan.length > 0 && seserahan.every((i) => i.category === "seserahan"));
  assert.ok(digital.length > 0 && digital.every((i) => i.category === "undangan_digital"));
  assert.equal(seserahan.length + digital.length, STUDIO_GALLERY_ITEMS.length);

  for (const item of STUDIO_GALLERY_ITEMS) {
    assert.ok(item.image.startsWith("/images/"));
    assert.ok(item.ctaHref.startsWith("/"));
  }
  for (const faq of STUDIO_FAQS) {
    assert.equal(faq.question.includes("—"), false);
    assert.equal(faq.answer.includes("—"), false);
  }
});

test("normalizeProductImages deduplicates, validates URLs, and caps at 7", () => {
  const normalized = normalizeProductImages([
    " /images/a.jpg ",
    "/images/a.jpg",
    "javascript:alert(1)",
    "",
    "https://example.com/2.jpg",
    "/images/3.jpg",
    "/images/4.jpg",
    "/images/5.jpg",
    "/images/6.jpg",
    "/images/7.jpg",
    "/images/8.jpg",
  ]);
  assert.equal(normalized.length, MAX_PRODUCT_IMAGES);
  assert.equal(normalized[0], "/images/a.jpg");
  assert.equal(normalized[1], "https://example.com/2.jpg");
  assert.equal(normalized.includes("/images/8.jpg"), false);
  assert.equal(normalized.includes("javascript:alert(1)"), false);
});

test("extractOrderDetailSummary deduplicates invitation details, counters, and terms", () => {
  const sharedDetails = {
    mempelai_pria: "Rafi Pratama",
    mempelai_wanita: "Nadia Putri",
    tanggal_akad: "2027-01-11",
    google_maps: "https://maps.google.com/?q=Bandung",
    preferensi_warna: "Putih & Sage",
    total_undangan_digital: "1 unit",
    total_set_sewa: "2 set",
    catatan_lama: "Info lama",
  };
  const summary = extractOrderDetailSummary([
    {
      quantity: 2,
      product_type_snapshot: "seserahan",
      terms_snapshot: "Aturan sewa 1",
      custom_details: sharedDetails,
    },
    {
      quantity: 1,
      product_type_snapshot: "seserahan",
      terms_snapshot: "Aturan sewa 1",
      custom_details: sharedDetails,
    },
    {
      quantity: 1,
      product_type_snapshot: "undangan_digital",
      terms_snapshot: "Hosting maks 1 tahun",
      custom_details: sharedDetails,
    },
  ]);

  assert.equal(summary.totalUnits, 4);
  assert.equal(summary.hasSeserahan, true);
  assert.equal(summary.hasDigital, true);
  assert.equal(summary.invitation.hasAny, true);
  assert.equal(summary.invitation.groomName, "Rafi Pratama");
  assert.equal(summary.invitation.brideName, "Nadia Putri");
  assert.equal(summary.rentalPreference, "Putih & Sage");
  assert.deepEqual(summary.extraDetails, [
    { label: "catatan lama", value: "Info lama", isUrl: false },
  ]);
  assert.deepEqual(
    summary.uniqueTerms.map((t) => t.label),
    ["Ketentuan Hias dan Sewa Seserahan", "Ketentuan Undangan Digital"]
  );
  assert.equal(formatDateId("2027-01-11"), "11 Januari 2027");
});

test("getDefaultRevisionQuota and invitationDelivery parsing work cleanly", () => {
  assert.equal(getDefaultRevisionQuota("Paket Hemat"), 2);
  assert.equal(getDefaultRevisionQuota("Paket Lengkap"), 5);
  assert.equal(getDefaultRevisionQuota("Paket Eksklusif"), 10);
  assert.equal(getDefaultRevisionQuota(""), 2);

  const summary = extractOrderDetailSummary([
    {
      quantity: 1,
      product_type_snapshot: "undangan_digital",
      variant_name_snapshot: "Paket Lengkap",
      terms_snapshot: "Hosting maks 1 tahun",
      custom_details: {
        mempelai_pria: "Rafi",
        link_undangan_jadi: "https://undangan.serah.in/nadia-rafi",
        kuota_revisi: "5",
        revisi_terpakai: "1",
        catatan_undangan_admin: "Cek jadwal akad",
        permintaan_revisi_user: "Ubah jam resepsi ke 11.30",
        waktu_permintaan_revisi: "2026-12-31T10:00:00Z",
      },
    },
  ]);

  assert.equal(summary.invitationDelivery.liveUrl, "https://undangan.serah.in/nadia-rafi");
  assert.equal(summary.invitationDelivery.revisionQuota, 5);
  assert.equal(summary.invitationDelivery.revisionsUsed, 1);
  assert.equal(summary.invitationDelivery.adminNote, "Cek jadwal akad");
  assert.equal(summary.invitationDelivery.userRevisionRequest, "Ubah jam resepsi ke 11.30");
  assert.equal(summary.extraDetails.length, 0);
});

test("getOrderAutoCompleteInfo computes 3-day deadline and expiration cleanly", () => {
  const readyAt = "2026-12-28T10:00:00.000Z";
  assert.equal(getOrderAutoCompleteInfo("in_progress", readyAt), null);
  assert.equal(getOrderAutoCompleteInfo("ready", ""), null);

  const active = getOrderAutoCompleteInfo(
    "ready",
    readyAt,
    new Date("2026-12-29T04:00:00.000Z")
  );
  assert.ok(active);
  assert.equal(active.isExpired, false);
  assert.equal(active.remainingLabel, "2 hari 6 jam lagi");

  const expired = getOrderAutoCompleteInfo(
    "ready",
    readyAt,
    new Date("2026-12-31T10:00:00.000Z")
  );
  assert.ok(expired);
  assert.equal(expired.isExpired, true);

  const summary = extractOrderDetailSummary([
    {
      quantity: 1,
      product_type_snapshot: "seserahan",
      terms_snapshot: "",
      custom_details: {
        admin_ready_at: readyAt,
        completed_by: "auto_3_days",
        completed_at: "2026-12-31T10:05:00.000Z",
      },
    },
  ]);
  assert.equal(summary.lifecycle.adminReadyAt, readyAt);
  assert.equal(summary.lifecycle.completedBy, "auto_3_days");
  assert.equal(summary.extraDetails.length, 0);
});

test("buildDashboardAudit computes 6-month trend, repeat buyers, service mix, and settlement rate", () => {
  const now = new Date(2026, 11, 31, 12, 0, 0);
  const audit = buildDashboardAudit(
    [
      {
        id: "o1",
        user_id: "u1",
        total: 1000000,
        order_status: "completed",
        created_at: "2026-12-10T10:00:00Z",
        order_items: [{ quantity: 2, product_type_snapshot: "seserahan" }],
        payments: [{ payment_status: "paid_demo", amount: 1000000 }],
      },
      {
        id: "o2",
        user_id: "u1",
        total: 500000,
        order_status: "in_progress",
        created_at: "2026-11-15T10:00:00Z",
        order_items: [{ quantity: 1, product_type_snapshot: "undangan_digital" }],
        payments: [{ payment_status: "paid_manual", amount: 500000 }],
      },
      {
        id: "o3",
        user_id: "u2",
        total: 300000,
        order_status: "pending_payment",
        created_at: "2026-12-20T10:00:00Z",
        order_items: [{ quantity: 1, product_type_snapshot: "undangan_digital" }],
        payments: [{ payment_status: "unpaid", amount: 300000 }],
      },
    ],
    5,
    now
  );

  assert.equal(audit.monthlyTrend.length, 6);
  assert.equal(audit.monthlyTrend[5].orderCount, 2);
  assert.equal(audit.monthlyTrend[5].unpaidCount, 1);
  assert.equal(audit.monthlyTrend[5].uniqueBuyers, 2);
  assert.equal(audit.monthlyTrend[5].paidRevenue, 1000000);
  assert.equal(audit.buyerAudit.registeredBuyers, 5);
  assert.equal(audit.buyerAudit.orderingBuyers, 2);
  assert.equal(audit.buyerAudit.repeatBuyers, 1);
  assert.equal(audit.buyerAudit.settlementRatePercent, 67);
  assert.equal(audit.serviceMix.seserahanUnits, 2);
  assert.equal(audit.serviceMix.digitalUnits, 2);
});

test("buildPaymentPeriodReport filters custom dates and calculates 0.5% tax estimate", () => {
  const now = new Date(2026, 11, 31, 12, 0, 0);
  const report = buildPaymentPeriodReport(
    [
      {
        id: "p1",
        amount: 2000000,
        payment_status: "paid_demo",
        created_at: "2026-12-05T10:00:00Z",
      },
      {
        id: "p2",
        amount: 1000000,
        payment_status: "paid_manual",
        created_at: "2026-12-10T10:00:00Z",
      },
      {
        id: "p3",
        amount: 500000,
        payment_status: "unpaid",
        created_at: "2026-12-12T10:00:00Z",
      },
      {
        id: "p4",
        amount: 800000,
        payment_status: "paid_demo",
        created_at: "2026-10-01T10:00:00Z",
      },
    ],
    { period: "kustom", from: "2026-12-01", to: "2026-12-15", now }
  );

  assert.equal(report.totals.totalCount, 3);
  assert.equal(report.totals.paidCount, 2);
  assert.equal(report.totals.unpaidCount, 1);
  assert.equal(report.totals.paidAmount, 3000000);
  assert.equal(report.totals.unpaidAmount, 500000);
  assert.equal(report.totals.estimatedTaxHalfPercent, 15000);
});

test("buildSparklineGeometry handles normal, single, zero, and empty series", () => {
  const empty = buildSparklineGeometry([], 100, 40);
  assert.equal(empty.points.length, 0);
  assert.equal(empty.linePath, "");

  const single = buildSparklineGeometry([5], 100, 40);
  assert.equal(single.points.length, 2);
  assert.ok(single.linePath.startsWith("M "));
  assert.ok(single.areaPath.endsWith(" Z"));

  const zeros = buildSparklineGeometry([0, 0, 0], 100, 40, 4, 4);
  assert.equal(zeros.points.length, 3);
  assert.equal(zeros.points[0].y, zeros.points[2].y);
  assert.equal(zeros.points[0].y, 35);

  const normal = buildSparklineGeometry([1, 4, 2, 5], 100, 40, 4, 4);
  assert.equal(normal.points.length, 4);
  assert.ok(normal.points[3].y < normal.points[0].y);
});

test("order service scope differentiates progress steps and status labels consistently", () => {
  assert.equal(getOrderServiceScope(true, false), "seserahan");
  assert.equal(getOrderServiceScope(false, true), "undangan_digital");
  assert.equal(getOrderServiceScope(true, true), "mixed");
  assert.equal(getOrderServiceScopeFromItems(undefined), undefined);
  assert.equal(getOrderServiceScopeFromItems([]), undefined);
  assert.equal(
    getOrderServiceScopeFromItems([{ product_type_snapshot: "undangan_digital" }]),
    "undangan_digital"
  );
  assert.equal(
    getOrderServiceScopeFromItems([
      { product_type_snapshot: "seserahan" },
      { product_type_snapshot: "undangan_digital" },
    ]),
    "mixed"
  );
  assert.equal(
    getOrderServiceScopeFromItems([{ product_type_snapshot: null }]),
    undefined
  );

  assert.deepEqual(getOrderProgressSteps("seserahan"), [
    "Bayar",
    "Jadwal Dikonfirmasi",
    "Hias di Lokasi",
    "Konfirmasi Pembeli",
    "Selesai",
  ]);
  assert.deepEqual(getOrderProgressSteps("undangan_digital"), [
    "Bayar",
    "Data Diterima",
    "Pembuatan & Revisi",
    "Link Jadi & Konfirmasi",
    "Selesai",
  ]);
  assert.deepEqual(getOrderProgressSteps("mixed"), [
    "Bayar",
    "Dikonfirmasi",
    "Hias & Pembuatan",
    "Konfirmasi Pembeli",
    "Selesai",
  ]);

  assert.equal(getOrderStatusLabel("confirmed", "seserahan"), "Jadwal Dikonfirmasi");
  assert.equal(getOrderStatusLabel("in_progress", "seserahan"), "Hias di Lokasi");
  assert.equal(
    getOrderStatusLabel("ready", "seserahan"),
    "Menunggu Konfirmasi Pembeli"
  );

  assert.equal(getOrderStatusLabel("confirmed", "undangan_digital"), "Data Diterima");
  assert.equal(
    getOrderStatusLabel("in_progress", "undangan_digital"),
    "Pembuatan & Revisi"
  );
  assert.equal(
    getOrderStatusLabel("ready", "undangan_digital"),
    "Link Jadi · Konfirmasi Pembeli"
  );

  assert.equal(getOrderStatusLabel("in_progress", "mixed"), "Sedang Diproses");
  assert.equal(getOrderStatusLabel("completed", "undangan_digital"), "Selesai");
  assert.equal(getOrderStatusLabel("pending_payment", "seserahan"), "Menunggu Pembayaran");

  assert.equal(getOrderProgressIndex("pending_payment"), 0);
  assert.equal(getOrderProgressIndex("payment_submitted"), 0);
  assert.equal(getOrderProgressIndex("confirmed"), 1);
  assert.equal(getOrderProgressIndex("in_progress"), 2);
  assert.equal(getOrderProgressIndex("ready"), 3);
  assert.equal(getOrderProgressIndex("completed"), 4);
  assert.equal(getOrderProgressIndex("cancelled"), -1);

  assert.deepEqual(
    getDigitalDeliveryStatus({ liveUrl: "", userRevisionRequest: "" }),
    { label: "Menunggu Link", tone: "warning" }
  );
  assert.deepEqual(
    getDigitalDeliveryStatus({
      liveUrl: "https://seserahan-eta.vercel.app/",
      userRevisionRequest: "",
    }),
    { label: "Link Website Siap", tone: "success" }
  );
  assert.deepEqual(
    getDigitalDeliveryStatus({
      liveUrl: "https://seserahan-eta.vercel.app/",
      userRevisionRequest: "Ubah jam akad",
    }),
    { label: "Permintaan Revisi", tone: "warning" }
  );

  assert.equal(resolveActiveOrderScope("undangan", "mixed"), "undangan_digital");
  assert.equal(resolveActiveOrderScope("link-undangan", "mixed"), "undangan_digital");
  assert.equal(resolveActiveOrderScope("seserahan", "mixed"), "seserahan");
  assert.equal(resolveActiveOrderScope("sewa", "mixed"), "seserahan");
  assert.equal(resolveActiveOrderScope("produk", "mixed"), "mixed");
  assert.equal(resolveActiveOrderScope("status", "mixed"), "mixed");
  assert.equal(resolveActiveOrderScope("undangan", "seserahan"), "seserahan");
  assert.equal(resolveActiveOrderScope("seserahan", "undangan_digital"), "undangan_digital");
});

test("extractOrderServiceLifecycles and deriveOverallOrderStatus keep categories independent", () => {
  const mixed = extractOrderServiceLifecycles("in_progress", [
    {
      product_type_snapshot: "undangan_digital",
      custom_details: {
        service_status: "completed",
        service_completed_by: "customer",
        service_completed_at: "2026-12-31T11:00:00Z",
      },
    },
    {
      product_type_snapshot: "seserahan",
      custom_details: {
        service_status: "in_progress",
      },
    },
  ]);

  assert.equal(mixed.undangan_digital?.status, "completed");
  assert.equal(mixed.undangan_digital?.completedBy, "customer");
  assert.equal(mixed.seserahan?.status, "in_progress");

  const legacyFallback = extractOrderServiceLifecycles(
    "ready",
    [
      { product_type_snapshot: "undangan_digital", custom_details: {} },
      { product_type_snapshot: "seserahan", custom_details: {} },
    ],
    "2026-12-28T08:00:00Z"
  );
  assert.equal(legacyFallback.undangan_digital?.status, "ready");
  assert.equal(legacyFallback.undangan_digital?.readyAt, "2026-12-28T08:00:00Z");
  assert.equal(legacyFallback.seserahan?.status, "ready");

  const summary = extractOrderDetailSummary([
    {
      quantity: 1,
      product_type_snapshot: "undangan_digital",
      terms_snapshot: "",
      custom_details: {
        service_status: "ready",
        service_ready_at: "2026-12-30T10:00:00Z",
        service_completed_by: "admin",
        service_completed_at: "2026-12-31T10:00:00Z",
      },
    },
  ]);
  assert.equal(summary.extraDetails.length, 0);

  assert.equal(deriveOverallOrderStatus([]), "pending_payment");
  assert.equal(deriveOverallOrderStatus(["cancelled", "cancelled"]), "cancelled");
  assert.equal(deriveOverallOrderStatus(["completed", "completed"]), "completed");
  assert.equal(deriveOverallOrderStatus(["completed", "cancelled"]), "completed");
  assert.equal(deriveOverallOrderStatus(["completed", "in_progress"]), "in_progress");
  assert.equal(deriveOverallOrderStatus(["completed", "ready"]), "ready");
  assert.equal(deriveOverallOrderStatus(["confirmed", "pending_payment"]), "pending_payment");
  assert.equal(deriveOverallOrderStatus(["confirmed", "confirmed"]), "confirmed");
  assert.equal(deriveOverallOrderStatus(["confirmed", "in_progress"]), "in_progress");

  // Digital 3-day timer runs while ready, pauses on revision (in_progress), and leaves seserahan independent.
  const readyMixed = extractOrderServiceLifecycles("ready", [
    {
      product_type_snapshot: "undangan_digital",
      custom_details: {
        service_status: "ready",
        service_ready_at: "2026-12-28T10:00:00.000Z",
      },
    },
    {
      product_type_snapshot: "seserahan",
      custom_details: {
        service_status: "in_progress",
      },
    },
  ]);
  const digitalTimer = getOrderAutoCompleteInfo(
    readyMixed.undangan_digital!.status,
    readyMixed.undangan_digital!.readyAt,
    new Date("2026-12-31T10:00:00.000Z")
  );
  assert.ok(digitalTimer?.isExpired);
  assert.equal(
    getOrderAutoCompleteInfo(
      readyMixed.seserahan!.status,
      readyMixed.seserahan!.readyAt,
      new Date("2026-12-31T10:00:00.000Z")
    ),
    null
  );
  assert.equal(
    getOrderAutoCompleteInfo(
      "in_progress",
      "2026-12-28T10:00:00.000Z",
      new Date("2026-12-31T10:00:00.000Z")
    ),
    null
  );
});

test("analytics exclude cancelled orders, track unpaidAmount, and sort >18-month buckets", () => {
  const now = new Date(2026, 11, 31, 12, 0, 0);
  const report = buildPaymentPeriodReport(
    [
      {
        id: "p-paid",
        amount: 2000000,
        payment_status: "paid_demo",
        orderStatus: "completed",
        created_at: "2026-12-10T10:00:00Z",
      },
      {
        id: "p-unpaid",
        amount: 600000,
        payment_status: "unpaid",
        orderStatus: "pending_payment",
        created_at: "2026-12-12T10:00:00Z",
      },
      {
        id: "p-cancelled-paid",
        amount: 5000000,
        payment_status: "paid_demo",
        orderStatus: "cancelled",
        created_at: "2026-12-15T10:00:00Z",
      },
      {
        id: "p-old",
        amount: 400000,
        payment_status: "unpaid",
        orderStatus: "pending_payment",
        created_at: "2024-01-05T10:00:00Z",
      },
    ],
    { period: "semua", now }
  );

  assert.equal(report.totals.paidCount, 1);
  assert.equal(report.totals.paidAmount, 2000000);
  assert.equal(report.totals.unpaidCount, 2);
  assert.equal(report.totals.unpaidAmount, 1000000);
  assert.equal(report.totals.estimatedTaxHalfPercent, 10000);
  const decBucket = report.buckets.find((b) => b.key === "2026-12");
  assert.equal(decBucket?.unpaidAmount, 600000);
  const keys = report.buckets.map((b) => b.key);
  assert.deepEqual(keys, [...keys].sort());

  const audit = buildDashboardAudit(
    [
      {
        id: "o1",
        user_id: "u1",
        total: 1000000,
        order_status: "completed",
        created_at: "2026-12-10T10:00:00Z",
        payments: [{ payment_status: "paid_demo", amount: 1000000 }],
      },
      {
        id: "o2",
        user_id: "u2",
        total: 500000,
        order_status: "payment_submitted",
        created_at: "2026-12-11T10:00:00Z",
        payments: [{ payment_status: "submitted_for_review", amount: 500000 }],
      },
      {
        id: "o3",
        user_id: "u3",
        total: 9000000,
        order_status: "cancelled",
        created_at: "2026-12-12T10:00:00Z",
        payments: [{ payment_status: "paid_demo", amount: 9000000 }],
      },
    ],
    3,
    now
  );

  assert.equal(audit.monthlyTrend[5].paidRevenue, 1000000);
  assert.equal(audit.monthlyTrend[5].unpaidCount, 1);
  assert.equal(audit.statusBreakdown.find((s) => s.key === "waiting")?.count, 1);
  assert.equal(audit.buyerAudit.settlementRatePercent, 50);

  assert.equal(isUnoptimizedImageUrl("/images/a.jpg"), false);
  assert.equal(isUnoptimizedImageUrl("https://example.com/a.jpg"), true);
});
