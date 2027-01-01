import type { ProductType } from "@/types/database";

export type CatalogCategoryParam = "semua" | "seserahan" | "undangan-digital";

export interface CatalogFilterOption {
  key: string;
  category: ProductType;
  label: string;
  keywords: readonly string[];
}

export interface ManagedCatalogFilter extends CatalogFilterOption {
  id: string;
  sortOrder: number;
  fromDatabase: boolean;
}

export interface GallerySpecs {
  materials: string;
  tools: string;
  extraNote: string;
}

export interface FilterableProduct {
  product_type: ProductType;
  name?: string | null;
  slug?: string | null;
  short_description?: string | null;
  description?: string | null;
}

export const CATALOG_FILTER_SLUG_PREFIX = "flt-";
export const CATALOG_FILTER_INIT_SLUG = "flt-meta-init";
const SESERAHAN_FILTER_PREFIX = "flt-seserahan-";
const UNDANGAN_FILTER_PREFIX = "flt-undangan-";

export const CATALOG_FILTERS: readonly CatalogFilterOption[] = [
  {
    key: "akrilik",
    category: "seserahan",
    label: "Box Akrilik",
    keywords: ["akrilik", "acrylic", "bening"],
  },
  {
    key: "kayu",
    category: "seserahan",
    label: "Nampan Kayu",
    keywords: ["kayu", "jati", "oak", "nampan", "wood"],
  },
  {
    key: "kaca-linen",
    category: "seserahan",
    label: "Kaca & Linen",
    keywords: ["kaca", "linen", "glass"],
  },
  {
    key: "ibadah",
    category: "seserahan",
    label: "Perlengkapan Ibadah",
    keywords: ["ibadah", "mukena", "sajadah", "quran", "al-quran"],
  },
  {
    key: "lamaran-custom",
    category: "seserahan",
    label: "Lamaran & Custom",
    keywords: ["lamaran", "intimate", "custom", "kurasi", "pertunangan"],
  },
  {
    key: "editorial",
    category: "undangan_digital",
    label: "Editorial & Zaitun",
    keywords: ["editorial", "zaitun", "serif", "monokrom", "arsip"],
  },
  {
    key: "minimalis",
    category: "undangan_digital",
    label: "Minimalis Cotton",
    keywords: ["cotton", "minimal", "kertas", "bersih", "monokrom"],
  },
  {
    key: "botanical-rose",
    category: "undangan_digital",
    label: "Dusty Rose & Taman",
    keywords: ["dusty rose", "senja", "taman", "botanical", "floral", "bunga", "daun"],
  },
  {
    key: "intimate-bahasa",
    category: "undangan_digital",
    label: "Intimate & Dual Bahasa",
    keywords: ["lamaran", "intimate", "dual bahasa", "adat", "inggris", "pengajian"],
  },
];

export function isMainCategorySlug(slug: string | null | undefined): boolean {
  return !String(slug ?? "").startsWith(CATALOG_FILTER_SLUG_PREFIX);
}

export function buildFilterCategorySlug(category: ProductType, key: string): string {
  const cleanKey = key.trim().toLowerCase();
  const prefix =
    category === "undangan_digital" ? UNDANGAN_FILTER_PREFIX : SESERAHAN_FILTER_PREFIX;
  return `${prefix}${cleanKey}`;
}

export function parseFilterKeywords(
  raw: string | null | undefined,
  label: string,
  key: string
): string[] {
  const parsed = String(raw ?? "")
    .split(",")
    .map((kw) => kw.trim().toLowerCase())
    .filter(Boolean);
  if (parsed.length > 0) {
    return Array.from(new Set(parsed));
  }
  const defaults = [label.trim().toLowerCase(), key.trim().toLowerCase().replace(/-/g, " ")].filter(
    Boolean
  );
  return Array.from(new Set(defaults));
}

