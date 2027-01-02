import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeNextPath } from "../src/lib/auth/redirect.ts";
import {
  buildFilterCategorySlug,
  buildFilteredCatalogHref,
  buildGalleryCtaLabel,
  getCatalogFiltersForCategory,
  getMatchingCatalogFilters,
  hasStructuredGallerySpecs,
  isMainCategorySlug,
  matchesCatalogFilter,
  parseFilterCategoryRow,
  parseGalleryFilterFromHref,
  parseGallerySpecs,
  parseProductDescription,
  resolveCatalogFilter,
  serializeGallerySpecs,
  serializeProductDescription,
} from "../src/lib/domain/catalogFilters.ts";
import {
  buildDashboardAudit,
  buildGallerySummaryMetrics,
  buildOrdersSummaryMetrics,
  buildPaymentPeriodReport,
  buildProductsSummaryMetrics,
  buildSparklineGeometry,
} from "../src/lib/domain/analytics.ts";
import {
  amountToPercent,
  buildRevenueDistribution,
  computePartnerCumulativePayouts,
  distributeEvenPercents,
  distributePercentsByCapital,
  formatPercentId,
  formatPayoutDestination,
  formatRibuanInput,
  parseRibuanInput,
  percentToAmount,
  selectEvenShareTargetIds,
} from "../src/lib/domain/revenueSharing.ts";
import {
  buildDemoQrisPayload,
  calculateLineTotal,
  canTransitionOrderStatus,
  deriveOverallOrderStatus,
  EXTRA_REVISION_FEE,
  extractOrderDetailSummary,
  extractOrderServiceLifecycles,
  filterSelectedCartItems,
  formatDateId,
  formatRupiah,
  getDigitalDeliveryStatus,
  getInvitationPreviewHref,
  getInvitationRevisionStatusMeta,
  getOrderAutoCompleteInfo,
  getOrderProgressIndex,
  getOrderProgressSteps,
  getOrderServiceScope,
  getOrderServiceScopeFromItems,
  getOrderStatusLabel,
  getProductTerms,
  groupRevisionsByCustomer,
  isInvitationRevisionOpen,
  isUnoptimizedImageUrl,
  MAX_FREE_REVISIONS,
  MAX_PRODUCT_IMAGES,
  normalizeInvitationLiveUrl,
  normalizeProductImages,
  resolveActiveOrderScope,
  slugify,
  summarizeCart,
  summarizeOrderRevisionFees,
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
  const validDigitalBase = {
    hasSeserahan: false,
    hasDigital: true,
    customerName: "Pembeli Uji",
    customerPhone: "081234567890",
    groomName: "Rafi Pratama",
    groomParents: "Bapak Hendra & Ibu Sari",
    brideName: "Nadia Putri",
    brideParents: "Bapak Arif & Ibu Dewi",
    akadDate: "2027-01-11",
    akadTime: "08.00 - 10.00 WIB",
    resepsiDate: "2027-01-11",
    resepsiTime: "11.00 - 14.00 WIB",
    akadAddress: "Masjid Raya Bandung, Jl. Dalem Kaum",
    akadMapsUrl: "https://maps.google.com/?q=Masjid+Raya+Bandung",
    resepsiAddress: "Paviliun Taman Botanical, Bandung",
    resepsiMapsUrl: "https://maps.google.com/?q=Bandung",
    agreeTerms: "on" as const,
  };

  const validMixed = cartCheckoutSchema.safeParse({
    ...validDigitalBase,
    groomInstagram: "@rafipratama",
    brideInstagram: "@nadiaputri",
    giftBankName: "BCA",
    giftInfo: "1234567890 a.n. Nadia Putri",
    hasSeserahan: true,
    rentalStartDate: "2027-01-10",
    returnDate: "2027-01-13",
    shippingAddress: "Jl. Contoh No. 12",
  });
  assert.equal(validMixed.success, true);

  const validNoIg = cartCheckoutSchema.safeParse({
    ...validDigitalBase,
    groomInstagram: "",
    brideInstagram: "",
  });
  assert.equal(validNoIg.success, true);

  for (const field of [
    "groomParents",
    "brideParents",
    "akadTime",
    "resepsiDate",
    "resepsiTime",
    "akadAddress",
    "akadMapsUrl",
    "resepsiAddress",
    "resepsiMapsUrl",
  ] as const) {
    const res = cartCheckoutSchema.safeParse({
      ...validDigitalBase,
      [field]: "",
    });
    assert.equal(res.success, false, `Expected ${field} to be required`);
    assert.ok(
      res.error.issues.some((issue) => issue.path[0] === field),
      `Expected error path ${field}`
    );
  }

  const badResepsiDate = cartCheckoutSchema.safeParse({
    ...validDigitalBase,
    resepsiDate: "2027-02-31",
  });
  assert.equal(badResepsiDate.success, false);
  assert.ok(badResepsiDate.error.issues.some((issue) => issue.path[0] === "resepsiDate"));

  const badAkadMaps = cartCheckoutSchema.safeParse({
    ...validDigitalBase,
    akadMapsUrl: "bukan-link-maps",
  });
  assert.equal(badAkadMaps.success, false);
  assert.ok(badAkadMaps.error.issues.some((issue) => issue.path[0] === "akadMapsUrl"));

  const bareAkadMaps = cartCheckoutSchema.safeParse({
    ...validDigitalBase,
    akadMapsUrl: "maps.app.goo.gl/abc123",
    resepsiMapsUrl: "maps.app.goo.gl/xyz789",
  });
  assert.equal(bareAkadMaps.success, true);

  const emptyProtoMaps = cartCheckoutSchema.safeParse({
    ...validDigitalBase,
    akadMapsUrl: "https://",
  });
  assert.equal(emptyProtoMaps.success, false);
  assert.ok(emptyProtoMaps.error.issues.some((issue) => issue.path[0] === "akadMapsUrl"));

  const badResepsiMaps = cartCheckoutSchema.safeParse({
    ...validDigitalBase,
    resepsiMapsUrl: "bukan-link-maps",
  });
  assert.equal(badResepsiMaps.success, false);
  assert.ok(badResepsiMaps.error.issues.some((issue) => issue.path[0] === "resepsiMapsUrl"));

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
    orang_tua_pria: "Bapak Hendra & Ibu Sari",
    instagram_pria: "@rafipratama",
    mempelai_wanita: "Nadia Putri",
    orang_tua_wanita: "Bapak Arif & Ibu Dewi",
    instagram_wanita: "@nadiaputri",
    tanggal_akad: "2027-01-11",
    jam_akad: "08.00 - 10.00 WIB",
    tanggal_resepsi: "2027-01-11",
    jam_resepsi: "11.00 - 14.00 WIB",
    alamat_akad: "Masjid Raya Bandung",
    google_maps_akad: "https://maps.google.com/?q=Masjid+Raya+Bandung",
    alamat_resepsi: "Paviliun Taman Botanical, Bandung",
    google_maps_resepsi: "https://maps.google.com/?q=Bandung",
    bank_amplop_digital: "BCA",
    amplop_digital: "1234567890 a.n. Nadia Putri",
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
  assert.equal(summary.invitation.groomParents, "Bapak Hendra & Ibu Sari");
  assert.equal(summary.invitation.groomInstagram, "@rafipratama");
  assert.equal(summary.invitation.brideName, "Nadia Putri");
  assert.equal(summary.invitation.brideParents, "Bapak Arif & Ibu Dewi");
  assert.equal(summary.invitation.brideInstagram, "@nadiaputri");
  assert.equal(summary.invitation.akadTime, "08.00 - 10.00 WIB");
  assert.equal(summary.invitation.resepsiDate, "2027-01-11");
  assert.equal(summary.invitation.resepsiTime, "11.00 - 14.00 WIB");
  assert.equal(summary.invitation.akadAddress, "Masjid Raya Bandung");
  assert.equal(
    summary.invitation.akadMapsUrl,
    "https://maps.google.com/?q=Masjid+Raya+Bandung"
  );
  assert.equal(summary.invitation.resepsiAddress, "Paviliun Taman Botanical, Bandung");
  assert.equal(summary.invitation.resepsiMapsUrl, "https://maps.google.com/?q=Bandung");
  assert.equal(summary.invitation.giftBankName, "BCA");
  assert.equal(summary.invitation.giftInfo, "1234567890 a.n. Nadia Putri");
  assert.equal(summary.rentalPreference, "Putih & Sage");
  assert.deepEqual(summary.extraDetails, [
    { label: "catatan lama", value: "Info lama", isUrl: false },
  ]);

  const legacySummary = extractOrderDetailSummary([
    {
      quantity: 1,
      product_type_snapshot: "undangan_digital",
      terms_snapshot: "",
      custom_details: {
        alamat_acara: "Gedung Lama Bandung",
        google_maps: "https://maps.google.com/?q=Gedung+Lama",
      },
    },
  ]);
  assert.equal(legacySummary.invitation.hasAny, true);
  assert.equal(legacySummary.invitation.akadAddress, "Gedung Lama Bandung");
  assert.equal(legacySummary.invitation.akadMapsUrl, "https://maps.google.com/?q=Gedung+Lama");
  assert.equal(legacySummary.invitation.resepsiAddress, "");
  assert.equal(legacySummary.invitation.resepsiMapsUrl, "");
  assert.deepEqual(legacySummary.extraDetails, []);
  assert.deepEqual(
    summary.uniqueTerms.map((t) => t.label),
    ["Ketentuan Hias dan Sewa Seserahan", "Ketentuan Undangan Digital"]
  );
  assert.equal(formatDateId("2027-01-11"), "11 Januari 2027");
});

