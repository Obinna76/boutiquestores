"use client";

let offsetMs = 0;
let loading: Promise<void> | null = null;

/**
 * Works out how far this computer's clock is from the server's. Asked once per page load.
 * Without an answer, the computer's own clock is used.
 */
export function loadServerClock(): Promise<void> {
  loading ??= (async () => {
    try {
      const sentAt = Date.now();
      const response = await fetch("/api/time", { cache: "no-store", signal: AbortSignal.timeout(4000) });
      const { now } = (await response.json()) as { now?: unknown };
      if (typeof now === "number") offsetMs = now - (sentAt + Date.now()) / 2;
    } catch {
      loading = null;
    }
  })();
  return loading;
}

/** The current time by the server's clock. Call `loadServerClock` first. */
export function serverNow(): number {
  return Date.now() + offsetMs;
}
