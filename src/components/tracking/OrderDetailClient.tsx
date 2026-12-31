"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { TrackField, trackButtonClass } from "@/components/tracking/TrackField";
import { OrderTrackingView } from "@/components/tracking/OrderTrackingView";
import { DashMotion, FadeSection, Skeleton } from "@/components/ui/motion";
import { fetchMyOrder, getTrackingSession, lookupOrder, saveTrackingSession } from "@/lib/tracking/order-lookup";
import { useAccountStore } from "@/lib/store/account-store";
import type { Order } from "@/types/store";

interface OrderDetailClientProps {
  orderId: string;
  /** "summary" is the order page; "details" is the full history page. */
  view?: "summary" | "details";
}

type LoadState =
  | { status: "loading" }
  | { status: "ready"; order: Order }
  /** `message` is set when loading failed for a reason other than not knowing the phone number. */
  | { status: "locked"; message?: string };

const NOT_FOUND = "Order not found.";

/**
 * Signed-in customers load their own orders directly. Guests need the phone number used at checkout: it is
 * remembered from checkout or the track page for this session, and asked for here otherwise.
 */
export function OrderDetailClient({ orderId, view = "summary" }: OrderDetailClientProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const authStatus = useAccountStore((s) => s.status);

  useEffect(() => {
    // Wait until we know whether someone is signed in.
    if (authStatus === "loading") return;

    let cancelled = false;
    const session = getTrackingSession();
    const guestLookup = () => (session ? lookupOrder(orderId, session.phone) : Promise.reject(new Error(NOT_FOUND)));
    const request = authStatus === "signed_in" ? fetchMyOrder(orderId).catch((error) => (session ? guestLookup() : Promise.reject(error))) : guestLookup();

    request
      .then((order) => {
        if (!cancelled) setState({ status: "ready", order });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "";
        setState({ status: "locked", message: message === NOT_FOUND ? undefined : message || "Could not load this order." });
      });

    return () => {
      cancelled = true;
    };
  }, [orderId, authStatus]);

  return (
    <main className="bg-canvas">
      <h1 className="sr-only">{view === "details" ? "Order history" : "Your order"}</h1>
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8 lg:px-10">
        <DashMotion>
          {state.status === "loading" && <OrderSkeleton />}
          {state.status === "ready" && <OrderTrackingView order={state.order} view={view} />}
          {state.status === "locked" && (
            <FadeSection>
              <UnlockOrder orderId={orderId} problem={state.message} onFound={(order) => setState({ status: "ready", order })} />
            </FadeSection>
          )}
        </DashMotion>
      </div>
    </main>
  );
}

function OrderSkeleton() {
  return (
    <div role="status" aria-label="Loading your order" className="grid gap-4 sm:gap-5 lg:grid-cols-12">
      <div className="space-y-4 sm:space-y-5 lg:col-span-7">
        <Skeleton className="h-80 w-full rounded-3xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
      <div className="space-y-4 sm:space-y-5 lg:col-span-5">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-36 w-full rounded-2xl" />
      </div>
    </div>
  );
}

/** Opens the order in place with the checkout phone number, so the customer does not have to type the code again. */
function UnlockOrder({ orderId, problem, onFound }: { orderId: string; problem?: string; onFound: (order: Order) => void }) {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState(problem);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const order = await lookupOrder(orderId, phone.trim());
      saveTrackingSession({ orderCode: order.orderCode, phone: phone.trim() });
      onFound(order);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(message === NOT_FOUND ? "That phone number does not match this order." : message || "Could not load this order.");
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-md rounded-3xl border border-[#E7E3DB] bg-white p-5 sm:my-8 sm:p-8">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-lime">
        <LockKeyhole className="h-5 w-5" aria-hidden />
      </span>
      <h2 className="mt-4 font-sans text-xl font-extrabold tracking-tight text-[#111111]">Confirm this is your order</h2>
      <p className="mt-1.5 text-sm text-[#5D5952]">
        Enter the phone number you used at checkout to open{" "}
        <span className="font-mono font-semibold break-all text-[#111111]">{orderId.toUpperCase()}</span>.
      </p>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <TrackField label="Phone number" type="tel" autoComplete="tel" value={phone} onChange={setPhone} placeholder="08031234567" />
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${trackButtonClass} w-full`}>
          {busy ? "Opening…" : "Open my order"}
        </button>
      </form>
      <Link href="/track" className="mt-3 flex min-h-11 items-center justify-center text-sm font-semibold text-[#0B5A40] hover:underline">
        Track a different order
      </Link>
    </section>
  );
}
