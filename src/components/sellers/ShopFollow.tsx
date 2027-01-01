"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useAccountStore } from "@/lib/store/account-store";
import { formatCompactCount } from "@/lib/utils/format-count";

interface Props {
  sellerId: string;
  /** The count when the page was loaded. */
  initialCount: number;
  /** Shown beside the follower count, such as the item count and state. */
  details: string[];
  /** Buttons that sit beside Follow. */
  children?: React.ReactNode;
}

/** The follower count and the Follow Store button on a shop page. */
export function ShopFollow({ sellerId, initialCount, details, children }: Props) {
  const status = useAccountStore((s) => s.status);
  const user = useAccountStore((s) => s.user);
  const isPartner = useAccountStore((s) => s.isPartner);
  const authOpen = useAccountStore((s) => s.authOpen);
  const openAuth = useAccountStore((s) => s.openAuth);
  const [following, setFollowing] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Follow was tapped while signed out. Done as soon as they sign in. */
  const wanted = useRef(false);

  const request = useCallback(
    async (next?: boolean) => {
      if (!user) return null;
      const response = await fetch(`/api/follows/${encodeURIComponent(sellerId)}`, {
        method: next === undefined ? "GET" : "POST",
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
        body: next === undefined ? undefined : JSON.stringify({ following: next }),
      });
      const data = (await response.json()) as { following?: boolean; followerCount?: number; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not save. Try again.");
      return data;
    },
    [sellerId, user],
  );

  const save = useCallback(
    async (next: boolean) => {
      setBusy(true);
      setError(null);
      try {
        const data = await request(next);
        if (!data) return;
        setFollowing(next);
        if (typeof data.followerCount === "number") setCount(data.followerCount);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save. Try again.");
      } finally {
        setBusy(false);
      }
    },
    [request],
  );

  useEffect(() => {
    // Closing the login form without signing in drops the follow.
    if (status === "signed_out" && !authOpen) wanted.current = false;
  }, [status, authOpen]);

  useEffect(() => {
    if (status !== "signed_in" || !user || isPartner) return;
    let active = true;
    const followNow = wanted.current;
    wanted.current = false;
    request(followNow ? true : undefined)
      .then((data) => {
        if (!active || !data) return;
        setFollowing(data.following === true);
        if (typeof data.followerCount === "number") setCount(data.followerCount);
      })
      .catch((err: unknown) => console.error("[follows]", err));
    return () => {
      active = false;
    };
  }, [status, user, isPartner, request]);

  function handleClick() {
    if (status === "loading") return;
    if (!user) {
      wanted.current = true;
      openAuth("login");
      return;
    }
    void save(!shownFollowing);
  }

  // Signing out clears the button without another request.
  const shownFollowing = status === "signed_in" && following;

  return (
    <>
      <p className="mt-1 text-xs text-[#5D5952] sm:text-sm">
        <strong className="font-bold text-[#111111]">{formatCompactCount(count)}</strong> {count === 1 ? "follower" : "followers"}
        {details.map((detail) => (
          <span key={detail}> · {detail}</span>
        ))}
      </p>
      <div className="mt-3 flex items-center gap-2">
        {/* Registered businesses cannot shop, so they have nothing to follow. */}
        {!isPartner && (
          <button
            type="button"
            onClick={handleClick}
            disabled={busy}
            aria-pressed={shownFollowing}
            className={`inline-flex h-11 min-w-40 items-center justify-center gap-2 rounded-lg border px-6 text-sm font-semibold transition disabled:opacity-70 ${
              shownFollowing
                ? "border-[#55198B] bg-white text-[#55198B] hover:bg-[#F6EFFC]"
                : "border-[#55198B] bg-[#55198B] text-white hover:bg-[#431370]"
            }`}
          >
            {shownFollowing && <Check className="h-4 w-4" aria-hidden />}
            {shownFollowing ? "Following" : "Follow Store"}
          </button>
        )}
        {children}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-rose-700">
          {error}
        </p>
      )}
    </>
  );
}
