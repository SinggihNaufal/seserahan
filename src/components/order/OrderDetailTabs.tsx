"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface OrderTabItem {
  id: string;
  label: string;
  dot?: boolean;
  content: ReactNode;
}

export function OrderDetailTabs({
  tabs,
  defaultTabId,
  activeTabId,
  onTabChange,
  ariaLabel = "Bagian detail pesanan",
}: {
  tabs: OrderTabItem[];
  defaultTabId?: string;
  activeTabId?: string;
  onTabChange?: (tabId: string) => void;
  ariaLabel?: string;
}) {
  const baseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const initialId =
    defaultTabId && tabs.some((t) => t.id === defaultTabId)
      ? defaultTabId
      : (tabs[0]?.id ?? "");
  const [internalActiveId, setInternalActiveId] = useState(initialId);

  const currentId = activeTabId !== undefined ? activeTabId : internalActiveId;
  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.id === currentId)
  );
  const activeTab = tabs[activeIndex];
  if (!activeTab) return null;

  function handleSelect(tabId: string) {
    if (activeTabId === undefined) {
      setInternalActiveId(tabId);
    }
    onTabChange?.(tabId);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (tabs.length <= 1) return;
    let nextIndex = -1;
    if (e.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    else if (e.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex === -1) return;
    e.preventDefault();
    const target = tabs[nextIndex];
    if (!target) return;
    handleSelect(target.id);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <div className="overflow-hidden rounded-[14px] border border-border bg-paper">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex flex-wrap items-center gap-x-5 gap-y-0.5 border-b border-border bg-ivory/45 px-4 sm:px-6"
      >
        {tabs.map((tab, index) => {
          const isActive = tab.id === activeTab.id;
          const tabDomId = `${baseId}-tab-${tab.id}`;
          const panelDomId = `${baseId}-panel-${tab.id}`;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={tabDomId}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={panelDomId}
              tabIndex={isActive ? 0 : -1}
              onClick={() => handleSelect(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 text-[11px] font-medium tracking-[0.14em] whitespace-nowrap uppercase transition-colors ${
                isActive
                  ? "border-deep-sage text-deep-sage"
                  : "border-transparent text-muted hover:text-charcoal"
              }`}
            >
              <span>{tab.label}</span>
              {tab.dot ? (
                <>
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-clay" />
                  <span className="sr-only"> (ada pembaruan)</span>
                </>
              ) : null}
            </button>
          );
        })}
      </div>

      <div
        id={`${baseId}-panel-${activeTab.id}`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${activeTab.id}`}
        className="p-5 sm:p-6"
      >
        {activeTab.content}
      </div>
    </div>
  );
}