test("invitationDelivery parsing enforces 3 free revisions and Rp25k extra", () => {
  assert.equal(MAX_FREE_REVISIONS, 3);
  assert.equal(EXTRA_REVISION_FEE, 25000);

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
        revisi_terpakai: "3",
        revisi_berbayar_terpakai: "1",
        catatan_undangan_admin: "Cek jadwal akad",
        permintaan_revisi_user: "Ubah jam resepsi ke 11.30",
        waktu_permintaan_revisi: "2026-12-31T10:00:00Z",
      },
    },
  ]);

  assert.equal(summary.invitationDelivery.liveUrl, "https://undangan.serah.in/nadia-rafi");
  assert.equal(summary.invitationDelivery.revisionQuota, 3);
  assert.equal(summary.invitationDelivery.revisionsUsed, 3);
  assert.equal(summary.invitationDelivery.paidRevisionsUsed, 1);
  assert.equal(summary.invitationDelivery.adminNote, "Cek jadwal akad");
  assert.equal(summary.invitationDelivery.userRevisionRequest, "Ubah jam resepsi ke 11.30");
  assert.equal(summary.extraDetails.length, 0);

  assert.equal(isInvitationRevisionOpen("requested"), true);
  assert.equal(isInvitationRevisionOpen("invoice_sent"), true);
  assert.equal(isInvitationRevisionOpen("paid"), true);
  assert.equal(isInvitationRevisionOpen("completed"), false);
  assert.equal(isInvitationRevisionOpen("cancelled"), false);

  assert.equal(getInvitationRevisionStatusMeta("requested", false).label, "Siap Dikerjakan");
  assert.equal(getInvitationRevisionStatusMeta("requested", true).label, "Menunggu Invoice");
  assert.equal(
    getInvitationRevisionStatusMeta("invoice_sent", true).label,
    "Menunggu Bayar QRIS"
  );
  assert.equal(
    getInvitationRevisionStatusMeta("paid", true).label,
    "Lunas · Siap Dikerjakan"
  );
  assert.equal(getInvitationRevisionStatusMeta("completed", true).label, "Selesai");
  assert.equal(getInvitationRevisionStatusMeta("cancelled", false).label, "Dibatalkan");
});

test("normalizeInvitationLiveUrl normalizes valid URLs and rejects invalid values", () => {
  assert.equal(
    normalizeInvitationLiveUrl("https://undangan.serah.in/nadia-rafi"),
    "https://undangan.serah.in/nadia-rafi"
  );
  assert.equal(
    normalizeInvitationLiveUrl("undangan.serah.in/nadia-rafi"),
    "https://undangan.serah.in/nadia-rafi"
  );
  assert.equal(normalizeInvitationLiveUrl("   "), null);
  assert.equal(normalizeInvitationLiveUrl("bukan link"), null);
  assert.equal(normalizeInvitationLiveUrl("javascript:alert(1)"), null);
});

