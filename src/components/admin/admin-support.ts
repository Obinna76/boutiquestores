"use client";

import { createContext, useContext, useMemo } from "react";
import { useLiveData } from "@/lib/data/use-live-data";
import { fetchSupportChats, type AdminSupportChat, type SupportChatList } from "@/lib/support/admin-client";

const CHECK_MS = 15_000;
const NO_CHATS: AdminSupportChat[] = [];

interface AdminSupport {
  chats: AdminSupportChat[];
  loadError: string | null;
  /** Checks for new activity now. Pass true to load every chat again, for example after deleting one. */
  refresh: (everything?: boolean) => Promise<void>;
}

const AdminSupportContext = createContext<AdminSupport>({ chats: NO_CHATS, loadError: null, refresh: async () => undefined });
export const AdminSupportProvider = AdminSupportContext.Provider;
export const useAdminSupport = () => useContext(AdminSupportContext);

/** One list of support chats for the menu count and the inbox. Call once, in the admin frame. */
export function useLoadAdminSupport(): AdminSupport {
  const { data, loadError, refresh } = useLiveData<SupportChatList>({
    enabled: true,
    intervalMs: CHECK_MS,
    fetchData: fetchSupportChats,
    failMessage: "Could not load chats.",
  });
  const chats = data?.chats ?? NO_CHATS;
  return useMemo(() => ({ chats, loadError, refresh }), [chats, loadError, refresh]);
}
