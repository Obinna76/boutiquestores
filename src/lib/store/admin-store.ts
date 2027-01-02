"use client";

import { create } from "zustand";
import { DEFAULT_BANK_TRANSFER } from "@/lib/constants/checkout";
import { STORE_INFO } from "@/lib/constants/store";
import {
  saveProduct,
  saveProductOnGoogle,
  saveProductPublished,
  saveProductVariants,
  saveStoreSettings,
  sendClearAllOrders,
  sendOrderDelete,
  sendOrderUpdate,
  subscribeToStoreSettings,
  syncAdminOrders,
  syncAdminProducts,
} from "@/lib/data/admin-sync";
import { nairaToKobo } from "@/lib/utils/currency";
import type {
  CarrierInfo,
  Order,
  PaymentStatus,
  Product,
  StoreSettings,
  TrackingStatus,
} from "@/types/store";

interface AdminStoreState {
  products: Product[];
  productsLoaded: boolean;
  /** Set when the products could not be loaded or stopped updating. */
  productsError: string | null;
  orders: Order[];
  /** True once the first orders snapshot has arrived, or the sync failed. */
  ordersLoaded: boolean;
  /** Set when the orders could not be loaded or stopped updating. */
  ordersError: string | null;
  settings: StoreSettings;
  /** False until the saved settings arrive. Until then `settings` holds placeholder defaults. */
  settingsLoaded: boolean;
  syncError: string | null;
  startSync: () => () => void;
  /** Takes a deleted seller's products off the screen. */
  forgetSellerProducts: (sellerId: string) => void;
  updateVariantStock: (productId: string, sku: string, stock: number) => void;
  toggleProductPublished: (productId: string) => void;
  toggleProductOnGoogle: (productId: string) => void;
  /** Rejects with a message if the save fails, so the form can stay open. */
  addProduct: (product: Product) => Promise<void>;
  updateProduct: (product: Product) => Promise<void>;
  updateSettings: (partial: Partial<StoreSettings>) => Promise<void>;
  updatePaymentStatus: (orderId: string, paymentStatus: PaymentStatus) => Promise<void>;
  /** Deletes one order. Rejects with a message if the server refuses. */
  deleteOrder: (orderId: string) => Promise<void>;
  /** Deletes every order. Resolves with the number removed. */
  clearAllOrders: () => Promise<number>;
  pushTrackingCheckpoint: (params: {
    orderId: string;
    status: TrackingStatus;
    location: string;
    note?: string;
    estimatedDelivery?: string;
    carrierInfo?: CarrierInfo;
  }) => Promise<void>;
  handToTransport: (params: { orderId: string; carrierInfo: CarrierInfo; inTransitLocation: string }) => Promise<void>;
}

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: STORE_INFO.name,
  whatsappNumber: STORE_INFO.whatsappNumber,
  enuguDeliveryFeeKobo: nairaToKobo(2500),
  interstateDeliveryFeeKobo: nairaToKobo(5500),
  bankTransfer: DEFAULT_BANK_TRANSFER,
  announcementBanner: "Delivery to every state in Nigeria",
  isStoreOpen: true,
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Save failed.";
}

/**
 * Admin store backed by Firestore. Products, orders, and settings are live-synced.
 * Product and settings edits are written directly (rules allow admins only).
 * Order changes go through the server, because orders are read-only from the browser.
 */
export const useAdminStore = create<AdminStoreState>()((set, get) => {
  const report = (error: unknown) => {
    console.error("[admin-store]", error);
    set({ syncError: errorMessage(error) });
  };

  /** Takes deleted orders off the screen. Set while the orders are syncing. */
  let removeOrders: (orderIds: string[]) => void = () => undefined;
  let removeProducts: (productIds: string[]) => void = () => undefined;
  /** Shows a product change at once, before it is saved. */
  let previewProduct: (product: Product) => void = () => undefined;

  return {
    products: [],
    productsLoaded: false,
    productsError: null,
    orders: [],
    ordersLoaded: false,
    ordersError: null,
    settings: DEFAULT_SETTINGS,
    settingsLoaded: false,
    syncError: null,

    startSync: () => {
      const onError = (error: Error) => report(error);
      const productSync = syncAdminProducts(
        (products) => set({ products, productsLoaded: true, productsError: null, syncError: null }),
        (error: Error) => {
          report(error);
          set({ productsError: errorMessage(error) });
        },
      );
      removeProducts = productSync.remove;
      previewProduct = productSync.preview;
      const unsubSettings = subscribeToStoreSettings(
        (settings) => set({ settings: settings ?? DEFAULT_SETTINGS, settingsLoaded: true }),
        onError,
      );
      const orderSync = syncAdminOrders(
        (orders) => set({ orders, ordersLoaded: true, ordersError: null }),
        (error: Error) => {
          report(error);
          set({ ordersLoaded: true, ordersError: errorMessage(error) });
        },
      );
      removeOrders = orderSync.remove;
      return () => {
        productSync.stop();
        unsubSettings();
        orderSync.stop();
        // Customer details do not stay in memory after sign-out.
        set({ orders: [], ordersLoaded: false, ordersError: null });
      };
    },

    updateVariantStock: (productId, sku, stock) => {
      const product = get().products.find((p) => p.id === productId);
      if (!product) return;
      const variants = product.variants.map((variant) =>
        variant.sku === sku ? { ...variant, stock: Math.max(0, stock) } : variant,
      );
      // Shown at once, so quick taps on + and − count up from the number on screen.
      previewProduct({ ...product, variants });
      saveProductVariants(productId, variants).catch(report);
    },

    toggleProductPublished: (productId) => {
      const product = get().products.find((p) => p.id === productId);
      if (!product) return;
      previewProduct({ ...product, isPublished: !product.isPublished });
      saveProductPublished(productId, !product.isPublished).catch(report);
    },

    toggleProductOnGoogle: (productId) => {
      const product = get().products.find((p) => p.id === productId);
      if (!product) return;
      previewProduct({ ...product, onGoogle: !product.onGoogle });
      saveProductOnGoogle(productId, !product.onGoogle).catch(report);
    },

    addProduct: (product) => saveProduct(product),

    updateProduct: (product) => saveProduct(product),

    forgetSellerProducts: (sellerId) =>
      removeProducts(get().products.filter((p) => p.sellerId === sellerId).map((p) => p.id)),

    updateSettings: async (partial) => {
      const next = { ...get().settings, ...partial };
      await saveStoreSettings(next);
      set({ settings: next });
    },

    deleteOrder: async (orderId) => {
      await sendOrderDelete(orderId);
      removeOrders([orderId]);
    },

    clearAllOrders: async () => {
      const listed = get().orders.map((order) => order.id);
      const removed = await sendClearAllOrders();
      removeOrders(listed);
      return removed;
    },

    updatePaymentStatus: async (orderId, paymentStatus) => {
      await sendOrderUpdate(orderId, { type: "payment", paymentStatus });
    },

    handToTransport: async ({ orderId, carrierInfo, inTransitLocation }) => {
      await sendOrderUpdate(orderId, { type: "handed_to_transport", carrierInfo, inTransitLocation });
    },

    pushTrackingCheckpoint: async ({ orderId, status, location, note, estimatedDelivery, carrierInfo }) => {
      await sendOrderUpdate(orderId, {
        type: "checkpoint",
        status,
        location,
        note,
        estimatedDelivery,
        carrierInfo,
      });
    },
  };
});
