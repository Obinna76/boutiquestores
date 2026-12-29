import "server-only";
import {
  DeliveryError,
  type DeliveryAddress,
  type DeliveryProvider,
  type DeliveryQuote,
  type DeliveryQuoteInput,
  type ShipmentBooking,
  type ShipmentInput,
  type TrackingResult,
} from "@/lib/delivery/provider";

/**
 * Fez Delivery client. Docs: https://fez-delivery-co.gitbook.io/fezcorporate-api-docs
 *
 * Reads its settings from the environment (never hardcode them):
 * - FEZ_USER_ID, FEZ_PASSWORD: the business login used to get a bearer token.
 * - FEZ_BASE_URL: optional. Defaults to the sandbox; set the production URL when Fez gives it.
 *
 * Open points, confirm with Fez before going live:
 * - The exact Authorization header format (this client sends "Bearer <token>").
 * - Whether the buyer's delivery fee is paid to our business wallet or to the courier's account.
 */

const DEFAULT_BASE_URL = "https://apisandbox.fezdelivery.co/v1";

interface Session {
  token: string;
  secretKey: string;
  /** Epoch ms when the token stops being valid. */
  expiresAt: number;
}

let session: Session | null = null;

function config() {
  const userId = process.env.FEZ_USER_ID;
  const password = process.env.FEZ_PASSWORD;
  if (!userId || !password) {
    throw new DeliveryError("Fez login is not configured. Set FEZ_USER_ID and FEZ_PASSWORD.", 500);
  }
  return { userId, password, baseUrl: (process.env.FEZ_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, "") };
}

/** Reads a JSON response, turning Fez's error shape into a DeliveryError. */
async function readJson(response: Response): Promise<Record<string, unknown>> {
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const description = typeof body.description === "string" ? body.description : `Fez request failed (${response.status}).`;
    throw new DeliveryError(description, response.status);
  }
  return body;
}

async function login(): Promise<Session> {
  const { userId, password, baseUrl } = config();
  const response = await fetch(`${baseUrl}/user/authenticate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: userId, password }),
    cache: "no-store",
  });
  const body = await readJson(response);
  const auth = body.authDetails as { authToken?: string; expireToken?: string | number } | undefined;
  const org = body.orgDetails as Record<string, unknown> | undefined;
  const secretKey = org?.["secret-key"];
  if (!auth?.authToken || typeof secretKey !== "string") {
    throw new DeliveryError("Fez login returned no token.", 502);
  }
  // Refresh a minute early so a request never goes out with an expired token.
  const expiresAt = auth.expireToken ? new Date(auth.expireToken).getTime() - 60_000 : Date.now() + 10 * 60_000;
  return { token: auth.authToken, secretKey, expiresAt: Number.isFinite(expiresAt) ? expiresAt : Date.now() + 10 * 60_000 };
}

async function currentSession(): Promise<Session> {
  if (!session || session.expiresAt <= Date.now()) session = await login();
  return session;
}

/** Sends an authenticated request. A 401 means the token expired, so log in again once. */
async function fez(path: string, init: { method: "GET" | "POST"; body?: unknown }): Promise<Record<string, unknown>> {
  const send = async (s: Session) =>
    fetch(`${config().baseUrl}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${s.token}`,
        "secret-key": s.secretKey,
        "Content-Type": "application/json",
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });

  let response = await send(await currentSession());
  if (response.status === 401) {
    session = await login();
    response = await send(session);
  }
  return readJson(response);
}

function num(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** Fez wants whole kilograms, at least 1. */
function wholeKg(weight: number): number {
  return Math.max(1, Math.ceil(weight));
}

function pickupFields(pickup: DeliveryAddress) {
  return {
    pickUpAddress: pickup.address,
    pickUpState: pickup.state,
    senderName: pickup.name,
    senderPhone: pickup.phone,
    senderAddress: pickup.address,
  };
}

function recipientFields(dropoff: DeliveryAddress) {
  return {
    recipientName: dropoff.name,
    recipientPhone: dropoff.phone,
    recipientEmail: dropoff.email || undefined,
    recipientAddress: dropoff.address,
    recipientState: dropoff.state,
  };
}

export const fezDelivery: DeliveryProvider = {
  name: "Fez Delivery",

  async quote(input: DeliveryQuoteInput): Promise<DeliveryQuote> {
    const body = await fez("/order/cost", {
      method: "POST",
      body: {
        state: input.destinationState,
        pickUpState: input.pickUpState,
        weight: wholeKg(input.weightKg),
      },
    });
    const cost = body.cost as { cost?: unknown } | undefined;
    const vat = body.vat as { vatAmount?: unknown } | undefined;
    return {
      fee: num(cost?.cost),
      vat: num(vat?.vatAmount),
      total: num(body.totalCost),
    };
  },

  async createShipment(input: ShipmentInput): Promise<ShipmentBooking> {
    const order: Record<string, unknown> = {
      uniqueID: input.orderRef,
      BatchID: input.batchRef,
      ...recipientFields(input.dropoff),
      ...pickupFields(input.pickup),
      itemDescription: input.itemDescription,
      valueOfItem: String(input.itemValue),
      weight: wholeKg(input.weightKg),
      isItemCod: input.cashOnDelivery !== undefined,
      ...(input.cashOnDelivery !== undefined ? { cashOnDeliveryAmount: input.cashOnDelivery } : {}),
    };
    const body = await fez("/order", { method: "POST", body: [order] });
    const orderNos = body.orderNos as Record<string, unknown> | undefined;
    const providerOrderNo = orderNos?.[input.orderRef];
    if (typeof providerOrderNo !== "string" && typeof providerOrderNo !== "number") {
      throw new DeliveryError("Fez accepted the request but returned no order number.", 502);
    }
    return { providerOrderNo: String(providerOrderNo) };
  },

  async track(providerOrderNo: string): Promise<TrackingResult> {
    const body = await fez(`/order/track/${encodeURIComponent(providerOrderNo)}`, { method: "GET" });
    const order = (body.order as Record<string, unknown> | undefined) ?? {};
    const history = Array.isArray(body.history) ? (body.history as Record<string, unknown>[]) : [];
    return {
      providerOrderNo,
      status: String(order.orderStatus ?? ""),
      history: history.map((event) => ({
        status: String(event.orderStatus ?? ""),
        description: String(event.statusDescription ?? ""),
        at: String(event.statusCreationDate ?? ""),
      })),
    };
  },

  async cancel(providerOrderNo: string, reason: string): Promise<void> {
    await fez("/order/cancel", {
      method: "POST",
      body: { orderNo: providerOrderNo, reason: reason.slice(0, 255) },
    });
  },
};
