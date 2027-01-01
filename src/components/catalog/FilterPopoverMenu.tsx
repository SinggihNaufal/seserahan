"use client";

import Link from "next/link";
import { FilterPopover } from "@/components/ui/FilterPopover";

export interface FilterLinkOption {
  key: string;
  label: string;
  href: string;
  active: boolean;
}

export interface FilterLinkGroup {
  heading?: string;
  options: FilterLinkOption[];
}

interface FilterPopoverMenuProps {
  label?: string;
  title?: string;
  activeCount?: number;
  allOption?: { label: string; href: string; active: boolean };
  groups: FilterLinkGroup[];
  sortOptions?: FilterLinkOption[];
  resetHref?: string;
}

export function FilterPopoverMenu({
  label = "Filter",
  title = "Filter",
  activeCount = 0,
  allOption,
  groups,
  sortOptions,
  resetHref,
}: FilterPopoverMenuProps) {
  return (
    <FilterPopover label={label} title={title} activeCount={activeCount}>
      {(close) => (
        <div className="space-y-4">
          {allOption ? (
            <Link
              href={allOption.href}
              onClick={close}
              aria-current={allOption.active ? "page" : undefined}
              className={`inline-flex min-h-[44px] items-center rounded-full border px-3 text-xs font-medium transition-colors sm:min-h-[36px] ${
                allOption.active
                  ? "border-deep-sage bg-deep-sage text-paper"
                  : "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
              }`}
            >
              {allOption.label}
            </Link>
          ) : null}

          {groups.map((group, idx) => (
            <div key={group.heading ?? idx} className="space-y-2">
              {group.heading ? (
                <p className="text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                  {group.heading}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-1.5">
                {group.options.map((opt) => (
                  <Link
                    key={opt.key}
                    href={opt.href}
                    onClick={close}
                    aria-current={opt.active ? "page" : undefined}
                    className={`inline-flex min-h-[44px] items-center rounded-full border px-3 text-xs font-medium transition-colors sm:min-h-[36px] ${
                      opt.active
                        ? "border-deep-sage bg-deep-sage text-paper"
                        : "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
                    }`}
                  >
                    {opt.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}

          {sortOptions && sortOptions.length > 0 ? (
            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                Urutkan
              </p>
              <div className="flex flex-wrap gap-1.5">
                {sortOptions.map((opt) => (
                  <Link
                    key={opt.key}
                    href={opt.href}
                    onClick={close}
                    aria-current={opt.active ? "page" : undefined}
                    className={`inline-flex min-h-[44px] items-center rounded-full border px-3 text-xs font-medium transition-colors sm:min-h-[36px] ${
                      opt.active
                        ? "border-deep-sage bg-deep-sage text-paper"
                        : "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
                    }`}
                  >
                    {opt.label}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {resetHref && activeCount > 0 ? (
            <div className="border-t border-border pt-2.5">
              <Link
                href={resetHref}
                onClick={close}
                className="inline-flex min-h-[44px] items-center text-xs font-medium text-muted underline underline-offset-4 hover:text-charcoal"
              >
                Reset semua filter
              </Link>
            </div>
          ) : null}
        </div>
      )}
    </FilterPopover>
  );
}
