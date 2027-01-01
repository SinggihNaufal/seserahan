"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { FilterPopover } from "@/components/ui/FilterPopover";

export interface AdminFilterField {
  name: string;
  label: string;
  type: "select" | "date";
  defaultValue: string;
  options?: { value: string; label: string }[];
}

interface AdminFilterControlsProps {
  action: string;
  hiddenFields?: { name: string; value: string }[];
  searchName?: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchValue: string;
  popoverLabel: string;
  activeCount: number;
  fields: AdminFilterField[];
  resetHref: string;
  submitLabel?: string;
}

export function AdminFilterControls({
  action,
  hiddenFields = [],
  searchName = "q",
  searchLabel,
  searchPlaceholder,
  searchValue,
  popoverLabel,
  activeCount,
  fields,
  resetHref,
  submitLabel = "Terapkan",
}: AdminFilterControlsProps) {
  return (
    <div className="flex items-center gap-2.5 rounded-[12px] border border-border bg-paper p-3">
      <form
        method="get"
        action={action}
        className="flex min-w-0 flex-1 items-center gap-2"
      >
        {hiddenFields.map((h) => (
          <input key={h.name} type="hidden" name={h.name} value={h.value} />
        ))}
        {fields.map((f) =>
          f.defaultValue ? (
            <input key={f.name} type="hidden" name={f.name} value={f.defaultValue} />
          ) : null
        )}
        <div className="relative min-w-0 flex-1">
          <label htmlFor={`adm-search-${searchName}`} className="sr-only">
            {searchLabel}
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id={`adm-search-${searchName}`}
            name={searchName}
            type="search"
            defaultValue={searchValue}
            placeholder={searchPlaceholder}
            className="form-field pl-10"
          />
        </div>
        <button type="submit" className="button-primary shrink-0 px-4 sm:px-5">
          Cari
        </button>
      </form>

      <FilterPopover label={popoverLabel} title={popoverLabel} activeCount={activeCount}>
        {(close) => (
          <form method="get" action={action} onSubmit={close} className="space-y-3.5">
            {hiddenFields.map((h) => (
              <input key={h.name} type="hidden" name={h.name} value={h.value} />
            ))}
            {searchValue ? (
              <input type="hidden" name={searchName} value={searchValue} />
            ) : null}

            {fields.map((field) => (
              <div key={field.name}>
                <label
                  htmlFor={`adm-filter-${field.name}`}
                  className="mb-1 block text-xs font-medium text-charcoal"
                >
                  {field.label}
                </label>
                {field.type === "select" ? (
                  <select
                    id={`adm-filter-${field.name}`}
                    name={field.name}
                    defaultValue={field.defaultValue}
                    className="form-field"
                  >
                    {(field.options ?? []).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`adm-filter-${field.name}`}
                    name={field.name}
                    type="date"
                    defaultValue={field.defaultValue}
                    className="form-field"
                  />
                )}
              </div>
            ))}

            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
              <Link
                href={resetHref}
                onClick={close}
                className="inline-flex min-h-[44px] items-center text-xs font-medium text-muted underline underline-offset-4 hover:text-charcoal"
              >
                Reset
              </Link>
              <button type="submit" className="button-primary text-xs sm:!min-h-[38px] sm:!py-1.5">
                {submitLabel}
              </button>
            </div>
          </form>
        )}
      </FilterPopover>
    </div>
  );
}