test("groupRevisionsByCustomer groups per user and order with actionable sorting", () => {
  const grouped = groupRevisionsByCustomer([
    {
      id: "r1",
      order_id: "o-done",
      user_id: "u-budi",
      revision_number: 1,
      is_paid_extra: false,
      fee_amount: 0,
      status: "completed",
      created_at: "2027-01-01T10:00:00Z",
      updated_at: "2027-01-02T10:00:00Z",
      order_number: "WA-DONE",
      customer_name: "Budi",
      customer_phone: "081200000001",
      customer_email: "budi@test.id",
      order_status: "completed",
      live_url: "https://undangan.serah.in/budi",
      free_revisions_used: 1,
      paid_revisions_used: 0,
    },
    {
      id: "r2",
      order_id: "o-n1",
      user_id: "u-nadia",
      revision_number: 4,
      is_paid_extra: true,
      fee_amount: 25000,
      status: "requested",
      created_at: "2027-01-01T08:00:00Z",
      updated_at: "2027-01-01T08:00:00Z",
      order_number: "WA-NADIA-1",
      customer_name: "Nadia",
      customer_phone: "081200000002",
      customer_email: "nadia@test.id",
      order_status: "in_progress",
      live_url: "https://undangan.serah.in/nadia-1",
      free_revisions_used: 3,
      paid_revisions_used: 0,
    },
    {
      id: "r3",
      order_id: "o-n2",
      user_id: "u-nadia",
      revision_number: 1,
      is_paid_extra: false,
      fee_amount: 0,
      status: "completed",
      created_at: "2026-12-30T08:00:00Z",
      updated_at: "2026-12-31T08:00:00Z",
      order_number: "WA-NADIA-2",
      customer_name: "Nadia",
      customer_phone: "081200000002",
      customer_email: "nadia@test.id",
      order_status: "completed",
      live_url: "https://undangan.serah.in/nadia-2",
      free_revisions_used: 1,
      paid_revisions_used: 0,
    },
  ]);

  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].userId, "u-nadia");
  assert.equal(grouped[0].orderCount, 2);
  assert.equal(grouped[0].totalRevisions, 2);
  assert.equal(grouped[0].needsInvoiceCount, 1);
  assert.equal(grouped[0].completedCount, 1);
  assert.equal(grouped[0].actionableCount, 1);
  assert.equal(grouped[0].orders[0].orderId, "o-n1");
  assert.equal(grouped[1].userId, "u-budi");
  assert.equal(grouped[1].actionableCount, 0);
});

test("summarizeOrderRevisionFees and buildDashboardAudit sync paid revision revenue cleanly", () => {
  const feeSummary = summarizeOrderRevisionFees([
    { is_paid_extra: false, fee_amount: 0, status: "completed" },
    { is_paid_extra: true, fee_amount: 25000, status: "paid" },
    { is_paid_extra: true, fee_amount: 25000, status: "completed" },
    { is_paid_extra: true, fee_amount: 25000, status: "invoice_sent" },
    { is_paid_extra: true, fee_amount: 25000, status: "cancelled" },
  ]);
  assert.deepEqual(feeSummary, {
    paidFee: 50000,
    paidCount: 2,
    unpaidFee: 25000,
    unpaidCount: 1,
  });

  const now = new Date("2027-01-02T10:00:00.000Z");
  const audit = buildDashboardAudit(
    [
      {
        id: "ord-1",
        user_id: "u1",
        customer_email: "nadia@test.id",
        total: 350000,
        order_status: "completed",
        created_at: "2027-01-01T08:00:00.000Z",
        order_items: [{ quantity: 1, product_type_snapshot: "undangan_digital" }],
        payments: [{ payment_status: "paid_demo", amount: 350000 }],
      },
    ],
    1,
    now,
    [
      { amount: 25000, paidAt: "2027-01-02T08:00:00.000Z", orderStatus: "completed" },
      { amount: 25000, paidAt: "2027-01-02T09:00:00.000Z", orderStatus: "cancelled" },
    ]
  );
  const janBucket = audit.monthlyTrend.find((b) => b.key === "2027-01");
  assert.ok(janBucket);
  assert.equal(janBucket.paidRevenue, 375000);
});

test("buildOrdersSummaryMetrics ranks bestsellers per category and matches settled revenue", () => {
  const sample = [
    {
      orderStatus: "completed",
      digitalServiceStatus: "completed",
      seserahanServiceStatus: "completed",
      paymentStatus: "paid_demo",
      orderTotal: 1500000,
      revisionFee: 25000,
      items: [
        {
          product_name_snapshot: "Box Akrilik Sage",
          product_type_snapshot: "seserahan",
          quantity: 2,
          line_total: 1200000,
        },
        {
          product_name_snapshot: "Tema Zaitun",
          product_type_snapshot: "undangan_digital",
          quantity: 1,
          line_total: 300000,
        },
      ],
    },
    {
      orderStatus: "in_progress",
      digitalServiceStatus: "in_progress",
      seserahanServiceStatus: null,
      paymentStatus: "paid_manual",
      orderTotal: 600000,
      revisionFee: 0,
      items: [
        {
          product_name_snapshot: "Tema Zaitun",
          product_type_snapshot: "undangan_digital",
          quantity: 2,
          line_total: 600000,
        },
      ],
    },
    {
      orderStatus: "cancelled",
      digitalServiceStatus: "cancelled",
      seserahanServiceStatus: null,
      paymentStatus: "unpaid",
      orderTotal: 900000,
      revisionFee: 0,
      items: [
        {
          product_name_snapshot: "Tema Batal",
          product_type_snapshot: "undangan_digital",
          quantity: 10,
          line_total: 900000,
        },
      ],
    },
  ];

  const all = buildOrdersSummaryMetrics(sample, "");
  assert.equal(all.topProduct?.name, "Tema Zaitun");
  assert.equal(all.topProduct?.units, 3);
  assert.equal(all.topProduct?.orderCount, 2);
  assert.equal(all.inProgressCount, 1);
  assert.equal(all.completedCount, 1);
  assert.equal(all.cancelledCount, 1);
  assert.equal(all.completionRatePercent, 50);
  assert.equal(all.totalUnits, 5);
  assert.equal(all.digitalUnits, 3);
  assert.equal(all.seserahanUnits, 2);

  const seserahanOnly = buildOrdersSummaryMetrics(sample, "seserahan");
  assert.equal(seserahanOnly.topProduct?.name, "Box Akrilik Sage");
  assert.equal(seserahanOnly.topProduct?.units, 2);
  assert.equal(seserahanOnly.seserahanUnits, 2);
  assert.equal(seserahanOnly.digitalUnits, 0);
});

