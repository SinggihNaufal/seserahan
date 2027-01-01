"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { SlidersHorizontal, X } from "lucide-react";

interface FilterPopoverProps {
  label?: string;
  title?: string;
  activeCount?: number;
  align?: "left" | "right";
  widthClassName?: string;
  buttonClassName?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
}

export function FilterPopover({
  label = "Filter",
  title = "Filter",
  activeCount = 0,
  align = "right",
  widthClassName = "w-[min(calc(100vw-2.5rem),320px)]",
  buttonClassName = "",
  children,
}: FilterPopoverProps) {
  const [open, setOpen] = useState(false);
  const [resolvedAlign, setResolvedAlign] = useState<"left" | "right">(align);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (wasOpenRef.current && !open && document.activeElement === document.body) {
      triggerRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  const closeAndFocus = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  function togglePopover() {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      if (rect.left < vw * 0.45 && vw - rect.left >= 280) {
        setResolvedAlign("left");
      } else if (rect.right > vw * 0.55) {
        setResolvedAlign("right");
      } else {
        setResolvedAlign(align);
      }
    }
    setOpen((prev) => !prev);
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={togglePopover}
        aria-label={activeCount > 0 ? `${label} (${activeCount} aktif)` : label}
        title={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[10px] border transition-colors ${
          activeCount > 0 || open
            ? "border-deep-sage bg-deep-sage text-paper"
            : "border-button-secondary-border bg-button-secondary text-button-secondary-ink hover:border-button-secondary-border-hover hover:bg-button-secondary-hover"
        } ${buttonClassName}`}
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
        {activeCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-clay px-1 text-[10px] leading-none font-semibold text-paper ring-2 ring-paper"
          >
            {activeCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label={title}
          className={`fixed inset-x-4 bottom-4 z-50 max-h-[75dvh] overflow-y-auto rounded-[14px] border border-border bg-paper p-4 shadow-[0_16px_40px_rgba(48,54,40,0.18)] sm:absolute sm:inset-x-auto sm:top-full sm:bottom-auto sm:z-40 sm:mt-2 sm:max-h-[75vh] sm:max-w-[calc(100vw-2rem)] ${widthClassName} ${
            resolvedAlign === "left" ? "sm:left-0" : "sm:right-0"
          }`}
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2.5">
            <p className="text-sm font-semibold text-charcoal">{title}</p>
            <button
              type="button"
              onClick={closeAndFocus}
              aria-label="Tutup filter"
              className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-ivory hover:text-charcoal"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {typeof children === "function" ? children(close) : children}
        </div>
      ) : null}
    </div>
  );
}
