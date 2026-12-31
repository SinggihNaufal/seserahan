"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { formatRupiah } from "@/lib/domain/orders";
import {
  filterCatalogSuggestions,
  splitHighlightMatches,
  type CatalogSuggestion,
} from "@/lib/domain/search";

interface CatalogControlsProps {
  basePath: string;
  categoryParam?: string;
  initialQuery?: string;
  initialSort?: string;
  totalCount?: number;
  suggestions?: CatalogSuggestion[];
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const segments = splitHighlightMatches(text, query);
  return (
    <>
      {segments.map((seg, i) =>
        seg.match ? (
          <mark
            key={i}
            className="rounded bg-linen px-0.5 font-semibold text-deep-sage"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </>
  );
}

export function CatalogControls({
  basePath,
  categoryParam,
  initialQuery = "",
  initialSort,
  suggestions = [],
}: CatalogControlsProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isPending, startTransition] = useTransition();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const lastCommittedRef = useRef(initialQuery.trim());

  // Sync input when URL query resets externally (e.g. "Reset Filter Produk" or navbar category click).
  useEffect(() => {
    const trimmedInitial = initialQuery.trim();
    if (trimmedInitial !== lastCommittedRef.current) {
      lastCommittedRef.current = trimmedInitial;
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  const matches = useMemo(
    () => filterCatalogSuggestions(suggestions, query, 6),
    [suggestions, query]
  );

  function buildUrl(nextQuery: string) {
    const params = new URLSearchParams();
    if (categoryParam) params.set("kategori", categoryParam);
    if (initialSort && initialSort !== "newest") params.set("sort", initialSort);
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  function navigate(nextQuery: string, replace = false) {
    const trimmed = nextQuery.trim();
    lastCommittedRef.current = trimmed;
    const url = buildUrl(trimmed);
    startTransition(() => {
      if (replace) {
        router.replace(url, { scroll: false });
      } else {
        router.push(url);
      }
    });
  }

  // Real-time debounced filtering of the product grid as the user types.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === lastCommittedRef.current) return;
    const timer = window.setTimeout(() => {
      navigate(trimmed, true);
    }, 250);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, basePath, categoryParam]);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const showDropdown = open && query.trim().length > 0 && suggestions.length > 0;
  const activeOptionId =
    showDropdown && activeIndex >= 0 && activeIndex < matches.length
      ? `catalog-suggest-option-${matches[activeIndex].id}`
      : undefined;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (showDropdown && activeIndex >= 0 && matches[activeIndex]) {
          const target = matches[activeIndex];
          setOpen(false);
          setActiveIndex(-1);
          router.push(`/produk/${target.slug}`);
          return;
        }
        setOpen(false);
        setActiveIndex(-1);
        navigate(query, false);
      }}
      className="flex flex-col gap-2 rounded-[14px] border border-border bg-paper p-4 sm:flex-row sm:items-end"
    >
      <div ref={wrapperRef} className="relative min-w-0 flex-1">
        <label htmlFor="catalog-search" className="mb-1.5 block text-sm font-medium text-charcoal">
          Cari produk
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="catalog-search"
            type="text"
            role="combobox"
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={showDropdown}
            aria-controls="catalog-suggest-listbox"
            aria-activedescendant={activeOptionId}
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActiveIndex(-1);
            }}
            onKeyDown={(e) => {
              if (!showDropdown) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) => (prev + 1 < matches.length ? prev + 1 : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) => (prev - 1 >= 0 ? prev - 1 : matches.length - 1));
              } else if (e.key === "Escape") {
                setOpen(false);
                setActiveIndex(-1);
              }
            }}
            placeholder="Ketik nama paket atau tema..."
            className="form-field pr-11 pl-11"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setOpen(false);
                setActiveIndex(-1);
                navigate("", true);
              }}
              aria-label="Hapus pencarian"
              className="absolute top-0 right-0 flex h-[44px] w-[44px] items-center justify-center rounded-r-[10px] text-muted hover:text-charcoal"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {showDropdown ? (
          <div
            id="catalog-suggest-listbox"
            role="listbox"
            aria-label="Saran produk"
            className="absolute right-0 left-0 z-40 mt-1.5 overflow-hidden rounded-[12px] border border-border bg-paper shadow-[0_14px_36px_rgba(48,54,40,0.12)]"
          >
            {matches.length === 0 ? (
              <p className="px-4 py-3 text-sm text-muted">
                Tidak ada saran untuk &ldquo;{query.trim()}&rdquo;.
              </p>
            ) : (
              <ul className="divide-y divide-border/70">
                {matches.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <li
                      key={item.id}
                      id={`catalog-suggest-option-${item.id}`}
                      role="option"
                      aria-selected={isActive}
                    >
                      <Link
                        href={`/produk/${item.slug}`}
                        onClick={() => {
                          setOpen(false);
                          setActiveIndex(-1);
                        }}
                        className={`flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                          isActive ? "bg-ivory" : "hover:bg-ivory/70"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm text-charcoal">
                            <HighlightedText text={item.name} query={query} />
                          </p>
                          <p className="mt-0.5 truncate text-xs text-muted">
                            <HighlightedText text={item.shortDescription} query={query} />
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="block text-[10px] font-semibold tracking-[0.08em] text-clay uppercase">
                            {item.productType === "undangan_digital" ? "Undangan" : "Sewa"}
                          </span>
                          <span className="text-xs font-semibold text-deep-sage">
                            {formatRupiah(item.basePrice)}
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      setActiveIndex(-1);
                      navigate(query, false);
                    }}
                    className="flex min-h-[42px] w-full items-center justify-center bg-ivory px-4 text-xs font-medium text-deep-sage hover:bg-linen"
                  >
                    Tampilkan semua hasil untuk &ldquo;{query.trim()}&rdquo;
                  </button>
                </li>
              </ul>
            )}
          </div>
        ) : null}
      </div>
      <button type="submit" disabled={isPending} className="button-primary shrink-0">
        {isPending ? "Mencari..." : "Cari"}
      </button>
    </form>
  );
}
