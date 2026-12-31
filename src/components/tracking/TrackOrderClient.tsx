"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { CurrentOrderCard, NoOrders, OrderRows } from "@/components/account/AccountOrders";
import { TrackField, trackButtonClass } from "@/components/tracking/TrackField";
import { DashCard, DashHero } from "@/components/ui/dashboard-cards";
import { DashLoading, DashMotion, Stagger, StaggerItem } from "@/components/ui/motion";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { fetchMyOrders, lookupOrder, saveTrackingSession } from "@/lib/tracking/order-lookup";
import { isOrderFinished } from "@/lib/tracking/order-tone";
import { useAccountStore } from "@/lib/store/account-store";
import { buildWhatsAppUrl } from "@/lib/utils/whatsapp";
import type { Order } from "@/types/store";

export function TrackOrderClient() {
  const authStatus = useAccountStore((s) => s.status);
  return (
    <main className="bg-canvas">
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8 lg:px-10">
        <DashMotion>
          <Stagger className="space-y-4 sm:space-y-5">
            <StaggerItem>
              <DashHero
                as="h1"
                eyebrow="Order tracking"
                title="Where is my order?"
                subtitle="Enter your order code and phone number to see where it is and who is bringing it."
              />
            </StaggerItem>
            <StaggerItem>
              <LookupForm />
            </StaggerItem>
            {authStatus === "signed_in" && (
              <StaggerItem>
                <MyOrders />
              </StaggerItem>
            )}
            <StaggerItem className="grid gap-4 sm:gap-5 lg:grid-cols-2">
              {authStatus === "signed_out" && <LoginCard />}
              <DashCard title="Can't find your order code?">
                <p className="-mt-1 mb-4 text-sm text-[#5D5952]">
                  It starts with OGB. Look in your payment email, or ask us and we will find it.
                </p>
                <WhatsAppLink large label="Ask on WhatsApp" href={buildWhatsAppUrl("Hello 9ja Boutique Stores! Please help me find my order code.")} />
              </DashCard>
            </StaggerItem>
          </Stagger>
        </DashMotion>
      </div>
    </main>
  );
}

function LookupForm() {
  const router = useRouter();
  const [orderCode, setOrderCode] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<{ title: string; text: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleLookup(event: React.FormEvent) {
    event.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const order = await lookupOrder(orderCode.trim(), phone.trim());
      saveTrackingSession({ orderCode: order.orderCode, phone: phone.trim() });
      // The button stays in its loading state until the order page opens.
      router.push(`/orders/${order.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(
        message === "Order not found."
          ? { title: "Order not found", text: "Check the code, and use the same phone number you gave at checkout." }
          : { title: "We could not look up your order", text: message || "Please try again." },
      );
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={handleLookup} className="rounded-2xl border border-[#E7E3DB] bg-white p-4 sm:p-5">
      <div className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <TrackField code label="Order code" value={orderCode} onChange={setOrderCode} placeholder="OGB-2026-7KQ4MX9T" />
        <TrackField label="Phone number" type="tel" autoComplete="tel" value={phone} onChange={setPhone} placeholder="08031234567" />
        <button type="submit" disabled={isLoading} className={`${trackButtonClass} md:min-w-40`}>
          {isLoading ? "Searching…" : "Track order"}
          {isLoading ? <LoaderCircle className="h-4 w-4 motion-safe:animate-spin" aria-hidden /> : <ArrowRight className="h-4 w-4" aria-hidden />}
        </button>
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.div key="error" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-900">
              <p className="font-semibold">{error.title}</p>
              <p className="mt-0.5">{error.text}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

/** The signed-in customer's orders: the newest one still on its way in full, then the rest as rows. */
function MyOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchMyOrders()
      .then((loaded) => {
        if (!cancelled) setOrders(loaded);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load your orders.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <DashCard title="Your orders">
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      </DashCard>
    );
  }
  if (!orders) return <DashLoading label="Loading your orders" rows={2} />;

  const current = orders.find((order) => order.trackingStatus !== "cancelled" && !isOrderFinished(order));
  const rest = orders.filter((order) => order !== current);
  return (
    <div className="space-y-4 sm:space-y-5">
      {current && <CurrentOrderCard order={current} />}
      {(rest.length > 0 || !current) && (
        <DashCard title={current ? "Your other orders" : "Your orders"} count={rest.length || undefined}>
          {rest.length > 0 ? <OrderRows orders={rest} /> : <NoOrders />}
        </DashCard>
      )}
    </div>
  );
}

function LoginCard() {
  const openAuth = useAccountStore((s) => s.openAuth);
  return (
    <DashCard title="Have an account?">
      <p className="-mt-1 mb-4 text-sm text-[#5D5952]">Log in to see the orders you placed with it, no code needed.</p>
      <button
        type="button"
        onClick={() => openAuth("login")}
        className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#DED9D0] bg-white px-5 text-sm font-semibold text-[#111111] transition hover:border-brand hover:bg-[#F6FAF8]"
      >
        Log in
      </button>
    </DashCard>
  );
}
