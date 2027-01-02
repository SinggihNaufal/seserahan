"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from "lucide-react";
import { saveProductAction, type AdminActionState } from "@/app/admin/actions";
import { CatalogFilterManager } from "@/components/admin/CatalogFilterManager";
import { InvitationPreviewCard } from "@/components/catalog/InvitationPreviewCard";
import {
  getCatalogFiltersForCategory,
  getMatchingCatalogFilters,
  parseProductDescription,
  resolveCatalogFilter,
  type ManagedCatalogFilter,
} from "@/lib/domain/catalogFilters";
import {
  DEFAULT_DIGITAL_TERMS,
  DEFAULT_RENTAL_TERMS,
  formatRupiah,
  MAX_PRODUCT_IMAGES,
  normalizeProductImages,
} from "@/lib/domain/orders";
import type { Category, ProductType, ProductWithRelations } from "@/types/database";

const initialState: AdminActionState = { status: "idle" };

const STUDIO_PRESET_IMAGES = [
  { url: "/images/hero-sunlit-arch.jpg", label: "Jendela Lengkung" },
  { url: "/images/feature-bridal-meadow.jpg", label: "Taman Lili" },
  { url: "/images/prod-seserahan-acrylic.jpg", label: "Akrilik Sage" },
  { url: "/images/prod-seserahan-wood.jpg", label: "Nampan Kayu" },
  { url: "/images/hero-seserahan.jpg", label: "Box Oak Ivory" },
  { url: "/images/cat-seserahan.jpg", label: "Tiga Box Linen" },
  { url: "/images/hero-detail.jpg", label: "Detail Cotton" },
  { url: "/images/cat-undangan.jpg", label: "Mockup Digital" },
];

interface VariantDraft {
  id?: string;
  name: string;
  description: string;
  price: string;
  isActive: boolean;
}

