"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { AdminTab } from "@/components/admin/AdminNav";
import { countOutstandingOrders } from "@/lib/collection/awaiting";
import { countWaitingByState } from "@/lib/collection/waiting";
import { fetchAdminOfficers } from "@/lib/officers/client";
import { fetchAdminRiders } from "@/lib/riders/client";
import { fetchOpenSupportChats } from "@/lib/support/admin-client";
import { useAdminStore } from "@/lib/store/admin-store";
import type { Order } from "@/types/store";

/** What is waiting for the admin in each section. */
export type AdminCounts = Partial<Record<AdminTab, number>> & {
  /** Seller orders still to be brought to a centre or paid for. Not the admin's own work. */
  yetToSubmit?: number;
};

const AdminCountsContext = createContext<AdminCounts>({});
export const AdminCountsProvider = AdminCountsContext.Provider;
export const useAdminCounts = () => useContext(AdminCountsContext);

const SUPPORT_POLL_MS = 5000;
const APPLICATIONS_CHANGED = "admin:applications-changed";

/** Call after approving, rejecting or deleting a rider or officer, so the menu counts stay right. */
export function refreshApplicationCounts(): void {
  window.dispatchEvent(new Event(APPLICATIONS_CHANGED));
}

/** Orders still waiting for money to arrive: Paystack not yet paid, or a bank transfer not yet confirmed. */
export function isAwaitingPayment(order: Order): boolean {
  return order.paymentStatus === "pending" || order.paymentStatus === "awaiting_transfer";
}

/** Works out the counts from the live orders and products, plus the applications and support chats. Call once, in the admin frame. */
export function useLoadAdminCounts(): AdminCounts {
  const orders = useAdminStore((s) => s.orders);
  const products = useAdminStore((s) => s.products);

  // Customers waiting for a specialist.
  const [support, setSupport] = useState(0);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const chats = await fetchOpenSupportChats();
        if (!cancelled) setSupport(chats.filter((chat) => chat.status === "waiting").length);
      } catch {
        // Offline or not signed in yet. The count stays at its last value.
      }
    }
    void load();
    const timer = window.setInterval(load, SUPPORT_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  // Rider and collection officer applications waiting for approval.
  const [riders, setRiders] = useState(0);
  const [officers, setOfficers] = useState(0);
  useEffect(() => {
    let active = true;
    function load() {
      fetchAdminRiders()
        .then((list) => active && setRiders(list.filter((r) => r.status === "pending").length))
        .catch(() => {});
      fetchAdminOfficers()
        .then((list) => active && setOfficers(list.filter((o) => o.status === "pending").length))
        .catch(() => {});
    }
    load();
    window.addEventListener(APPLICATIONS_CHANGED, load);
    return () => {
      active = false;
      window.removeEventListener(APPLICATIONS_CHANGED, load);
    };
  }, []);

  return useMemo(() => {
    const awaitingPayment = orders.filter(isAwaitingPayment);
    return {
      orders: orders.filter((o) => isAwaitingPayment(o) || o.trackingStatus === "order_placed").length,
      // Orders with at least one item the store posted itself (no seller).
      store_orders: awaitingPayment.filter((o) => o.items.some((item) => !item.sellerId)).length,
      confirm_payment: awaitingPayment.length,
      products: products.filter((p) => p.reviewStatus === "pending").length,
      support,
      // Seller goods brought to a centre, waiting for the store to confirm collection.
      collection: orders.reduce(
        (sum, o) => sum + Object.values(o.sellerDeliveries ?? {}).filter((d) => d.status === "at_collection_centre").length,
        0,
      ),
      yetToSubmit: countOutstandingOrders(orders),
      // Packages collected from centres, waiting for their state's delivery day.
      ready_delivery: [...countWaitingByState(orders).values()].reduce((sum, n) => sum + n, 0),
      riders,
      officers,
    };
  }, [orders, products, support, riders, officers]);
}