test("buildProductsSummaryMetrics and buildGallerySummaryMetrics compute real totals and empty defaults", () => {
  const emptyProducts = buildProductsSummaryMetrics([]);
  assert.deepEqual(emptyProducts, {
    totalProducts: 0,
    activeCount: 0,
    inactiveCount: 0,
    featuredCount: 0,
    digitalCount: 0,
    seserahanCount: 0,
    totalVariants: 0,
    totalImages: 0,
    minPrice: null,
    maxPrice: null,
  });

  const prodSummary = buildProductsSummaryMetrics([
    {
      product_type: "seserahan",
      base_price: 950000,
      cover_image: "/images/a.jpg",
      is_active: true,
      is_featured: true,
      variants: [{ id: "v1" }, { id: "v2" }],
      images: [{ id: "i1" }, { id: "i2" }, { id: "i3" }],
    },
    {
      product_type: "undangan_digital",
      base_price: 300000,
      cover_image: "/images/b.jpg",
      is_active: false,
      is_featured: false,
      variants: [{ id: "v3" }],
      images: [],
    },
  ]);
  assert.equal(prodSummary.totalProducts, 2);
  assert.equal(prodSummary.activeCount, 1);
  assert.equal(prodSummary.inactiveCount, 1);
  assert.equal(prodSummary.featuredCount, 1);
  assert.equal(prodSummary.seserahanCount, 1);
  assert.equal(prodSummary.digitalCount, 1);
  assert.equal(prodSummary.totalVariants, 3);
  assert.equal(prodSummary.totalImages, 4);
  assert.equal(prodSummary.minPrice, 300000);
  assert.equal(prodSummary.maxPrice, 950000);

  const emptyGallery = buildGallerySummaryMetrics([], 6);
  assert.equal(emptyGallery.totalItems, 0);
  assert.equal(emptyGallery.linkedFilterCount, 0);
  assert.equal(emptyGallery.totalFiltersCount, 6);

  const galSummary = buildGallerySummaryMetrics(
    [
      { category: "seserahan", filterKey: "akrilik", isActive: true },
      { category: "seserahan", filterKey: "akrilik", isActive: false },
      { category: "undangan_digital", filterKey: "editorial", isActive: true },
      { category: "undangan_digital", filterKey: "", isActive: true },
    ],
    8
  );
  assert.equal(galSummary.totalItems, 4);
  assert.equal(galSummary.activeCount, 3);
  assert.equal(galSummary.hiddenCount, 1);
  assert.equal(galSummary.seserahanCount, 2);
  assert.equal(galSummary.digitalCount, 2);
  assert.equal(galSummary.linkedFilterCount, 2);
  assert.equal(galSummary.totalFiltersCount, 8);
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

test("catalogFilters map gallery specs and product sub-filters accurately across categories", () => {
  assert.ok(getCatalogFiltersForCategory("seserahan").every((o) => o.category === "seserahan"));
  assert.ok(
    getCatalogFiltersForCategory("undangan-digital").every((o) => o.category === "undangan_digital")
  );
  assert.equal(resolveCatalogFilter("seserahan", "akrilik")?.label, "Box Akrilik");
  assert.equal(resolveCatalogFilter("undangan-digital", "akrilik"), null);
  assert.equal(resolveCatalogFilter("semua", "editorial")?.category, "undangan_digital");

  const acrylicProduct = {
    product_type: "seserahan" as const,
    name: "Paket Seserahan Ivory Akrilik",
    slug: "paket-seserahan-ivory-akrilik",
    short_description: "Box akrilik bening beralas kayu oak terang.",
    description: "Menggunakan akrilik ketebalan 3mm dan alas kayu natural.",
  };
  assert.equal(matchesCatalogFilter(acrylicProduct, "akrilik"), true);
  assert.equal(matchesCatalogFilter(acrylicProduct, "kayu"), true);
  assert.equal(matchesCatalogFilter(acrylicProduct, "editorial"), false);
  assert.deepEqual(
    getMatchingCatalogFilters(acrylicProduct).map((o) => o.key),
    ["akrilik", "kayu"]
  );

  const cottonInvite = {
    product_type: "undangan_digital" as const,
    name: "Tema Kertas Cotton Minimal",
    slug: "tema-kertas-cotton-minimal",
    short_description: "Nuansa putih kertas hangat.",
    description: "Undangan digital editorial ringan.",
  };
  assert.equal(matchesCatalogFilter(cottonInvite, "minimalis"), true);
  assert.equal(matchesCatalogFilter(cottonInvite, "editorial"), true);
  assert.equal(matchesCatalogFilter(cottonInvite, "kayu"), false);

  assert.equal(
    buildFilteredCatalogHref("seserahan", "akrilik"),
    "/produk?kategori=seserahan&filter=akrilik"
  );
  assert.equal(
    buildFilteredCatalogHref("undangan_digital", "akrilik"),
    "/produk?kategori=undangan-digital"
  );
  assert.equal(buildGalleryCtaLabel("seserahan", "akrilik"), "Lihat Produk Sesuai Filter");
  assert.equal(buildGalleryCtaLabel("seserahan", ""), "Lihat Koleksi Seserahan");
  assert.equal(buildGalleryCtaLabel("undangan_digital", ""), "Lihat Koleksi Undangan");
  assert.equal(
    parseGalleryFilterFromHref("/produk?kategori=seserahan&filter=kayu", "seserahan"),
    "kayu"
  );
  assert.equal(
    parseGalleryFilterFromHref("/produk?kategori=seserahan&filter=kayu", "undangan_digital"),
    ""
  );

  const serialized = serializeGallerySpecs({
    materials: "Akrilik bening 3mm",
    tools: "Box tutup penuh, pin kain",
    extraNote: "Cocok untuk akad siang.",
  });
  assert.deepEqual(parseGallerySpecs(serialized), {
    materials: "Akrilik bening 3mm",
    tools: "Box tutup penuh, pin kain",
    extraNote: "Cocok untuk akad siang.",
  });
  assert.deepEqual(
    parseGallerySpecs("Catatan lama polos", {
      materials: "Akrilik bawaan",
      tools: "Pin bawaan",
    }),
    {
      materials: "Akrilik bawaan",
      tools: "Pin bawaan",
      extraNote: "Catatan lama polos",
    }
  );

  for (const item of STUDIO_GALLERY_ITEMS) {
    assert.ok(item.materials.trim().length > 0, `${item.id} missing materials`);
    assert.ok(item.tools.trim().length > 0, `${item.id} missing tools`);
    assert.ok(
      resolveCatalogFilter(item.category, item.filterKey),
      `${item.id} has invalid filterKey ${item.filterKey}`
    );
    assert.ok(
      item.ctaHref.includes(`filter=${item.filterKey}`),
      `${item.id} ctaHref missing filter param`
    );
  }

  assert.ok(
    filterGalleryItems("seserahan", STUDIO_GALLERY_ITEMS, "kayu").every(
      (it) => it.category === "seserahan" && it.filterKey === "kayu"
    )
  );

  // Structured specs: clearing Lainnya must not resurrect fallback.extraNote.
  assert.equal(hasStructuredGallerySpecs(serialized), true);
  assert.equal(hasStructuredGallerySpecs("Catatan lama polos"), false);
  const withoutExtra = serializeGallerySpecs({
    materials: "Akrilik bening",
    tools: "Pin kain",
    extraNote: "",
  });
  assert.deepEqual(
    parseGallerySpecs(withoutExtra, {
      materials: "Fallback bahan",
      tools: "Fallback alat",
      extraNote: "Fallback lainnya",
    }),
    {
      materials: "Akrilik bening",
      tools: "Pin kain",
      extraNote: "",
    }
  );

  // Explicit product filter tags override keyword heuristics cleanly.
  const taggedDesc = serializeProductDescription(
    "Box akrilik bening elegan.",
    "seserahan",
    ["ibadah", "kayu", "editorial"] // editorial is invalid for seserahan -> stripped
  );
  assert.deepEqual(parseProductDescription(taggedDesc), {
    cleanDescription: "Box akrilik bening elegan.",
    explicitFilterKeys: ["ibadah", "kayu"],
  });
  const explicitProduct = {
    product_type: "seserahan" as const,
    name: "Paket Akrilik",
    slug: "paket-akrilik",
    short_description: "Akrilik bening",
    description: taggedDesc,
  };
  assert.equal(matchesCatalogFilter(explicitProduct, "akrilik"), false);
  assert.equal(matchesCatalogFilter(explicitProduct, "ibadah"), true);
  assert.equal(matchesCatalogFilter(explicitProduct, "kayu"), true);
  assert.deepEqual(
    getMatchingCatalogFilters(explicitProduct).map((o) => o.key),
    ["kayu", "ibadah"]
  );

  // Dynamic filter rows stored in categories table via flt-* slugs.
  assert.equal(isMainCategorySlug("seserahan"), true);
  assert.equal(isMainCategorySlug("undangan-digital"), true);
  assert.equal(isMainCategorySlug("flt-seserahan-rotan"), false);
  assert.equal(isMainCategorySlug("flt-meta-init"), false);
  assert.equal(buildFilterCategorySlug("seserahan", "rotan"), "flt-seserahan-rotan");
  assert.equal(buildFilterCategorySlug("undangan_digital", "jawa"), "flt-undangan-jawa");
  assert.equal(parseFilterCategoryRow({ id: "1", slug: "seserahan", name: "Seserahan" }), null);
  assert.equal(parseFilterCategoryRow({ id: "2", slug: "flt-meta-init", name: "Init" }), null);

  const customRow = parseFilterCategoryRow({
    id: "uuid-rotan",
    slug: "flt-seserahan-rotan",
    name: "Box Rotan",
    description: "rotan, anyaman",
    sort_order: 10,
  });
  assert.ok(customRow);
  assert.equal(customRow.category, "seserahan");
  assert.equal(customRow.key, "rotan");
  assert.deepEqual(customRow.keywords, ["rotan", "anyaman"]);

  const dynamicList = [customRow];
  assert.equal(
    buildFilteredCatalogHref("seserahan", "rotan", dynamicList),
    "/produk?kategori=seserahan&filter=rotan"
  );
  // Deleted filter gracefully falls back to base category URL.
  assert.equal(
    buildFilteredCatalogHref("seserahan", "akrilik", dynamicList),
    "/produk?kategori=seserahan"
  );
  assert.equal(
    matchesCatalogFilter(
      {
        product_type: "seserahan",
        name: "Hantaran Anyaman",
        description: "Set keranjang rotan natural.",
      },
      "rotan",
      dynamicList
    ),
    true
  );
});

test("revenueSharing distributes evenly, preserves integer Rupiah sum, and handles inactive items", () => {
  for (const count of [1, 2, 3, 5, 6, 7, 11]) {
    const percents = distributeEvenPercents(count);
    assert.equal(percents.length, count);
    const total = Math.round(percents.reduce((sum, p) => sum + p, 0) * 100);
    assert.equal(total, 10000);
  }
  assert.deepEqual(distributeEvenPercents(3), [33.34, 33.33, 33.33]);

  const costs = [
    { id: "c1", name: "Bahan", amountType: "percent" as const, percent: 10, fixedAmount: 0, note: "", isActive: true, sortOrder: 1 },
    { id: "c2", name: "Transport", amountType: "percent" as const, percent: 5, fixedAmount: 0, note: "", isActive: true, sortOrder: 2 },
    { id: "c3", name: "Hosting", amountType: "percent" as const, percent: 5, fixedAmount: 0, note: "", isActive: true, sortOrder: 3 },
    { id: "c4", name: "Arsip", amountType: "percent" as const, percent: 10, fixedAmount: 0, note: "", isActive: false, sortOrder: 4 },
  ];

  const even7 = distributeEvenPercents(7);
  const partners7 = even7.map((sharePercent, idx) => ({
    id: `p${idx + 1}`,
    name: `Partner ${idx + 1}`,
    role: idx === 0 ? ("pengelola" as const) : ("investor" as const),
    sharePercent,
    performanceBonus: 0,
    initialCapital: 0,
    payoutMethod: idx === 0 ? "BCA" : "GoPay",
    payoutAccountNumber: `0812000${idx}`,
    payoutAccountName: `Partner ${idx + 1}`,
    note: "",
    isActive: true,
    sortOrder: idx + 1,
  }));
  partners7.push({
    id: "p-off",
    name: "Partner Nonaktif",
    role: "investor",
    sharePercent: 25,
    performanceBonus: 500_000,
    initialCapital: 2_000_000,
    payoutMethod: "",
    payoutAccountNumber: "",
    payoutAccountName: "",
    note: "",
    isActive: false,
    sortOrder: 99,
  });

  const dist = buildRevenueDistribution(10_000_000, costs, partners7);
  assert.equal(dist.totalOperationalPercent, 20);
  assert.equal(dist.totalOperationalAmount, 2_000_000);
  assert.equal(dist.netProfit, 8_000_000);
  assert.equal(dist.inactiveCostCount, 1);
  assert.equal(dist.inactivePartnerCount, 1);
  assert.equal(dist.partnerBreakdown.length, 7);
  assert.equal(dist.totalPartnerPercent, 100);
  assert.equal(dist.totalDistributedAmount, 8_000_000);
  assert.equal(dist.unallocatedAmount, 0);
  assert.equal(
    dist.partnerBreakdown.reduce((sum, p) => sum + p.amount, 0),
    8_000_000
  );

  // Partial allocation leaves exact remaining balance in cash reserve.
  const partial = buildRevenueDistribution(
    10_000_000,
    costs,
    [
      {
        id: "a",
        name: "A",
        role: "pengelola",
        sharePercent: 40,
        performanceBonus: 0,
        initialCapital: 0,
        payoutMethod: "BCA",
        payoutAccountNumber: "123",
        payoutAccountName: "A",
        note: "",
        isActive: true,
        sortOrder: 1,
      },
      {
        id: "b",
        name: "B",
        role: "investor",
        sharePercent: 30,
        performanceBonus: 0,
        initialCapital: 0,
        payoutMethod: "",
        payoutAccountNumber: "",
        payoutAccountName: "",
        note: "",
        isActive: true,
        sortOrder: 2,
      },
    ]
  );
  assert.equal(partial.netProfit, 8_000_000);
  assert.equal(partial.totalPartnerPercent, 70);
  assert.equal(partial.totalDistributedAmount, 5_600_000);
  assert.equal(partial.unallocatedPercent, 30);
  assert.equal(partial.unallocatedAmount, 2_400_000);

  assert.equal(formatPercentId(20), "20%");
  assert.equal(formatPercentId(14.29), "14,29%");
  assert.equal(formatPercentId(12.5), "12,5%");
  assert.equal(
    formatPayoutDestination({
      payoutMethod: "BCA",
      payoutAccountNumber: "1234567890",
      payoutAccountName: "Budi",
    }),
    "BCA · 1234567890 (a.n. Budi)"
  );
  assert.equal(
    formatPayoutDestination({
      payoutMethod: "",
      payoutAccountNumber: "",
      payoutAccountName: "",
    }),
    "Belum diisi"
  );

  // Over-100% percents scale proportionally so allocations never exceed total, and NaN is ignored.
  const scaled = buildRevenueDistribution(
    1_000_000,
    [
      { id: "c1", name: "A", amountType: "percent" as const, percent: 60, fixedAmount: 0, note: "", isActive: true, sortOrder: 1 },
      { id: "c2", name: "B", amountType: "percent" as const, percent: 60, fixedAmount: 0, note: "", isActive: true, sortOrder: 2 },
    ],
    [
      {
        id: "p1",
        name: "X",
        role: "partner",
        sharePercent: 60,
        performanceBonus: 0,
        initialCapital: 0,
        payoutMethod: "",
        payoutAccountNumber: "",
        payoutAccountName: "",
        note: "",
        isActive: true,
        sortOrder: 1,
      },
      {
        id: "p2",
        name: "Y",
        role: "partner",
        sharePercent: 60,
        performanceBonus: 0,
        initialCapital: 0,
        payoutMethod: "",
        payoutAccountNumber: "",
        payoutAccountName: "",
        note: "",
        isActive: true,
        sortOrder: 2,
      },
      {
        id: "p3",
        name: "Z",
        role: "partner",
        sharePercent: Number.NaN,
        performanceBonus: 0,
        initialCapital: 0,
        payoutMethod: "",
        payoutAccountNumber: "",
        payoutAccountName: "",
        note: "",
        isActive: true,
        sortOrder: 3,
      },
    ]
  );
  assert.equal(scaled.totalOperationalAmount, 1_000_000);
  assert.equal(scaled.netProfit, 0);
  assert.equal(Number.isNaN(scaled.totalPartnerPercent), false);

  const oddTiny = buildRevenueDistribution(
    3,
    [],
    distributeEvenPercents(2).map((sharePercent, idx) => ({
      id: `o${idx}`,
      name: `O${idx}`,
      role: "partner" as const,
      sharePercent,
      performanceBonus: 0,
      initialCapital: 0,
      payoutMethod: "",
      payoutAccountNumber: "",
      payoutAccountName: "",
      note: "",
      isActive: true,
      sortOrder: idx,
    }))
  );
  assert.equal(
    oddTiny.partnerBreakdown.reduce((s, p) => s + p.amount, 0),
    3
  );

  // Cross-category duplicate filter key resolves within its requested category.
  const crossCategoryFilters = [
    {
      category: "undangan_digital" as const,
      key: "minimalis",
      label: "Minimalis Cotton",
      keywords: ["minimalis"],
    },
    {
      category: "seserahan" as const,
      key: "minimalis",
      label: "Seserahan Minimalis",
      keywords: ["minimalis"],
    },
  ];
  assert.equal(
    resolveCatalogFilter("seserahan", "minimalis", crossCategoryFilters)?.label,
    "Seserahan Minimalis"
  );
  assert.equal(
    resolveCatalogFilter("undangan_digital", "minimalis", crossCategoryFilters)?.label,
    "Minimalis Cotton"
  );

  // Mixed percent + fixed operational costs, deficit protection, and bidirectional % <-> Rp helpers.
  const mixed = buildRevenueDistribution(
    10_000_000,
    [
      { id: "m1", name: "Bahan %", amountType: "percent", percent: 15, fixedAmount: 0, note: "", isActive: true, sortOrder: 1 },
      { id: "m2", name: "Sewa Gudang", amountType: "fixed", percent: 0, fixedAmount: 500_000, note: "", isActive: true, sortOrder: 2 },
    ],
    partners7.filter((p) => p.isActive)
  );
  assert.equal(mixed.totalPercentCostPercent, 15);
  assert.equal(mixed.totalFixedCostAmount, 500_000);
  assert.equal(mixed.totalOperationalAmount, 2_000_000);
  assert.equal(mixed.effectiveOperationalPercent, 20);
  assert.equal(mixed.netProfit, 8_000_000);
  assert.equal(mixed.deficitAmount, 0);
  assert.equal(mixed.partnerBreakdown.reduce((s, p) => s + p.amount, 0), 8_000_000);

  const deficit = buildRevenueDistribution(
    200_000,
    [{ id: "f1", name: "Operasional Tetap", amountType: "fixed", percent: 0, fixedAmount: 500_000, note: "", isActive: true, sortOrder: 1 }],
    partners7.filter((p) => p.isActive)
  );
  assert.equal(deficit.netProfit, 0);
  assert.equal(deficit.deficitAmount, 300_000);
  assert.equal(deficit.totalDistributedAmount, 0);

  const zeroGross = buildRevenueDistribution(
    0,
    [{ id: "f1", name: "Operasional Tetap", amountType: "fixed", percent: 0, fixedAmount: 350_000, note: "", isActive: true, sortOrder: 1 }],
    partners7.filter((p) => p.isActive)
  );
  assert.equal(zeroGross.effectiveOperationalPercent, 0);
  assert.equal(zeroGross.deficitAmount, 350_000);
  assert.equal(zeroGross.netProfit, 0);

  assert.equal(percentToAmount(25, 8_000_000), 2_000_000);
  assert.equal(amountToPercent(2_000_000, 8_000_000), 25);
  assert.equal(amountToPercent(500_000, 0), 0);
  assert.equal(amountToPercent(9_900_000, 10_000_000, 95), 95);
});

test("Skema A separates performance bonus from share percent and formats thousands", () => {
  assert.equal(formatRibuanInput(""), "");
  assert.equal(formatRibuanInput("0"), "0");
  assert.equal(formatRibuanInput("000"), "0");
  assert.equal(formatRibuanInput("0500"), "500");
  assert.equal(formatRibuanInput("500"), "500");
  assert.equal(formatRibuanInput("1000"), "1.000");
  assert.equal(formatRibuanInput("500000"), "500.000");
  assert.equal(formatRibuanInput("1500000"), "1.500.000");
  assert.equal(formatRibuanInput("Rp 2.750.000"), "2.750.000");
  assert.equal(formatRibuanInput(0), "0");
  assert.equal(formatRibuanInput(1_500_000), "1.500.000");

  assert.equal(parseRibuanInput(""), null);
  assert.equal(parseRibuanInput("0"), 0);
  assert.equal(parseRibuanInput("1.500.000"), 1_500_000);
  assert.equal(parseRibuanInput("Rp 2.750.000"), 2_750_000);

  const costs = [
    { id: "c1", name: "Operasional", amountType: "percent" as const, percent: 20, fixedAmount: 0, note: "", isActive: true, sortOrder: 1 },
  ];

  // Mixed Skema A: investor (% only), active manager (% + bonus), worker (bonus only), inactive (ignored).
  const mixed = buildRevenueDistribution(10_000_000, costs, [
    {
      id: "inv",
      name: "Investor",
      role: "investor",
      sharePercent: 50,
      performanceBonus: 0,
      initialCapital: 10_000_000,
      payoutMethod: "BCA",
      payoutAccountNumber: "111",
      payoutAccountName: "Investor",
      note: "",
      isActive: true,
      sortOrder: 1,
    },
    {
      id: "mgr",
      name: "Pengelola",
      role: "pengelola",
      sharePercent: 50,
      performanceBonus: 1_500_000,
      initialCapital: 5_000_000,
      payoutMethod: "BRI",
      payoutAccountNumber: "222",
      payoutAccountName: "Pengelola",
      note: "",
      isActive: true,
      sortOrder: 2,
    },
    {
      id: "wrk",
      name: "Tim Hias",
      role: "partner",
      sharePercent: 0,
      performanceBonus: 500_000,
      initialCapital: 0,
      payoutMethod: "GoPay",
      payoutAccountNumber: "0812",
      payoutAccountName: "Tim Hias",
      note: "",
      isActive: true,
      sortOrder: 3,
    },
    {
      id: "off",
      name: "Nonaktif",
      role: "partner",
      sharePercent: 10,
      performanceBonus: 999_000,
      initialCapital: 7_000_000,
      payoutMethod: "",
      payoutAccountNumber: "",
      payoutAccountName: "",
      note: "",
      isActive: false,
      sortOrder: 4,
    },
  ]);

  assert.equal(mixed.netProfit, 8_000_000);
  assert.equal(mixed.totalInitialCapital, 15_000_000);
  assert.equal(mixed.totalPerformanceBonus, 2_000_000);
  assert.equal(mixed.distributableProfit, 6_000_000);
  assert.equal(mixed.performanceDeficitAmount, 0);
  assert.equal(mixed.partnerBreakdown.find((p) => p.id === "inv")?.capitalRatioPercent, 66.67);
  assert.equal(mixed.partnerBreakdown.find((p) => p.id === "mgr")?.capitalRatioPercent, 33.33);
  assert.equal(mixed.partnerBreakdown.find((p) => p.id === "inv")?.shareAmount, 3_000_000);
  assert.equal(mixed.partnerBreakdown.find((p) => p.id === "inv")?.amount, 3_000_000);
  assert.equal(mixed.partnerBreakdown.find((p) => p.id === "mgr")?.shareAmount, 3_000_000);
  assert.equal(mixed.partnerBreakdown.find((p) => p.id === "mgr")?.amount, 4_500_000);
  assert.equal(mixed.partnerBreakdown.find((p) => p.id === "wrk")?.shareAmount, 0);
  assert.equal(mixed.partnerBreakdown.find((p) => p.id === "wrk")?.amount, 500_000);
  assert.equal(mixed.totalDistributedAmount, 8_000_000);
  assert.equal(mixed.unallocatedAmount, 0);

  // Partial percent allocation (< 100%) with bonus keeps exact Rp0 drift.
  const partialBonus = buildRevenueDistribution(10_000_000, costs, [
    {
      id: "p1",
      name: "Pengelola",
      role: "pengelola",
      sharePercent: 60,
      performanceBonus: 1_000_000,
      initialCapital: 0,
      payoutMethod: "",
      payoutAccountNumber: "",
      payoutAccountName: "",
      note: "",
      isActive: true,
      sortOrder: 1,
    },
  ]);
  assert.equal(partialBonus.distributableProfit, 7_000_000);
  assert.equal(partialBonus.totalShareDistributedAmount, 4_200_000);
  assert.equal(partialBonus.unallocatedAmount, 2_800_000);
  assert.equal(partialBonus.totalDistributedAmount + partialBonus.unallocatedAmount, partialBonus.netProfit);

  // Deficit when total bonus gaji exceeds net profit.
  const bonusDeficit = buildRevenueDistribution(1_000_000, costs, [
    {
      id: "p1",
      name: "Tim A",
      role: "pengelola",
      sharePercent: 100,
      performanceBonus: 1_200_000,
      initialCapital: 0,
      payoutMethod: "",
      payoutAccountNumber: "",
      payoutAccountName: "",
      note: "",
      isActive: true,
      sortOrder: 1,
    },
  ]);
  assert.equal(bonusDeficit.netProfit, 800_000);
  assert.equal(bonusDeficit.distributableProfit, 0);
  assert.equal(bonusDeficit.performanceDeficitAmount, 400_000);
  assert.equal(bonusDeficit.partnerBreakdown[0]?.shareAmount, 0);
  assert.equal(bonusDeficit.partnerBreakdown[0]?.amount, 1_200_000);
  assert.equal(bonusDeficit.unallocatedAmount, 0);
});

test("distributePercentsByCapital, selectEvenShareTargetIds, and cumulative ROI payouts", () => {
  assert.deepEqual(distributePercentsByCapital([10_000_000, 6_000_000, 4_000_000]), [50, 30, 20]);
  assert.deepEqual(distributePercentsByCapital([5_000_000, 5_000_000, 5_000_000]), [33.34, 33.33, 33.33]);
  assert.deepEqual(distributePercentsByCapital([10_000_000, 0, 10_000_000]), [50, 0, 50]);
  assert.deepEqual(distributePercentsByCapital([0, 0]), [0, 0]);

  assert.deepEqual(
    selectEvenShareTargetIds([
      { id: "inv1", isActive: true, sharePercent: 50, initialCapital: 10_000_000, performanceBonus: 0 },
      { id: "inv2", isActive: true, sharePercent: 50, initialCapital: 0, performanceBonus: 0 },
      { id: "staff", isActive: true, sharePercent: 0, initialCapital: 0, performanceBonus: 500_000 },
      { id: "off", isActive: false, sharePercent: 20, initialCapital: 5_000_000, performanceBonus: 0 },
    ]),
    ["inv1", "inv2"]
  );
  // Fallback to all active if everyone is bonus-only.
  assert.deepEqual(
    selectEvenShareTargetIds([
      { id: "s1", isActive: true, sharePercent: 0, initialCapital: 0, performanceBonus: 500_000 },
      { id: "s2", isActive: true, sharePercent: 0, initialCapital: 0, performanceBonus: 300_000 },
    ]),
    ["s1", "s2"]
  );

  const cumulative = computePartnerCumulativePayouts([
    {
      id: "b1",
      periodKey: "bulan",
      periodLabel: "Januari 2027",
      startDate: "",
      endDate: "",
      grossRevenue: 10_000_000,
      operationalAmount: 2_000_000,
      netProfit: 8_000_000,
      totalBonus: 0,
      distributableProfit: 8_000_000,
      totalDistributed: 8_000_000,
      unallocatedAmount: 0,
      note: "",
      createdAt: "2027-01-31T00:00:00Z",
      items: [
        {
          id: "i1",
          batchId: "b1",
          partnerId: "inv1",
          partnerName: "A",
          partnerRole: "investor",
          initialCapital: 10_000_000,
          capitalRatioPercent: 50,
          bonusAmount: 0,
          sharePercent: 50,
          shareAmount: 4_000_000,
          totalAmount: 4_000_000,
          payoutDestination: "BCA",
          transferStatus: "paid",
          paidAt: "2027-02-01T00:00:00Z",
        },
        {
          id: "i2",
          batchId: "b1",
          partnerId: "inv1",
          partnerName: "A",
          partnerRole: "investor",
          initialCapital: 10_000_000,
          capitalRatioPercent: 50,
          bonusAmount: 0,
          sharePercent: 50,
          shareAmount: 2_000_000,
          totalAmount: 2_000_000,
          payoutDestination: "BCA",
          transferStatus: "pending",
          paidAt: null,
        },
      ],
    },
  ]);
  assert.deepEqual(cumulative, { inv1: 4_000_000 });
});
