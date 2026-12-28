"use client";

import { create } from "zustand";
import { subscribeToStoreSettings } from "@/lib/data/admin-sync";
import { isFirebaseClientConfigured } from "@/lib/firebase/client";

interface StoreStatus {
  /** Open until the saved settings say otherwise. The server makes the final check when an order is placed. */
  isOpen: boolean;
  notice: string;
}

/** The "open for online orders" switch and the notice from the admin's Settings. */
export const useStoreStatus = create<StoreStatus>()(() => ({ isOpen: true, notice: "" }));

/** Keeps the status live while the storefront is open. Returns the unsubscribe function. */
export function watchStoreStatus(): () => void {
  if (!isFirebaseClientConfigured()) return () => {};
  return subscribeToStoreSettings(
    (settings) =>
      useStoreStatus.setState({
        isOpen: settings?.isStoreOpen !== false,
        notice: settings?.announcementBanner?.trim() ?? "",
      }),
    () => {
      // Keep the last known status if settings can't be read. The server still checks each order.
    },
  );
}
