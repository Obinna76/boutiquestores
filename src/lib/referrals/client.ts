"use client";

import { SITE_URL } from "@/lib/constants/site";
import type { User } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase/client";
import { REFERRAL_WINDOW_DAYS, parseReferralCode, type MyReferrals } from "@/lib/referrals/model";

const STORAGE_KEY = "boutique-referral-code";

class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: { user?: User; method?: string; body?: unknown } = {}): Promise<T> {
  const user = init.user ?? getClientAuth().currentUser;
  if (!user) throw new RequestError("Please log in first.", 401);
  const token = await user.getIdToken();
  const response = await fetch(path, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new RequestError(data.error ?? "Something went wrong. Try again.", response.status);
  return data;
}

/** The friend's code from a link opened in the last 30 days, or "". */
export function savedReferralCode(): string {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as { code?: string; savedAt?: number } | null;
    const fresh = saved?.savedAt && Date.now() - saved.savedAt < REFERRAL_WINDOW_DAYS * 24 * 60 * 60 * 1000;
    return fresh && saved.code ? (parseReferralCode(saved.code) ?? "") : "";
  } catch {
    return "";
  }
}

export function saveReferralCode(code: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ code, savedAt: Date.now() }));
  } catch {
    // Storage can be blocked. The code can still be typed on the Refer & Earn page.
  }
}

export function clearReferralCode(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear when storage is blocked.
  }
}

/** Returns the clean code when it exists. Throws a message for the form when it doesn't. */
export async function checkReferralCode(input: string): Promise<string> {
  const code = parseReferralCode(input);
  if (!code) throw new Error("That referral code is not valid. Check it, or leave it empty.");
  const response = await fetch(`/api/referrals/code/${code}`);
  if (response.status === 404) throw new Error("We could not find that referral code. Check it, or leave it empty.");
  if (!response.ok) throw new Error("Could not check the referral code. Try again.");
  return code;
}

export async function claimReferralCode(code: string): Promise<string> {
  return (await request<{ referrerName: string }>("/api/referrals/claim", { method: "POST", body: { code } })).referrerName;
}

/**
 * After sign-in: uses the code from a link the visitor opened earlier. The saved code is dropped once the
 * server has decided either way, and kept only when the request itself failed, so it is tried again.
 */
export async function claimSavedReferral(user: User): Promise<void> {
  const code = savedReferralCode();
  if (!code) return;
  try {
    await request("/api/referrals/claim", { user, method: "POST", body: { code } });
    clearReferralCode();
  } catch (error) {
    if (error instanceof RequestError && error.status >= 400 && error.status < 500 && error.status !== 401) clearReferralCode();
  }
}

export function fetchMyReferrals(): Promise<MyReferrals> {
  return request<MyReferrals>("/api/referrals/me");
}

export async function fetchMyReferralCode(): Promise<string> {
  return (await request<{ code: string }>("/api/referrals/code")).code;
}

export interface WalletSummary {
  balanceKobo: number;
  /** Wallet money inside the customer's own unpaid orders. */
  heldKobo: number;
}

export function fetchWallet(): Promise<WalletSummary> {
  return request<WalletSummary>("/api/wallet");
}

export async function releaseHeldWallet(): Promise<number> {
  return (await request<{ released: number }>("/api/wallet/release", { method: "POST" })).released;
}

/** The short link people share. "www." is dropped because the short address redirects there. */
export function referralLink(code: string): string {
  // The www address itself, not the bare domain, which redirects. Link previews need the page to answer directly.
  return `${SITE_URL}/${code}`;
}

/** The message sent along with a customer's link. */
export function referralMessage(code: string): string {
  return `Shop clothes, shoes, bags and more with me on 9ja Boutique Stores. Join with my link: ${referralLink(code)}`;
}
