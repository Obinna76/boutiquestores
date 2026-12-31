import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Order } from "@/types/store";

/** No 0, 1, I, L, O or U, so the code is easy to read out and type. */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const LENGTH = 6;

/**
 * The buyer's private code for an order. Riders know the order code and the buyer's phone number, so those
 * two cannot prove who is asking. This code is only ever emailed to the buyer. It is worked out from a server
 * secret and never stored, so it cannot leak through an order. Null when the server has no secret.
 */
export function buyerCode(orderId: string): string | null {
  const secret = process.env.FIREBASE_PRIVATE_KEY;
  if (!secret) return null;
  const digest = createHmac("sha256", secret).update(`buyer-code:${orderId.toLowerCase()}`).digest();
  return Array.from({ length: LENGTH }, (_, i) => ALPHABET[digest.readUInt32BE(i * 4) % ALPHABET.length]).join("");
}

export interface BuyerProof {
  /** The signed-in user, from a checked token. */
  uid?: string;
  /** The code typed by someone who is not signed in. */
  code?: string;
}

export type ProofResult = { ok: true } | { ok: false; error: string };

/** Checks that the request comes from the buyer: signed in to the account that ordered, or holding the emailed code. */
export function checkBuyer(order: Pick<Order, "id" | "userId">, proof: BuyerProof): ProofResult {
  if (proof.uid && order.userId === proof.uid) return { ok: true };
  const typed = (proof.code ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase();
  if (!typed) return { ok: false, error: "Enter the private code from your order email." };
  const expected = buyerCode(order.id);
  if (expected && typed.length === expected.length && timingSafeEqual(Buffer.from(typed), Buffer.from(expected))) {
    return { ok: true };
  }
  return { ok: false, error: "That code is not right. Check your order email and try again." };
}
