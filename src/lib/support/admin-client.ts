"use client";

import { getClientAuth } from "@/lib/firebase/client";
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

export async function fetchOpenSupportChats(): Promise<AdminSupportChat[]> {
  return (await authedFetch<{ chats: AdminSupportChat[] }>("/api/admin/support/chats")).chats;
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
