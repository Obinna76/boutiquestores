/**
 * The delivery provider interface. Checkout and order code talk only to this, so the courier can be
 * changed by adding a provider module, without touching the order flow.
 *
 * Money: a provider only quotes and books. The buyer's delivery fee must be paid straight to the
 * courier's account. This site never holds it, so nothing here stores or moves delivery money.
 */

export interface DeliveryAddress {
  name: string;
  phone: string;
  email?: string;
  address: string;
  state: string;
}

export interface DeliveryQuoteInput {
  /** Where the parcel is picked up: the seller's shop state. */
  pickUpState: string;
  /** Where the parcel is delivered: the buyer's state. */
  destinationState: string;
  weightKg: number;
}

export interface DeliveryQuote {
  /** Courier fee before VAT, in naira. */
  fee: number;
  /** VAT on the fee, in naira. */
  vat: number;
  /** Everything the buyer pays for delivery, in naira. */
  total: number;
}

export interface ShipmentInput {
  /** Our order reference, one per parcel. The provider echoes it back. */
  orderRef: string;
  /** Groups parcels that belong to the same checkout. */
  batchRef: string;
  /** The seller's shop: where the courier collects the item. */
  pickup: DeliveryAddress;
  /** The buyer: where the courier delivers. */
  dropoff: DeliveryAddress;
  itemDescription: string;
  /** Declared value of the goods, in naira. */
  itemValue: number;
  weightKg: number;
  /** Cash on delivery amount in naira, when the buyer pays the courier on arrival. */
  cashOnDelivery?: number;
}

export interface ShipmentBooking {
  /** The courier's own order number, used for tracking and cancelling. */
  providerOrderNo: string;
}

export interface TrackingEvent {
  status: string;
  description: string;
  at: string;
}

export interface TrackingResult {
  providerOrderNo: string;
  status: string;
  history: TrackingEvent[];
}

export interface DeliveryProvider {
  readonly name: string;
  quote(input: DeliveryQuoteInput): Promise<DeliveryQuote>;
  createShipment(input: ShipmentInput): Promise<ShipmentBooking>;
  track(providerOrderNo: string): Promise<TrackingResult>;
  cancel(providerOrderNo: string, reason: string): Promise<void>;
}

/** An error from a courier, with a message that is safe to show to an admin. */
export class DeliveryError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "DeliveryError";
  }
}
