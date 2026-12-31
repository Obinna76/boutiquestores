"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** After this long, the next refresh loads everything again, in case something was deleted or renamed. */
const FULL_RELOAD_MS = 2 * 60 * 60_000;

/**
 * Loads data once, then keeps it fresh by asking only for what changed.
 * Refreshing pauses while the tab is hidden and catches up when it is opened again.
 *
 * `fetchData` gets the data already on screen, or null when everything should be loaded. It must not change between renders.
 */
export function useLiveData<T>({
  enabled,
  intervalMs,
  fetchData,
  failMessage,
}: {
  enabled: boolean;
  intervalMs: number;
  fetchData: (current: T | null) => Promise<T>;
  failMessage: string;
}) {
  const [data, setData] = useState<T | null>(null);
  /** True once the first load has finished, even if it failed. */
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const current = useRef<{ data: T; fullAt: number } | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  /** Goes up when the page closes or the user signs out, so a late answer is ignored. */
  const session = useRef(0);

  /** Refreshes run one after another, so an older answer never replaces a newer one. Rejects if the load fails. */
  const refresh = useCallback(
    (everything = false): Promise<void> => {
      const mine = session.current;
      const run = async () => {
        if (mine !== session.current) return;
        const known = current.current;
        const partial = known && !everything && Date.now() - known.fullAt < FULL_RELOAD_MS ? known : null;
        const next = await fetchData(partial?.data ?? null);
        if (mine !== session.current) return;
        current.current = { data: next, fullAt: partial?.fullAt ?? Date.now() };
        setData(next);
        setLoadError(null);
      };
      const result = queue.current.then(run);
      queue.current = result.catch(() => undefined);
      return result;
    },
    [fetchData],
  );

  useEffect(() => {
    if (!enabled) return;
    const mine = session.current;
    const refreshQuietly = () => {
      refresh()
        .catch((err: unknown) => {
          if (mine === session.current) setLoadError(err instanceof Error ? err.message : failMessage);
        })
        .finally(() => {
          if (mine === session.current) setLoaded(true);
        });
    };
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") refreshQuietly();
    };
    refreshQuietly();
    const timer = window.setInterval(refreshIfVisible, intervalMs);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      session.current += 1;
      current.current = null;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [enabled, intervalMs, refresh, failMessage]);

  return { data, loaded, loadError, refresh };
}