export function parseFilterCategoryRow(row: {
  id?: string;
  slug?: string | null;
  name?: string | null;
  description?: string | null;
  sort_order?: number | null;
}): (CatalogFilterOption & { id: string; sortOrder: number }) | null {
  const slug = String(row.slug ?? "").trim().toLowerCase();
  if (!slug.startsWith(CATALOG_FILTER_SLUG_PREFIX) || slug === CATALOG_FILTER_INIT_SLUG) {
    return null;
  }

  let category: ProductType | null = null;
  let key = "";
  if (slug.startsWith(SESERAHAN_FILTER_PREFIX)) {
    category = "seserahan";
    key = slug.slice(SESERAHAN_FILTER_PREFIX.length);
  } else if (slug.startsWith(UNDANGAN_FILTER_PREFIX)) {
    category = "undangan_digital";
    key = slug.slice(UNDANGAN_FILTER_PREFIX.length);
  }

  if (!category || !key) return null;
  const label = String(row.name ?? "").trim();
  if (!label) return null;

  return {
    id: String(row.id ?? ""),
    key,
    category,
    label,
    keywords: parseFilterKeywords(row.description, label, key),
    sortOrder: Number(row.sort_order ?? 0),
  };
}

export function categoryParamToProductType(param: CatalogCategoryParam): ProductType | null {
  if (param === "seserahan") return "seserahan";
  if (param === "undangan-digital") return "undangan_digital";
  return null;
}

export function productTypeToCategoryParam(
  type: ProductType
): "seserahan" | "undangan-digital" {
  return type === "undangan_digital" ? "undangan-digital" : "seserahan";
}

export function getCatalogFiltersForCategory(
  category: ProductType | CatalogCategoryParam,
  filters: readonly CatalogFilterOption[] = CATALOG_FILTERS
): CatalogFilterOption[] {
  if (category === "semua") {
    return [...filters];
  }
  const productType: ProductType =
    category === "undangan-digital" || category === "undangan_digital"
      ? "undangan_digital"
      : "seserahan";
  return filters.filter((opt) => opt.category === productType);
}

export function getCatalogFilterByKey(
  key: string | null | undefined,
  filters: readonly CatalogFilterOption[] = CATALOG_FILTERS
): CatalogFilterOption | null {
  const clean = (key ?? "").trim().toLowerCase();
  if (!clean) return null;
  return filters.find((opt) => opt.key === clean) ?? null;
}

export function resolveCatalogFilter(
  category: ProductType | CatalogCategoryParam,
  rawKey: string | null | undefined,
  filters: readonly CatalogFilterOption[] = CATALOG_FILTERS
): CatalogFilterOption | null {
  const pool =
    category === "semua" ? filters : getCatalogFiltersForCategory(category, filters);
  return getCatalogFilterByKey(rawKey, pool);
}

const PRODUCT_FILTER_MARKER_RE = /\s*<!--filters:([a-z0-9,-]*)-->\s*$/i;
const STRUCTURED_SPEC_LINE_RE =
  /^(bahan|alat(?:\s*&\s*kelengkapan)?|fitur(?:\s*&\s*kelengkapan)?|lainnya)\s*:/i;

export function parseProductDescription(raw: string | null | undefined): {
  cleanDescription: string;
  explicitFilterKeys: string[] | null;
} {
  const source = raw ?? "";
  const match = PRODUCT_FILTER_MARKER_RE.exec(source);
  if (!match) {
    return {
      cleanDescription: source.trim(),
      explicitFilterKeys: null,
    };
  }
  const cleanDescription = source.slice(0, match.index).trim();
  const keys = match[1]
    .split(",")
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  return {
    cleanDescription,
    explicitFilterKeys: Array.from(new Set(keys)),
  };
}

export function serializeProductDescription(
  rawDescription: string,
  productType: ProductType,
  filterKeys: string[] | null,
  filters: readonly CatalogFilterOption[] = CATALOG_FILTERS
): string {
  const { cleanDescription } = parseProductDescription(rawDescription);
  if (filterKeys === null) {
    return cleanDescription;
  }
  const validKeys = Array.from(
    new Set(
      filterKeys
        .map((key) => resolveCatalogFilter(productType, key, filters)?.key ?? "")
        .filter(Boolean)
    )
  );
  return `${cleanDescription}\n<!--filters:${validKeys.join(",")}-->`;
}

export function hasStructuredGallerySpecs(rawNote: string | null | undefined): boolean {
  const raw = (rawNote ?? "").trim();
  if (!raw) return false;
  return raw.split(/\r?\n/).some((line) => STRUCTURED_SPEC_LINE_RE.test(line.trim()));
}

