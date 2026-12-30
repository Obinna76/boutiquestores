"use client";

import { useEffect } from "react";
import { create } from "zustand";

interface WorkspaceBadgeState {
  /** Waiting counts by navigation item, e.g. { orders: 2 }. */
  counts: Record<string, number>;
  setCounts: (counts: Record<string, number>) => void;
}

/** Counts the workspace pages publish so the navigation can show what is waiting. */
export const useWorkspaceBadges = create<WorkspaceBadgeState>()((set) => ({
  counts: {},
  setCounts: (counts) => set({ counts }),
}));

/** Publishes one page's waiting count under a navigation item. */
export function usePublishBadge(key: string, count: number) {
  useEffect(() => {
    const { counts, setCounts } = useWorkspaceBadges.getState();
    if ((counts[key] ?? 0) !== count) setCounts({ ...counts, [key]: count });
  }, [key, count]);
}
