import { Bike, Bus, Car, Truck, Warehouse, type LucideIcon } from "lucide-react";

const VEHICLES: Record<string, LucideIcon> = { bike: Bike, car: Car, van: Truck, bus: Bus };

/** The picture on a partner's round badge: a rider's vehicle, or a warehouse for a collection officer. Sellers keep the hanger. */
export function badgeIcon(role: "seller" | "rider" | "collection", vehicle?: string): LucideIcon | undefined {
  if (role === "seller") return undefined;
  return role === "rider" ? (VEHICLES[vehicle ?? ""] ?? Bike) : Warehouse;
}
