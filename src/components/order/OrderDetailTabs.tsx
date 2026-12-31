"use client";

import { useState, type ReactNode } from "react";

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
  const initialId =
    defaultTabId && tabs.some((t) => t.id === defaultTabId)
      ? defaultTabId
      : (tabs[0]?.id ?? "");
  const [internalActiveId, setInternalActiveId] = useState(initialId);

  const currentId = activeTabId !== undefined ? activeTabId : internalActiveId;
  const activeTab = tabs.find((t) => t.id === currentId) ?? tabs[0];
  if (!activeTab) return null;

  function handleSelect(tabId: string) {
    if (activeTabId === undefined) {
      setInternalActiveId(tabId);
    }
    onTabChange?.(tabId);
  }

  return (
    <div className="overflow-hidden rounded-[14px] border border-border bg-paper">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex flex-wrap items-center gap-x-5 gap-y-0.5 border-b border-border bg-ivory/45 px-4 sm:px-6"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelect(tab.id)}
              className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 text-[11px] font-medium tracking-[0.14em] whitespace-nowrap uppercase transition-colors ${
                isActive
                  ? "border-deep-sage text-deep-sage"
                  : "border-transparent text-muted hover:text-charcoal"
              }`}
            >
              <span>{tab.label}</span>
              {tab.dot ? (
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-clay"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" className="p-5 sm:p-6">
        {activeTab.content}
      </div>
    </div>
  );
}
