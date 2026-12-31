"use client";

import { useState, type ReactNode } from "react";
import { OrderProgressStrip } from "@/components/order/OrderDetailSections";
import { OrderDetailTabs, type OrderTabItem } from "@/components/order/OrderDetailTabs";
import {
  DigitalDeliveryBadge,
  OrderStatusBadge,
  PaymentStatusBadge,
  ReturnStatusBadge,
} from "@/components/ui/OrderStatusBadge";
import {
  resolveActiveOrderScope,
  type DigitalDeliveryStatus,
  type OrderServiceLifecycles,
  type OrderServiceScope,
} from "@/lib/domain/orders";
import type { OrderStatus, PaymentStatus, ReturnStatus } from "@/types/database";

function getInitialTabId(tabs: OrderTabItem[], preferredId?: string): string {
  if (preferredId && tabs.some((tab) => tab.id === preferredId)) {
    return preferredId;
  }
  return tabs[0]?.id ?? "";
}

export function OrderDetailWorkspace({
  orderNumber,
  subtitle,
  totalFormatted,
  orderStatus,
  paymentStatus,
  paymentIsDemo = false,
  baseScope,
  lifecycles,
  hasSeserahan,
  returnStatus,
  digitalStatus = null,
  headerAction,
  headerNotice,
  primaryTabs,
  primaryDefaultTabId,
  primaryAriaLabel = "Informasi pesanan",
  secondaryTabs,
  secondaryDefaultTabId,
  secondaryAriaLabel = "Kontrol pesanan",
}: {
  orderNumber: string;
  subtitle: string;
  totalFormatted: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentIsDemo?: boolean;
  baseScope: OrderServiceScope;
  lifecycles: OrderServiceLifecycles;
  hasSeserahan: boolean;
  returnStatus: ReturnStatus;
  digitalStatus?: DigitalDeliveryStatus | null;
  headerAction?: ReactNode;
  headerNotice?: ReactNode;
  primaryTabs: OrderTabItem[];
  primaryDefaultTabId?: string;
  primaryAriaLabel?: string;
  secondaryTabs?: OrderTabItem[];
  secondaryDefaultTabId?: string;
  secondaryAriaLabel?: string;
}) {
  const initialPrimaryId = getInitialTabId(primaryTabs, primaryDefaultTabId);
  const initialSecondaryId = secondaryTabs
    ? getInitialTabId(secondaryTabs, secondaryDefaultTabId)
    : "";

  const [primaryTabId, setPrimaryTabId] = useState(initialPrimaryId);
  const [secondaryTabId, setSecondaryTabId] = useState(initialSecondaryId);
  const [focusedScope, setFocusedScope] = useState<OrderServiceScope>(() => {
    const secondaryScope = initialSecondaryId
      ? resolveActiveOrderScope(initialSecondaryId, baseScope)
      : baseScope;
    if (secondaryScope !== "mixed") return secondaryScope;
    return resolveActiveOrderScope(initialPrimaryId, baseScope);
  });

  const activeScope = baseScope === "mixed" ? focusedScope : baseScope;
  const digitalLifecycle = lifecycles.undangan_digital;
  const seserahanLifecycle = lifecycles.seserahan;
  const showDualBars =
    activeScope === "mixed" && Boolean(digitalLifecycle && seserahanLifecycle);

  const focusedStatus: OrderStatus =
    activeScope === "undangan_digital" && digitalLifecycle
      ? digitalLifecycle.status
      : activeScope === "seserahan" && seserahanLifecycle
        ? seserahanLifecycle.status
        : orderStatus;

  function handlePrimaryTabChange(tabId: string) {
    setPrimaryTabId(tabId);
    setFocusedScope(resolveActiveOrderScope(tabId, baseScope));
  }

  function handleSecondaryTabChange(tabId: string) {
    setSecondaryTabId(tabId);
    setFocusedScope(resolveActiveOrderScope(tabId, baseScope));
  }

  return (
    <div className="space-y-5">
      <header className="rounded-[14px] border border-border bg-paper p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="editorial-heading text-2xl sm:text-3xl">{orderNumber}</h1>
            <p className="mt-0.5 text-xs text-muted">{subtitle}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {showDualBars ? (
                <PaymentStatusBadge status={paymentStatus} isDemo={paymentIsDemo} />
              ) : (
                <>
                  <OrderStatusBadge status={focusedStatus} scope={activeScope} />
                  <PaymentStatusBadge status={paymentStatus} isDemo={paymentIsDemo} />
                  {activeScope === "undangan_digital" &&
                  digitalStatus &&
                  focusedStatus !== "cancelled" ? (
                    <DigitalDeliveryBadge status={digitalStatus} />
                  ) : null}
                  {activeScope === "seserahan" &&
                  hasSeserahan &&
                  focusedStatus !== "cancelled" ? (
                    <ReturnStatusBadge status={returnStatus} />
                  ) : null}
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start gap-2.5 sm:items-end">
            <div className="sm:text-right">
              <p className="text-[11px] text-muted uppercase">Total</p>
              <p className="text-xl font-semibold tabular-nums text-charcoal">
                {totalFormatted}
              </p>
            </div>
            {headerAction}
          </div>
        </div>

        <div className="mt-4 border-t border-border pt-3.5">
          {showDualBars && digitalLifecycle && seserahanLifecycle ? (
            <div className="divide-y divide-border">
              <div className="space-y-2 pb-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                    Undangan Digital
                  </span>
                  <OrderStatusBadge
                    status={digitalLifecycle.status}
                    scope="undangan_digital"
                  />
                  {digitalStatus && digitalLifecycle.status !== "cancelled" ? (
                    <DigitalDeliveryBadge status={digitalStatus} />
                  ) : null}
                </div>
                <OrderProgressStrip
                  status={digitalLifecycle.status}
                  scope="undangan_digital"
                />
              </div>

              <div className="space-y-2 pt-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
                    Hias dan Sewa Seserahan
                  </span>
                  <OrderStatusBadge status={seserahanLifecycle.status} scope="seserahan" />
                  {hasSeserahan && seserahanLifecycle.status !== "cancelled" ? (
                    <ReturnStatusBadge status={returnStatus} />
                  ) : null}
                </div>
                <OrderProgressStrip
                  status={seserahanLifecycle.status}
                  scope="seserahan"
                />
              </div>
            </div>
          ) : (
            <OrderProgressStrip status={focusedStatus} scope={activeScope} />
          )}
        </div>

        {headerNotice}
      </header>

      {secondaryTabs && secondaryTabs.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.25fr_0.95fr] lg:items-start">
          <OrderDetailTabs
            tabs={primaryTabs}
            activeTabId={primaryTabId}
            onTabChange={handlePrimaryTabChange}
            ariaLabel={primaryAriaLabel}
          />
          <OrderDetailTabs
            tabs={secondaryTabs}
            activeTabId={secondaryTabId}
            onTabChange={handleSecondaryTabChange}
            ariaLabel={secondaryAriaLabel}
          />
        </div>
      ) : (
        <OrderDetailTabs
          tabs={primaryTabs}
          activeTabId={primaryTabId}
          onTabChange={handlePrimaryTabChange}
          ariaLabel={primaryAriaLabel}
        />
      )}
    </div>
  );
}
