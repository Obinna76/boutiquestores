"use client";

import { getClientAuth } from "@/lib/firebase/client";
import { mergeById } from "@/lib/data/changed-since";
import type { SupportMessage, SupportStatus } from "@/lib/support/client";

/** Browser calls for the admin inbox. Sends the signed-in admin's ID token. */

export interface AdminSupportChat {
  id: string;
  status: SupportStatus;
  createdAt: string;
  updatedAt: string;
  lastMessage: string;
  adminUid: string | null;
  customerName: string;
  customerEmail: string;
  customerIsAccount: boolean;
}

async function authedFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please sign in as an admin first.");
  const token = await user.getIdToken();
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data;
}

export interface SupportChatList {
  chats: AdminSupportChat[];
  /** When this list was loaded, for asking only what changed since. */
  asOf: string;
}

/** Chats are removed 24 hours after their last activity. */
const CHAT_LIFE_MS = 24 * 60 * 60_000;

/** The open chats, newest activity first. With the list already on screen, only chats with new activity are fetched. */
export async function fetchSupportChats(current: SupportChatList | null): Promise<SupportChatList> {
  const query = current ? `?since=${encodeURIComponent(current.asOf)}` : "";
  const data = await authedFetch<SupportChatList & { everything: boolean }>(`/api/admin/support/chats${query}`);
  if (!current || data.everything) return { chats: data.chats, asOf: data.asOf };
  const oldest = new Date(Date.parse(data.asOf) - CHAT_LIFE_MS).toISOString();
  const chats = mergeById(current.chats, data.chats)
    .filter((chat) => chat.updatedAt >= oldest)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { chats, asOf: data.asOf };
}

export async function fetchAdminSupportChat(chatId: string, after?: string) {
  const query = after ? `?after=${encodeURIComponent(after)}` : "";
  return authedFetch<{ chat: AdminSupportChat; messages: SupportMessage[] }>(
    `/api/admin/support/chats/${chatId}${query}`,
  );
}

/** Permanently deletes one chat and its messages. */
export async function deleteSupportChat(chatId: string) {
  return authedFetch<{ ok: true }>(`/api/admin/support/chats/${chatId}`, { method: "DELETE" });
}

export async function runSupportAction(chatId: string, body: { action: "join" | "close" } | { action: "reply"; text: string }) {
  return authedFetch<{ ok: true }>(`/api/admin/support/chats/${chatId}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}
