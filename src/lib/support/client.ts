"use client";

import { getClientAuth } from "@/lib/firebase/client";

/** Browser calls for the customer side of live support. Uses the chat token, not a sign-in. */

export type SupportStatus = "waiting" | "live" | "closed";

export interface SupportMessage {
  id: string;
  from: "customer" | "admin" | "system";
  text: string;
  createdAt: string;
}

export interface StoredChat {
  chatId: string;
  token: string;
}

const STORAGE_KEY = "9ja-support-chat";

async function call<T>(path: string, token: string | null, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { "x-support-token": token } : {}),
      ...(init.headers ?? {}),
    },
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    const error = new Error(data.error ?? "Something went wrong.") as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return data;
}

export function loadStoredChat(): StoredChat | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredChat) : null;
  } catch {
    return null;
  }
}

export function saveStoredChat(chat: StoredChat | null) {
  try {
    if (chat) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(chat));
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be blocked. The chat still works until the page reloads.
  }
}

export interface GuestDetails {
  name: string;
  email: string;
}

/** True when a customer is signed in in this browser. Their account supplies name and email. */
export function isSignedInCustomer(): boolean {
  try {
    return Boolean(getClientAuth().currentUser);
  } catch {
    return false;
  }
}

export async function startSupportChat(message?: string, guest?: GuestDetails) {
  let authHeader: string | null = null;
  try {
    const user = getClientAuth().currentUser;
    if (user) authHeader = `Bearer ${await user.getIdToken()}`;
  } catch {
    authHeader = null;
  }
  return call<StoredChat & { status: SupportStatus; messages: SupportMessage[] }>("/api/support/chat", null, {
    method: "POST",
    headers: authHeader ? { Authorization: authHeader } : {},
    body: JSON.stringify({ message, ...(authHeader ? {} : guest ?? {}) }),
  });
}

export function pollSupportChat(chat: StoredChat, after?: string) {
  const query = after ? `?after=${encodeURIComponent(after)}` : "";
  return call<{ status: SupportStatus; messages: SupportMessage[] }>(
    `/api/support/chat/${chat.chatId}${query}`,
    chat.token,
  );
}

export function sendSupportMessage(chat: StoredChat, text: string) {
  return call<{ message: SupportMessage }>(`/api/support/chat/${chat.chatId}`, chat.token, {
    method: "POST",
    body: JSON.stringify({ action: "message", text }),
  });
}

export function endSupportChat(chat: StoredChat) {
  return call<{ ok: true }>(`/api/support/chat/${chat.chatId}`, chat.token, {
    method: "POST",
    body: JSON.stringify({ action: "close" }),
  });
}
