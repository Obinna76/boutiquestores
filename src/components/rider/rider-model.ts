import { getClientAuth } from "@/lib/firebase/client";
import { stateName } from "@/lib/constants/nigeria-states";

export type RiderStatus = "available" | "to_pickup" | "transit" | "out" | "delivered";

export interface RiderPackage {
  orderId: string;
  orderCode: string;
  sellerId: string;
  sellerName: string;
  /** "handover": interstate bucket from the bus company. "shop": single same-state pickup from the seller's shop. */
  kind: "handover" | "shop";
  items: string[];
  buyerName: string;
  buyerPhone: string;
  buyerState: string;
  address: string;
  note: string;
  shopName?: string;
  shopAddress?: string;
  destState?: string;
  bucketDate?: string;
  company?: string;
  status: RiderStatus;
}

/** A group of interstate packages that left the collection centre together on the same bus company and date. */
export interface RiderBucket {
  key: string;
  company: string;
  bucketDate: string;
  destState: string;
  packages: RiderPackage[];
}

/** Buckets are identified by company, date and destination, so one bucket has one key. */
export function bucketKeyOf(pkg: Pick<RiderPackage, "company" | "bucketDate" | "destState">): string {
  return [pkg.company ?? "", pkg.bucketDate ?? "", pkg.destState ?? ""].join("|");
}

/** Groups interstate packages into buckets. Single shop pickups are not buckets and are ignored. */
export function groupBuckets(list: RiderPackage[]): RiderBucket[] {
  const map = new Map<string, RiderBucket>();
  for (const pkg of list) {
    if (pkg.kind !== "handover") continue;
    const key = bucketKeyOf(pkg);
    const bucket = map.get(key) ?? {
      key,
      company: pkg.company ?? "Bus company",
      bucketDate: pkg.bucketDate ?? "",
      destState: pkg.destState ?? "",
      packages: [],
    };
    bucket.packages.push(pkg);
    map.set(key, bucket);
  }
  return [...map.values()];
}

export function statusLabel(pkg: Pick<RiderPackage, "status">): string {
  switch (pkg.status) {
    case "available":
      return "Open";
    case "to_pickup":
      return "To collect";
    case "transit":
      return "With you";
    case "out":
      return "Out for delivery";
    case "delivered":
      return "Delivered";
  }
}

export function statusTone(pkg: Pick<RiderPackage, "status">): "todo" | "moving" | "done" {
  if (pkg.status === "delivered") return "done";
  return pkg.status === "transit" || pkg.status === "out" ? "moving" : "todo";
}

/** What the rider does next with this package. */
export function nextStepOf(pkg: Pick<RiderPackage, "status">): string {
  switch (pkg.status) {
    case "available":
      return "Accept to take this delivery";
    case "to_pickup":
      return "Collect from the shop";
    case "transit":
      return "Start the delivery";
    case "out":
      return "Hand it to the buyer";
    case "delivered":
      return "Delivered";
  }
}

function joinPlace(...parts: (string | undefined)[]): string {
  return parts.filter((part) => !!part?.trim()).join(", ");
}

export function shopPlace(pkg: RiderPackage): string {
  return joinPlace(pkg.shopName, pkg.shopAddress) || "The shop";
}

export function buyerPlace(pkg: RiderPackage): string {
  return joinPlace(pkg.address, stateLabel(pkg.buyerState)) || "No address given";
}

/** Where the rider is heading now: the shop until it is collected, then the buyer. */
export function destinationOf(pkg: RiderPackage): string {
  return pkg.kind === "shop" && (pkg.status === "to_pickup" || pkg.status === "available") ? shopPlace(pkg) : buyerPlace(pkg);
}

/** A Google Maps search for a place. */
export function mapsUrl(place: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}

/** A state's name from its id. Text that is already a name is kept. */
export function stateLabel(state: string | undefined): string {
  return stateName(state) || state || "";
}

/** The rider's open deliveries, most advanced first: out for delivery, then on the way, then to collect. */
export function openDeliveries(list: RiderPackage[]): RiderPackage[] {
  const order: RiderStatus[] = ["out", "transit", "to_pickup"];
  return list.filter((p) => order.includes(p.status)).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
}

export function deliveryHref(pkg: Pick<RiderPackage, "orderId" | "sellerId">): string {
  return `/ride/delivery/${encodeURIComponent(pkg.orderId)}/${encodeURIComponent(pkg.sellerId)}`;
}

export function bucketHref(key: string): string {
  return `/ride/bucket/${encodeURIComponent(key)}`;
}

export async function riderFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please sign in again.");
  const token = await user.getIdToken();
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Request failed.");
  return data;
}

export interface RiderPackageList {
  packages: RiderPackage[];
  /** When this list was loaded, for asking only what changed since. */
  asOf: string;
}

/** Puts the packages of changed orders in place of the old ones. An offer another rider took has none left, so it goes. */
export function mergePackages(current: RiderPackage[], changed: RiderPackage[], changedOrderIds: string[]): RiderPackage[] {
  if (changedOrderIds.length === 0) return current;
  const replaced = new Set(changedOrderIds);
  const placed = new Set<string>();
  const list: RiderPackage[] = [];
  for (const pkg of current) {
    if (!replaced.has(pkg.orderId)) {
      list.push(pkg);
    } else if (!placed.has(pkg.orderId)) {
      placed.add(pkg.orderId);
      list.push(...changed.filter((p) => p.orderId === pkg.orderId));
    }
  }
  return [...list, ...changed.filter((p) => !placed.has(p.orderId))];
}

/** The rider's packages. With the list already on screen, only packages on changed orders are fetched. */
export async function fetchRiderPackages(current?: RiderPackageList | null): Promise<RiderPackageList> {
  const query = current ? `?since=${encodeURIComponent(current.asOf)}` : "";
  const data = await riderFetch<RiderPackageList & { changedOrderIds?: string[] }>(`/api/rider/packages${query}`);
  // The server sends everything when the last check was too long ago.
  if (!current || !data.changedOrderIds) return { packages: data.packages, asOf: data.asOf };
  return { packages: mergePackages(current.packages, data.packages, data.changedOrderIds), asOf: data.asOf };
}