export function ProductForm({
  categories,
  catalogFilters,
  product,
  defaultProductType = "seserahan",
}: {
  categories: Category[];
  catalogFilters: ManagedCatalogFilter[];
  product?: ProductWithRelations;
  defaultProductType?: ProductType;
}) {
  const initialType: ProductType = product?.product_type ?? defaultProductType;
  const matchingCategory = categories.find((c) =>
    initialType === "undangan_digital" ? c.slug.includes("undangan") : c.slug.includes("seserahan")
  );
  const [state, formAction, pending] = useActionState(saveProductAction, initialState);
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [productType, setProductType] = useState<ProductType>(initialType);
  const [categoryId, setCategoryId] = useState(
    product?.category_id || matchingCategory?.id || categories[0]?.id || ""
  );
  const [isActive, setIsActive] = useState(product ? product.is_active : true);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [basePrice, setBasePrice] = useState(String(product?.base_price ?? (initialType === "undangan_digital" ? 299000 : 1500000)));
  const [galleryUrls, setGalleryUrls] = useState<string[]>(() => {
    const existing =
      product?.images && product.images.length > 0
        ? product.images.map((img) => img.image_url)
        : product?.cover_image
          ? [product.cover_image]
          : [
              initialType === "undangan_digital"
                ? "/images/cat-undangan.jpg"
                : "/images/prod-seserahan-acrylic.jpg",
            ];
    return normalizeProductImages(existing, MAX_PRODUCT_IMAGES);
  });
  const [urlDraft, setUrlDraft] = useState("");
  const [previewUrl, setPreviewUrl] = useState(product?.preview_url ?? "");
  const [shortDescription, setShortDescription] = useState(product?.short_description ?? "");
  const initialParsedDesc = parseProductDescription(product?.description);
  const [description, setDescription] = useState(initialParsedDesc.cleanDescription);
  const [selectedFilters, setSelectedFilters] = useState<string[]>(() => {
    if (initialParsedDesc.explicitFilterKeys !== null) {
      return initialParsedDesc.explicitFilterKeys;
    }
    return product
      ? getMatchingCatalogFilters(product, catalogFilters).map((opt) => opt.key)
      : [];
  });
  const [isFeatured, setIsFeatured] = useState(product?.is_featured ?? false);
  const [termsConditions, setTermsConditions] = useState(
    product?.terms_conditions && product.terms_conditions.trim().length > 0
      ? product.terms_conditions
      : initialType === "undangan_digital"
        ? DEFAULT_DIGITAL_TERMS
        : DEFAULT_RENTAL_TERMS
  );
  const [variants, setVariants] = useState<VariantDraft[]>(
    product?.variants?.map((v) => ({
      id: v.id,
      name: v.name,
      description: v.description,
      price: String(v.price),
      isActive: v.is_active,
    })) ?? []
  );

  const primaryImage = galleryUrls[0] || "";
  const remainingSlots = Math.max(0, MAX_PRODUCT_IMAGES - galleryUrls.length);
  const isInvitation = productType === "undangan_digital";
  const categoryFilterOptions = getCatalogFiltersForCategory(productType, catalogFilters);

  function toggleFilterTag(key: string) {
    setSelectedFilters((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  }

  function addGalleryUrl(raw: string): boolean {
    const clean = raw.trim();
    if (!clean) return false;
    if (!((clean.startsWith("/") && !clean.startsWith("//")) || /^https?:\/\//i.test(clean))) {
      setUrlError("URL gambar harus diawali / atau https://.");
      return false;
    }
    setUrlError(null);
    setGalleryUrls((prev) => {
      if (prev.includes(clean) || prev.length >= MAX_PRODUCT_IMAGES) return prev;
      return [...prev, clean];
    });
    return true;
  }

  function togglePresetImage(url: string) {
    setGalleryUrls((prev) => {
      if (prev.includes(url)) {
        return prev.filter((item) => item !== url);
      }
      if (prev.length >= MAX_PRODUCT_IMAGES) return prev;
      return [...prev, url];
    });
  }

  function moveGalleryImage(index: number, delta: -1 | 1) {
    setGalleryUrls((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  }

  function removeGalleryImage(index: number) {
    setGalleryUrls((prev) => prev.filter((_, i) => i !== index));
  }

  function applyDefaultTerms() {
    setTermsConditions(isInvitation ? DEFAULT_DIGITAL_TERMS : DEFAULT_RENTAL_TERMS);
  }

  function addVariant() {
    setVariants((prev) => [
      ...prev,
      { name: "", description: "", price: basePrice || "0", isActive: true },
    ]);
  }

  function updateVariant(index: number, patch: Partial<VariantDraft>) {
    setVariants((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  }

  function removeVariant(index: number) {
    setVariants((prev) => prev.filter((_, i) => i !== index));
  }

  const variantsPayload = JSON.stringify(
    variants
      .filter((v) => v.name.trim().length > 0)
      .map((v) => ({
        ...(v.id ? { id: v.id } : {}),
        name: v.name.trim(),
        description: v.description.trim(),
        price: Number(v.price || 0),
        isActive: v.isActive,
      }))
  );

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1.45fr_0.55fr] xl:items-start">
      <form
        action={formAction}
        className="space-y-6 rounded-[18px] border border-border bg-paper p-5 sm:p-7"
      >
        {product?.id ? <input type="hidden" name="id" value={product.id} /> : null}
        <input type="hidden" name="variantsJson" value={variantsPayload} />
        <input type="hidden" name="galleryImagesJson" value={JSON.stringify(galleryUrls)} />
        <input type="hidden" name="coverImage" value={primaryImage} />
        <input type="hidden" name="filterTagsJson" value={JSON.stringify(selectedFilters)} />

        {state.status === "error" && state.message ? (
          <div
            role="alert"
            className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
          >
            {state.message}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prod-name" className="mb-1.5 block text-sm font-medium text-charcoal">
              Nama produk
            </label>
            <input
              id="prod-name"
              name="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Paket Seserahan Linen Ivory"
              className="form-field"
              required
            />
          </div>

          <div>
            <label htmlFor="prod-slug" className="mb-1.5 block text-sm font-medium text-charcoal">
              Slug URL <span className="font-normal text-muted">(opsional, otomatis)</span>
            </label>
            <input
              id="prod-slug"
              name="slug"
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="paket-seserahan-linen-ivory"
              className="form-field"
            />
          </div>

          <div>
            <label htmlFor="prod-cat" className="mb-1.5 block text-sm font-medium text-charcoal">
              Kategori
            </label>
            <select
              id="prod-cat"
              name="categoryId"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="form-field"
              required
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="prod-type" className="mb-1.5 block text-sm font-medium text-charcoal">
              Jenis produk
            </label>
            <select
              id="prod-type"
              name="productType"
              value={productType}
              onChange={(e) => {
                const nextType = e.target.value as ProductType;
                setProductType(nextType);
                setSelectedFilters((prev) =>
                  prev.filter(
                    (key) => resolveCatalogFilter(nextType, key, catalogFilters) !== null
                  )
                );
                const nextCat = categories.find((c) =>
                  nextType === "undangan_digital"
                    ? c.slug.includes("undangan")
                    : c.slug.includes("seserahan")
                );
                if (nextCat) setCategoryId(nextCat.id);
                if (termsConditions === DEFAULT_RENTAL_TERMS && nextType === "undangan_digital") {
                  setTermsConditions(DEFAULT_DIGITAL_TERMS);
                } else if (termsConditions === DEFAULT_DIGITAL_TERMS && nextType === "seserahan") {
                  setTermsConditions(DEFAULT_RENTAL_TERMS);
                }
                if (
                  galleryUrls.length === 1 &&
                  galleryUrls[0] === "/images/prod-seserahan-acrylic.jpg" &&
                  nextType === "undangan_digital"
                ) {
                  setGalleryUrls(["/images/cat-undangan.jpg"]);
                } else if (
                  galleryUrls.length === 1 &&
                  galleryUrls[0] === "/images/cat-undangan.jpg" &&
                  nextType === "seserahan"
                ) {
                  setGalleryUrls(["/images/prod-seserahan-acrylic.jpg"]);
                }
              }}
              className="form-field"
              required
            >
              <option value="seserahan">Seserahan (Khusus Sewa)</option>
              <option value="undangan_digital">Undangan Digital (Hosting 1 Thn)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="prod-price" className="mb-1.5 block text-sm font-medium text-charcoal">
              {isInvitation ? "Harga dasar (Rp)" : "Harga sewa dasar (Rp)"}
            </label>
            <input
              id="prod-price"
              name="basePrice"
              type="number"
              inputMode="numeric"
              min={0}
              step="1000"
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              className="form-field"
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="prod-preview-url" className="mb-1.5 block text-sm font-medium text-charcoal">
            Tautan undangan digital {isInvitation ? "" : "(khusus undangan digital)"}
          </label>
          <input
            id="prod-preview-url"
            name="previewUrl"
            type="text"
            value={previewUrl}
            onChange={(e) => setPreviewUrl(e.target.value)}
            placeholder={
              isInvitation
                ? `/undangan/${slug || "nama-tema"} atau https://...`
                : "Hanya dipakai untuk kategori Undangan Digital"
            }
            disabled={!isInvitation}
            className="form-field"
          />
          {isInvitation ? (
            <p className="mt-1 text-xs text-muted">
              Kosongkan untuk memakai halaman pratinjau otomatis <code>/undangan/{slug || "slug"}</code>,
              atau masukkan tautan eksternal diawali https://.
            </p>
          ) : null}
        </div>

        <section className="space-y-4 border-t border-border pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="editorial-heading text-2xl">
                Galeri Foto Produk ({galleryUrls.length}/{MAX_PRODUCT_IMAGES})
              </h2>
              <p className="text-xs text-muted">
                Foto #1 menjadi sampul utama. Pengguna bisa menggeser hingga {MAX_PRODUCT_IMAGES}{" "}
                foto.
              </p>
            </div>
            <span className="text-xs font-medium text-deep-sage">
              {remainingSlots > 0 ? `Sisa ${remainingSlots} slot` : "Slot penuh (maks. 7)"}
            </span>
          </div>

          {galleryUrls.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {galleryUrls.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="overflow-hidden rounded-[8px] border border-border bg-ivory"
                >
                  <div className="relative aspect-[4/5] w-full bg-surface-subtle">
                    <Image
                      src={url}
                      alt={`Foto ${idx + 1}`}
                      fill
                      sizes="140px"
                      unoptimized={url.startsWith("http")}
                      className="object-cover"
                    />
                    <span className="absolute top-1.5 left-1.5 rounded bg-paper/95 px-1.5 py-0.5 text-[10px] font-semibold text-charcoal">
                      {idx === 0 ? "#1 Utama" : `#${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeGalleryImage(idx)}
                      aria-label={`Hapus foto ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-paper/95 text-danger-ink hover:bg-danger-bg sm:h-6 sm:w-6"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between border-t border-border px-1 py-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveGalleryImage(idx, -1)}
                      aria-label={`Geser foto ${idx + 1} ke kiri`}
                      className="flex h-10 w-10 items-center justify-center rounded text-charcoal hover:bg-surface-subtle disabled:opacity-30 sm:h-7 sm:w-7"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === galleryUrls.length - 1}
                      onClick={() => moveGalleryImage(idx, 1)}
                      aria-label={`Geser foto ${idx + 1} ke kanan`}
                      className="flex h-10 w-10 items-center justify-center rounded text-charcoal hover:bg-surface-subtle disabled:opacity-30 sm:h-7 sm:w-7"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-[8px] border border-dashed border-border-strong bg-ivory px-4 py-4 text-xs text-muted">
              Belum ada foto. Pilih dari galeri studio di bawah, tempel URL, atau unggah foto baru.
            </p>
          )}

          <div>
            <label htmlFor="prod-files" className="mb-1.5 block text-xs font-medium text-charcoal">
              Unggah foto baru (bisa pilih banyak sekaligus, JPG/PNG/WebP, maks. 5MB/foto)
            </label>
            <input
              id="prod-files"
              name="galleryFiles"
              type="file"
              multiple
              disabled={remainingSlots === 0}
              accept="image/jpeg,image/png,image/webp"
              className="form-field py-2"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="prod-url-add" className="mb-1 block text-xs font-medium text-charcoal">
                Tambah via URL gambar
              </label>
              <input
                id="prod-url-add"
                type="text"
                value={urlDraft}
                disabled={remainingSlots === 0}
                onChange={(e) => {
                  setUrlDraft(e.target.value);
                  if (urlError) setUrlError(null);
                }}
                placeholder="/images/... atau https://..."
                aria-invalid={Boolean(urlError)}
                className="form-field"
              />
            </div>
            <button
              type="button"
              disabled={remainingSlots === 0 || !urlDraft.trim()}
              onClick={() => {
                if (addGalleryUrl(urlDraft)) setUrlDraft("");
              }}
              className="button-secondary shrink-0"
            >
              Tambah URL
            </button>
          </div>
          {urlError ? <p className="text-xs text-danger-ink">{urlError}</p> : null}

          <div>
            <p className="mb-2 text-xs font-medium text-muted">
              Atau pilih dari galeri foto studio (klik untuk menambah / melepas):
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STUDIO_PRESET_IMAGES.map((preset) => {
                const pos = galleryUrls.indexOf(preset.url);
                const selected = pos !== -1;
                const blocked = !selected && remainingSlots === 0;
                return (
                  <button
                    key={preset.url}
                    type="button"
                    disabled={blocked}
                    onClick={() => togglePresetImage(preset.url)}
                    aria-pressed={selected}
                    className={`overflow-hidden rounded-[8px] border-2 text-left transition-colors disabled:opacity-45 ${
                      selected ? "border-deep-sage" : "border-border hover:border-sage"
                    }`}
                  >
                    <div className="relative aspect-[4/5] w-full bg-surface-subtle">
                      <Image
                        src={preset.url}
                        alt=""
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                      {selected ? (
                        <span className="absolute top-1.5 right-1.5 rounded-full bg-deep-sage px-2 py-0.5 text-[10px] font-semibold text-paper">
                          #{pos + 1}
                        </span>
                      ) : null}
                    </div>
                    <span className="block truncate px-1.5 py-1 text-[10px] font-medium text-charcoal">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <div>
          <label htmlFor="prod-short" className="mb-1.5 block text-sm font-medium text-charcoal">
            Ringkasan katalog (maks. 2 baris)
          </label>
          <textarea
            id="prod-short"
            name="shortDescription"
            rows={2}
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            placeholder="Ringkasan singkat yang tampil di kartu produk user"
            className="form-field"
            required
          />
        </div>

        <div>
          <label htmlFor="prod-desc" className="mb-1.5 block text-sm font-medium text-charcoal">
            Deskripsi lengkap
          </label>
          <textarea
            id="prod-desc"
            name="description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detail material, ukuran, dan apa saja yang termasuk dalam paket"
            className="form-field"
            required
          />
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-charcoal">
              Filter Katalog &amp; Galeri
            </p>
            <CatalogFilterManager
              filters={catalogFilters}
              defaultCategory={productType}
              compact
            />
          </div>
          <p className="mb-2.5 text-xs text-muted">
            Pilih filter bahan/tema agar produk ini muncul di bawah foto produk dan terhubung ke
            Detail Material &amp; Suasana.
          </p>
          <div className="flex flex-wrap gap-2">
            {categoryFilterOptions.map((opt) => {
              const active = selectedFilters.includes(opt.key);
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleFilterTag(opt.key)}
                  className={`inline-flex min-h-[44px] items-center rounded-full border px-3.5 text-xs font-medium transition-colors sm:min-h-[38px] ${
                    active
                      ? "border-deep-sage bg-deep-sage text-paper"
                      : "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="prod-terms" className="text-sm font-medium text-charcoal">
              Ketentuan berlaku (1 baris per poin)
            </label>
            <button
              type="button"
              onClick={applyDefaultTerms}
              className="text-xs font-medium text-deep-sage underline underline-offset-4"
            >
              Isi template {isInvitation ? "undangan digital (1 thn)" : "hias dan sewa seserahan (denda Rp50.000)"}
            </button>
          </div>
          <textarea
            id="prod-terms"
            name="termsConditions"
            rows={4}
            value={termsConditions}
            onChange={(e) => setTermsConditions(e.target.value)}
            placeholder="Tulis ketentuan sewa atau batas hosting undangan digital"
            className="form-field"
          />
        </div>

        <div className="flex flex-wrap gap-6">
          <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-charcoal">
            <input
              type="checkbox"
              name="isActive"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-5 w-5 rounded accent-deep-sage"
            />
            <span>Aktif (tampil di katalog user)</span>
          </label>
          <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-charcoal">
            <input
              type="checkbox"
              name="isFeatured"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="h-5 w-5 rounded accent-deep-sage"
            />
            <span>Tandai Favorit (tampil di beranda)</span>
          </label>
        </div>

        <div className="border-t border-border pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="editorial-heading text-2xl">Paket / Varian</h2>
              <p className="text-sm text-muted">
                Harga varian menggantikan harga dasar saat dipilih pembeli.
              </p>
            </div>
            <button type="button" onClick={addVariant} className="button-secondary text-sm">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Varian</span>
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {variants.length === 0 ? (
              <p className="rounded-xl bg-ivory px-4 py-3 text-sm text-muted">
                Belum ada varian. Produk menggunakan harga dasar di atas.
              </p>
            ) : (
              variants.map((variant, index) => (
                <div
                  key={variant.id ?? index}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-ivory p-4 sm:grid-cols-[1.1fr_1.2fr_0.75fr_auto_auto] sm:items-end"
                >
                  <div>
                    <label
                      htmlFor={`variant-name-${index}`}
                      className="mb-1 block text-xs font-medium text-charcoal"
                    >
                      Nama paket
                    </label>
                    <input
                      id={`variant-name-${index}`}
                      type="text"
                      value={variant.name}
                      onChange={(e) => updateVariant(index, { name: e.target.value })}
                      placeholder="Contoh: Set 5 Box Sewa"
                      className="form-field"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`variant-desc-${index}`}
                      className="mb-1 block text-xs font-medium text-charcoal"
                    >
                      Keterangan
                    </label>
                    <input
                      id={`variant-desc-${index}`}
                      type="text"
                      value={variant.description}
                      onChange={(e) => updateVariant(index, { description: e.target.value })}
                      placeholder="Ringkasan isi paket"
                      className="form-field"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`variant-price-${index}`}
                      className="mb-1 block text-xs font-medium text-charcoal"
                    >
                      Harga (Rp)
                    </label>
                    <input
                      id={`variant-price-${index}`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step="1000"
                      value={variant.price}
                      onChange={(e) => updateVariant(index, { price: e.target.value })}
                      className="form-field"
                    />
                  </div>
                  <label className="flex h-[44px] items-center gap-2 text-xs font-medium text-charcoal">
                    <input
                      type="checkbox"
                      checked={variant.isActive}
                      onChange={(e) => updateVariant(index, { isActive: e.target.checked })}
                      className="h-4 w-4 rounded accent-deep-sage"
                    />
                    <span>Aktif</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeVariant(index)}
                    aria-label={`Hapus varian ${variant.name || index + 1}`}
                    className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-danger/70 bg-danger-bg text-danger-ink transition-colors hover:border-danger hover:bg-danger-bg-hover"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <button type="submit" disabled={pending} className="button-primary">
          {pending
            ? "Menyimpan..."
            : product
              ? "Simpan Perubahan"
              : "Simpan & Terbitkan ke Katalog"}
        </button>
      </form>

      <aside className="space-y-3 xl:sticky xl:top-24">
        <p className="eyebrow">Pratinjau Katalog User</p>
        <p className="text-xs text-muted">
          Tampilan kartu di bawah mengikuti bentuk nyata yang dilihat pengunjung di halaman /produk.
        </p>

        <article className="product-card overflow-hidden">
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#e5e1d7]">
            {isInvitation &&
            (galleryUrls.length === 0 ||
              (galleryUrls.length === 1 && galleryUrls[0] === "/images/cat-undangan.jpg")) ? (
              <InvitationPreviewCard
                slug={slug || "tema-daun-zaitun-editorial"}
                title={name || "Nama Tema Undangan"}
              />
            ) : (
              <Image
                src={primaryImage || "/images/prod-seserahan-acrylic.jpg"}
                alt={name || "Pratinjau produk"}
                fill
                priority
                sizes="320px"
                className="object-cover saturate-[0.82]"
                unoptimized={primaryImage.startsWith("http")}
              />
            )}
            <span className="absolute top-3 left-3 bg-paper/95 px-2.5 py-1.5 text-[10px] font-medium tracking-[0.1em] text-charcoal uppercase">
              {isInvitation ? "Undangan Digital" : "Hias dan Sewa Seserahan"}
            </span>
            {galleryUrls.length > 1 ? (
              <span className="absolute right-3 bottom-3 rounded-full bg-paper/95 px-2.5 py-1 text-[10px] font-semibold text-charcoal">
                1 / {galleryUrls.length} foto
              </span>
            ) : null}
            {isFeatured ? (
              <span className="absolute top-3 right-3 bg-deep-sage px-2.5 py-1.5 text-[10px] font-medium tracking-[0.1em] text-paper uppercase">
                Favorit
              </span>
            ) : null}
          </div>

          <div className="pt-3.5">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-clay uppercase">
              {isInvitation ? "Hosting maks. 1 tahun" : "Khusus sewa"}
            </p>
            <h3 className="mt-1 line-clamp-2 font-serif text-[25px] leading-snug font-medium text-charcoal">
              {name || "Nama Produk Anda"}
            </h3>
            <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-muted">
              {shortDescription || "Ringkasan produk akan tampil di bagian ini."}
            </p>
            <p className="mt-3 text-[13px] font-bold text-deep-sage">
              Mulai {formatRupiah(Number(basePrice || 0))}
            </p>
            <span className="editorial-underline mt-2.5 text-charcoal">Lihat Detail ↗</span>
          </div>
        </article>
      </aside>
    </div>
  );
}
