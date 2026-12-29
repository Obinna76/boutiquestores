import "server-only";
import { fezDelivery } from "@/lib/delivery/fez";
import type { DeliveryProvider } from "@/lib/delivery/provider";

/** The courier used for every delivery. Change this one line to switch couriers. */
export function getDeliveryProvider(): DeliveryProvider {
  return fezDelivery;
}

export type { DeliveryProvider, DeliveryQuote, DeliveryQuoteInput, ShipmentInput, ShipmentBooking, TrackingResult } from "@/lib/delivery/provider";
export { DeliveryError } from "@/lib/delivery/provider";