export function matchesCatalogFilter(
  product: FilterableProduct,
  filterKey: string,
  filters: readonly CatalogFilterOption[] = CATALOG_FILTERS
): boolean {
  const opt = resolveCatalogFilter(product.product_type, filterKey, filters);
  if (!opt) return false;
  const { cleanDescription, explicitFilterKeys } = parseProductDescription(
    product.description
  );
  if (explicitFilterKeys !== null) {
    return explicitFilterKeys.includes(opt.key);
  }
  const haystack = [
    product.name ?? "",
    product.slug ?? "",
    product.short_description ?? "",
    cleanDescription,
  ]
    .join(" ")
    .toLowerCase();
  return opt.keywords.some((kw) => haystack.includes(kw));
}

export function getMatchingCatalogFilters(
  product: FilterableProduct,
  filters: readonly CatalogFilterOption[] = CATALOG_FILTERS
): CatalogFilterOption[] {
  return getCatalogFiltersForCategory(product.product_type, filters).filter((opt) =>
    matchesCatalogFilter(product, opt.key, filters)
  );
}

export function buildFilteredCatalogHref(
  category: ProductType,
  filterKey?: string | null,
  filters: readonly CatalogFilterOption[] = CATALOG_FILTERS
): string {
  const catParam = productTypeToCategoryParam(category);
  const validFilter = resolveCatalogFilter(category, filterKey, filters);
  if (validFilter) {
    return `/produk?kategori=${catParam}&filter=${encodeURIComponent(validFilter.key)}`;
  }
  return `/produk?kategori=${catParam}`;
}

export function buildGalleryCtaLabel(
  category: ProductType,
  filterKey?: string | null,
  filters: readonly CatalogFilterOption[] = CATALOG_FILTERS
): string {
  const validFilter = resolveCatalogFilter(category, filterKey, filters);
  if (validFilter) {
    return "Lihat Produk Sesuai Filter";
  }
  return category === "undangan_digital"
    ? "Lihat Koleksi Undangan"
    : "Lihat Koleksi Seserahan";
}

export function parseGalleryFilterFromHref(
  href: string | null | undefined,
  category: ProductType,
  filters: readonly CatalogFilterOption[] = CATALOG_FILTERS
): string {
  const raw = (href ?? "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw, "https://serah.in");
    const param = parsed.searchParams.get("filter");
    const valid = resolveCatalogFilter(category, param, filters);
    return valid?.key ?? "";
  } catch {
    return "";
  }
}

export function serializeGallerySpecs(specs: GallerySpecs): string {
  const lines: string[] = [];
  const materials = specs.materials.trim();
  const tools = specs.tools.trim();
  const extraNote = specs.extraNote.trim();
  if (materials) lines.push(`Bahan: ${materials}`);
  if (tools) lines.push(`Alat: ${tools}`);
  if (extraNote) lines.push(`Lainnya: ${extraNote}`);
  return lines.join("\n");
}

export function parseGallerySpecs(
  rawNote: string | null | undefined,
  fallback?: Partial<GallerySpecs>
): GallerySpecs {
  const raw = (rawNote ?? "").trim();
  if (!raw) {
    return {
      materials: fallback?.materials?.trim() ?? "",
      tools: fallback?.tools?.trim() ?? "",
      extraNote: fallback?.extraNote?.trim() ?? "",
    };
  }

  let materials = "";
  let tools = "";
  let extraNote = "";
  let matchedStructured = false;
  const leftover: string[] = [];

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^bahan\s*:/i.test(line)) {
      materials = line.replace(/^bahan\s*:\s*/i, "").trim();
      matchedStructured = true;
    } else if (/^(alat(?:\s*&\s*kelengkapan)?|fitur(?:\s*&\s*kelengkapan)?)\s*:/i.test(line)) {
      tools = line
        .replace(/^(alat(?:\s*&\s*kelengkapan)?|fitur(?:\s*&\s*kelengkapan)?)\s*:\s*/i, "")
        .trim();
      matchedStructured = true;
    } else if (/^lainnya\s*:/i.test(line)) {
      extraNote = line.replace(/^lainnya\s*:\s*/i, "").trim();
      matchedStructured = true;
    } else {
      leftover.push(line);
    }
  }

  if (!matchedStructured) {
    return {
      materials: fallback?.materials?.trim() ?? "",
      tools: fallback?.tools?.trim() ?? "",
      extraNote: raw || fallback?.extraNote?.trim() || "",
    };
  }

  return {
    materials: materials || fallback?.materials?.trim() || "",
    tools: tools || fallback?.tools?.trim() || "",
    extraNote: extraNote || leftover.join(" "),
  };
}
