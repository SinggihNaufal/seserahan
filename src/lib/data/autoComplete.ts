import "server-only";
import { isMissingRevisionsTableError } from "@/lib/data/invitationRevisions";
import {
  deriveOverallOrderStatus,
  extractOrderServiceLifecycles,
  getOrderAutoCompleteInfo,
} from "@/lib/domain/orders";
import { createAdminClient } from "@/lib/supabase/admin";
import type { OrderStatus, ProductType } from "@/types/database";

export interface AutoCompleteOrderCandidate {
  id: string;
  order_status: string;
  updated_at?: string | null;
  order_items?:
    | {
        id?: string;
        product_type_snapshot?: string | null;
        custom_details?: Record<string, string | number | boolean | null> | null;
      }[]
    | null;
}

export function extractReadyAtIso(order: AutoCompleteOrderCandidate): string | null {
  const items = Array.isArray(order.order_items) ? order.order_items : [];
  for (const item of items) {
    const raw = item.custom_details?.service_ready_at ?? item.custom_details?.admin_ready_at;
    if (typeof raw === "string" && raw.trim()) return raw.trim();
  }
  return order.updated_at ?? null;
}

export async function syncAutoCompletedOrders<T extends AutoCompleteOrderCandidate>(
  orders: T[]
): Promise<T[]> {
  if (orders.length === 0) return orders;

  const now = new Date();
  const nowIso = now.toISOString();

  const updatesByOrderId = new Map<
    string,
    { overallStatus: OrderStatus; completedServices: Set<ProductType>; allServices: Map<ProductType, OrderStatus> }
  >();

  for (const order of orders) {
    const items = Array.isArray(order.order_items) ? order.order_items : [];
    const lifecycles = extractOrderServiceLifecycles(
      order.order_status as OrderStatus,
      items,
      order.updated_at
    );
    const present = (["seserahan", "undangan_digital"] as const).filter(
      (svc) => lifecycles[svc] !== null
    );

    if (present.length === 0) {
      if (order.order_status === "ready") {
        const readyAt = extractReadyAtIso(order);
        if (getOrderAutoCompleteInfo("ready", readyAt, now)?.isExpired) {
          updatesByOrderId.set(order.id, {
            overallStatus: "completed",
            completedServices: new Set(),
            allServices: new Map(),
          });
        }
      }
      continue;
    }

    const expiredServices = new Set<ProductType>();
    for (const svc of present) {
      const lc = lifecycles[svc]!;
      if (lc.status === "ready" && getOrderAutoCompleteInfo("ready", lc.readyAt, now)?.isExpired) {
        expiredServices.add(svc);
      }
    }

    if (expiredServices.size === 0) continue;

    const allServices = new Map<ProductType, OrderStatus>();
    for (const svc of present) {
      allServices.set(svc, expiredServices.has(svc) ? "completed" : lifecycles[svc]!.status);
    }
    const overallStatus = deriveOverallOrderStatus(Array.from(allServices.values()));
    updatesByOrderId.set(order.id, {
      overallStatus,
      completedServices: expiredServices,
      allServices,
    });
  }

  if (updatesByOrderId.size === 0) return orders;

  const appliedIds = new Set<string>();

  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const admin = createAdminClient();
    for (const order of orders) {
      const plan = updatesByOrderId.get(order.id);
      if (!plan) continue;

      if (plan.completedServices.has("undangan_digital")) {
        const openCheck = await admin
          .from("invitation_revisions")
          .select("id")
          .eq("order_id", order.id)
          .in("status", ["requested", "invoice_sent", "paid"])
          .limit(1);
        if (!isMissingRevisionsTableError(openCheck.error) && openCheck.data && openCheck.data.length > 0) {
          plan.completedServices.delete("undangan_digital");
          const currentDigital = plan.allServices.get("undangan_digital");
          if (currentDigital) plan.allServices.set("undangan_digital", "in_progress");
          plan.overallStatus = deriveOverallOrderStatus(Array.from(plan.allServices.values()));
          if (plan.completedServices.size === 0) continue;
        }
      }

      // Optimistically guard order_status first so a concurrent revision or cancellation is never overwritten.
      const { data: guardedOrders, error: orderErr } = await admin
        .from("orders")
        .update({ order_status: plan.overallStatus })
        .eq("id", order.id)
        .eq("order_status", order.order_status)
        .select("id");

      if (orderErr || !guardedOrders || guardedOrders.length === 0) continue;

      const items = Array.isArray(order.order_items) ? order.order_items : [];
      let itemFailed = false;

      for (const item of items) {
        if (!item.id) continue;
        const svc: ProductType =
          item.product_type_snapshot === "undangan_digital" ? "undangan_digital" : "seserahan";
        const prevDetails =
          item.custom_details && typeof item.custom_details === "object"
            ? { ...(item.custom_details as Record<string, string | number | boolean | null>) }
            : {};
        const isExpired = plan.completedServices.has(svc);
        const shouldStampSibling = !isExpired && !prevDetails.service_status;

        if (!isExpired && !shouldStampSibling) continue;

        prevDetails.service_status = plan.allServices.get(svc) ?? prevDetails.service_status ?? null;
        if (isExpired) {
          prevDetails.service_completed_by = "auto_3_days";
          prevDetails.service_completed_at = nowIso;
          if (svc === "undangan_digital") {
            delete prevDetails.permintaan_revisi_user;
            delete prevDetails.waktu_permintaan_revisi;
          }
          if (plan.overallStatus === "completed") {
            prevDetails.completed_by = "auto_3_days";
            prevDetails.completed_at = nowIso;
          }
        }

        const { error } = await admin
          .from("order_items")
          .update({ custom_details: prevDetails })
          .eq("id", item.id);
        if (error) itemFailed = true;
      }

      if (itemFailed) continue;
      appliedIds.add(order.id);
    }
  }

  return orders.map((order) => {
    if (!appliedIds.has(order.id)) return order;
    const plan = updatesByOrderId.get(order.id)!;
    const items = Array.isArray(order.order_items) ? order.order_items : null;
    const updatedItems = items
      ? items.map((it) => {
          const svc: ProductType =
            it.product_type_snapshot === "undangan_digital" ? "undangan_digital" : "seserahan";
          const isExpired = plan.completedServices.has(svc);
          const nextDetails: Record<string, string | number | boolean | null> = {
            ...(it.custom_details ?? {}),
          };
          if (plan.allServices.has(svc)) {
            nextDetails.service_status = plan.allServices.get(svc)!;
          }
          if (isExpired) {
            nextDetails.service_completed_by = "auto_3_days";
            nextDetails.service_completed_at = nowIso;
            if (svc === "undangan_digital") {
              delete nextDetails.permintaan_revisi_user;
              delete nextDetails.waktu_permintaan_revisi;
            }
            if (plan.overallStatus === "completed") {
              nextDetails.completed_by = "auto_3_days";
              nextDetails.completed_at = nowIso;
            }
          }
          return { ...it, custom_details: nextDetails };
        })
      : items;

    return {
      ...order,
      order_status: plan.overallStatus,
      ...(updatedItems ? { order_items: updatedItems } : {}),
    };
  });
}

export async function syncSingleAutoCompletedOrder<T extends AutoCompleteOrderCandidate>(
  order: T | null
): Promise<T | null> {
  if (!order) return null;
  const [synced] = await syncAutoCompletedOrders([order]);
  return synced ?? order;
}
