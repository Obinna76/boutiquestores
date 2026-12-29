"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Gift, Heart, LayoutGrid, Lock, LogOut, MapPin, PackageSearch, ShoppingBag, Truck, UserRound } from "lucide-react";
import { CurrentOrderCard, NoOrders, OrderRows } from "@/components/account/AccountOrders";
import { DashCard, DashHero, DashNav, DashStat, type DashNavItem } from "@/components/ui/dashboard-cards";
import { ReferEarn } from "@/components/referrals/ReferEarn";
import { DashMotion, FadeSection, Skeleton, Stagger, StaggerItem } from "@/components/ui/motion";
import { fetchMyOrders } from "@/lib/tracking/order-lookup";
import { isOrderFinished } from "@/lib/tracking/order-tone";
import type { Order } from "@/types/store";
import { logOut, saveProfileDetails, saveState } from "@/lib/firebase/account";
import { useAccountStore } from "@/lib/store/account-store";
import { StateSelect } from "@/components/account/AuthModal";
import { stateName } from "@/lib/constants/nigeria-states";

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#0F7A56] focus:bg-white focus:ring-2 focus:ring-[#0F7A56]/20 focus:outline-none";
const labelClass = "block text-xs font-semibold text-[#111111]";

type Tab = "overview" | "orders" | "refer" | "details";

const NAV: DashNavItem<Tab>[] = [
  { key: "overview", label: "Overview", icon: LayoutGrid },
  { key: "orders", label: "Orders", icon: ShoppingBag },
  { key: "refer", label: "Refer & Earn", icon: Gift },
  { key: "details", label: "My details", icon: UserRound },
];

const RECENT_LIMIT = 4;

/** The customer's account page: their orders, liked pieces, details and delivery state. */
export function AccountPage() {
  const status = useAccountStore((s) => s.status);
  const user = useAccountStore((s) => s.user);
  const profile = useAccountStore((s) => s.profile);
  const openAuth = useAccountStore((s) => s.openAuth);

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 sm:py-10" role="status" aria-label="Loading your account">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (status === "signed_out" || !user) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 py-16 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-lime">
          <UserRound className="h-7 w-7" aria-hidden />
        </span>
        <h1 className="mt-5 font-sans text-2xl font-extrabold text-[#111111]">Sign in to your account</h1>
        <p className="mt-2 text-sm text-[#6E6A63]">Follow your orders, see the pieces you like and check out faster.</p>
        <button
          type="button"
          onClick={() => openAuth("login")}
          className="mt-6 h-11 rounded-full bg-brand px-8 text-sm font-semibold text-white transition hover:bg-brand-hover"
        >
          Log in
        </button>
      </div>
    );
  }

  // Re-seed the form once when the saved profile first arrives. Later saves keep what the user typed.
  const formKey = `${user.uid}|${profile ? "loaded" : "pending"}`;
  return (
    <SignedInAccount
      key={formKey}
      uid={user.uid}
      email={user.email ?? ""}
      displayName={user.displayName ?? ""}
      profileName={profile?.name ?? ""}
      profilePhone={profile?.phone ?? ""}
      profileWhatsapp={profile?.whatsapp ?? profile?.phone ?? ""}
      profileBusStop={profile?.nearestBusStop ?? ""}
      profileState={profile?.state ?? ""}
      profileAddress={profile?.address ?? ""}
    />
  );
}

function SignedInAccount({
  uid,
  email,
  displayName,
  profileName,
  profilePhone,
  profileWhatsapp,
  profileBusStop,
  profileState,
  profileAddress,
}: {
  uid: string;
  email: string;
  displayName: string;
  profileName: string;
  profilePhone: string;
  profileWhatsapp: string;
  profileBusStop: string;
  profileState: string;
  profileAddress: string;
}) {
  const [name, setName] = useState(profileName || displayName);
  const [phone, setPhone] = useState(profilePhone);
  const [whatsapp, setWhatsapp] = useState(profileWhatsapp);
  const [busStop, setBusStop] = useState(profileBusStop);
  const [address, setAddress] = useState(profileAddress);
  const [state, setStateId] = useState(profileState);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(() =>
    // Reward emails link straight to /account?tab=refer. This component only renders in the browser, after sign-in.
    new URLSearchParams(window.location.search).get("tab") === "refer" ? "refer" : "overview",
  );
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const likedCount = useAccountStore((s) => s.likedIds.length);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    fetchMyOrders()
      .then((list) => active && setOrders(list))
      .catch((err: unknown) => active && setOrdersError(err instanceof Error ? err.message : "Could not load your orders."));
    return () => {
      active = false;
    };
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      // The saved profile is read back from the database, so it is the value the store should hold.
      const saved = await saveProfileDetails(uid, { name, phone, whatsapp, address, nearestBusStop: busStop });
      useAccountStore.setState({ profile: saved });
      // Show the values as saved: phone numbers are stored in +234 format.
      setName(saved.name);
      setPhone(saved.phone);
      setWhatsapp(saved.whatsapp);
      setAddress(saved.address);
      setBusStop(saved.nearestBusStop);
      if (state !== saved.state) {
        await saveState(uid, state);
        useAccountStore.setState({ profile: { ...saved, state } });
      }
      setNotice("Your details are saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your details.");
    } finally {
      setBusy(false);
    }
  }

  const savedName = profileName || displayName;
  const changed =
    name !== savedName ||
    phone !== profilePhone ||
    whatsapp !== profileWhatsapp ||
    address !== profileAddress ||
    busStop !== profileBusStop ||
    state !== profileState;

  const missing = [
    !profilePhone && "phone number",
    !profileAddress && "delivery address",
    !profileBusStop && "nearest bus stop",
    !profileState && "delivery state",
  ].filter((item): item is string => !!item);

  const activeOrders = orders?.filter((o) => o.trackingStatus !== "cancelled" && !isOrderFinished(o)) ?? [];
  const finishedCount = orders?.filter((o) => o.trackingStatus !== "cancelled" && isOrderFinished(o)).length ?? 0;
  const currentOrder = activeOrders[0];

  function renderOrders(list: Order[] | null) {
    if (ordersError) {
      return (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {ordersError}
        </p>
      );
    }
    if (!list) {
      return (
        <div className="space-y-3" role="status" aria-label="Loading your orders">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-3/4" />
        </div>
      );
    }
    return list.length === 0 ? <NoOrders /> : <OrderRows orders={list} />;
  }

  const ordersValue = (count: number) => (orders ? count : "—");

  return (
    <DashMotion>
      <div className="min-h-[calc(100dvh-10rem)] bg-[#F7F5F2]">
        <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 sm:py-10">
          <DashHero
            as="h1"
            eyebrow="Welcome back"
            title={savedName || "Your account"}
            subtitle={email}
            action={
              <Link
                href="/shop"
                className="inline-flex h-11 shrink-0 items-center gap-2 self-start rounded-full bg-white px-5 text-xs font-semibold text-brand transition hover:bg-lime sm:self-auto"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden />
                Continue shopping
              </Link>
            }
          />

          <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-6">
            <aside className="space-y-2 lg:sticky lg:top-24 lg:self-start">
              <DashNav ariaLabel="Account sections" items={NAV} active={tab} onSelect={setTab} animated />
              <SignOutButton className="hidden lg:flex" />
            </aside>

            <div className="min-w-0">
              <FadeSection key={tab}>
                {tab === "overview" && (
                  <div className="space-y-5">
                    <Stagger className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                      <StaggerItem className="h-full">
                        <DashStat label="In progress" value={ordersValue(activeOrders.length)} hint="Orders not received yet" icon={Truck} tone="blue" onClick={() => setTab("orders")} />
                      </StaggerItem>
                      <StaggerItem className="h-full">
                        <DashStat label="Received" value={ordersValue(finishedCount)} hint="Completed orders" icon={CheckCircle2} tone="green" onClick={() => setTab("orders")} />
                      </StaggerItem>
                      <StaggerItem className="h-full">
                        <DashStat label="Liked pieces" value={likedCount} hint="See what you saved" icon={Heart} tone="violet" onClick={() => router.push("/likes")} />
                      </StaggerItem>
                      <StaggerItem className="h-full">
                        <DashStat label="Delivers to" value={profileState ? stateName(profileState) : "Not set"} hint="Change your state" icon={MapPin} tone="amber" onClick={() => setTab("details")} />
                      </StaggerItem>
                    </Stagger>

                    {missing.length > 0 && (
                      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-lime p-4 text-brand sm:px-5">
                        <div>
                          <h2 className="font-sans text-sm font-bold">Finish your details for faster checkout</h2>
                          <p className="mt-0.5 text-xs">Still needed: {missing.join(", ")}.</p>
                        </div>
                        <button type="button" onClick={() => setTab("details")} className="h-11 rounded-full bg-brand px-5 text-xs font-semibold text-white transition hover:bg-brand-hover">
                          Add details
                        </button>
                      </section>
                    )}

                    {currentOrder && <CurrentOrderCard order={currentOrder} />}

                    <button
                      type="button"
                      onClick={() => setTab("refer")}
                      className="relative flex w-full items-center gap-4 overflow-hidden rounded-2xl bg-[#4A3AA7] p-4 text-left text-white transition hover:bg-[#3A2D86] sm:p-5"
                    >
                      <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -top-10 -right-10 h-36 w-36">
                        <circle cx="100" cy="100" r="95" fill="#D9480F" />
                        <circle cx="100" cy="100" r="60" fill="#F5B52E" />
                        <circle cx="100" cy="100" r="28" fill="#D4F53C" />
                      </svg>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lime text-brand">
                        <Gift className="h-5 w-5" aria-hidden />
                      </span>
                      <span className="relative min-w-0 pr-24">
                        <span className="block font-sans text-base font-bold">Refer a friend and earn</span>
                        <span className="mt-0.5 block text-sm text-white/85">Get your code and see your wallet.</span>
                      </span>
                    </button>

                    <DashCard
                      title="Recent orders"
                      action={orders && orders.length > RECENT_LIMIT ? { label: "See all", onClick: () => setTab("orders") } : undefined}
                    >
                      {renderOrders(orders?.slice(0, RECENT_LIMIT) ?? null)}
                    </DashCard>
                  </div>
                )}

                {tab === "orders" && (
                  <div className="space-y-4">
                    <DashCard title="All orders" count={orders?.length}>
                      {renderOrders(orders)}
                    </DashCard>
                    <Link
                      href="/track"
                      className="flex items-center gap-3 rounded-2xl border border-[#D3E3F7] bg-[#F1F7FE] p-4 text-sm font-semibold text-[#111111] transition hover:shadow-md"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2A78D6] text-white">
                        <PackageSearch className="h-4 w-4" aria-hidden />
                      </span>
                      Ordered without signing in? Find it with your order code
                    </Link>
                  </div>
                )}

                {tab === "refer" && <ReferEarn />}

                {tab === "details" && (
                  <form onSubmit={save} className="space-y-5">
                    <DashCard title="Contact details">
                      <p className="-mt-1 mb-4 text-xs text-[#6E6A63]">We use these to reach you about your orders.</p>
                      <div className="grid gap-5 sm:grid-cols-2">
                        <label className={labelClass}>
                          Full name
                          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                        </label>
                        <div>
                          <span className={labelClass}>Email</span>
                          <div className="mt-1.5 flex h-11 items-center gap-2 rounded-xl border border-[#ECE8E1] bg-[#F7F5F2] px-4 text-sm text-[#6E6A63]">
                            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            <span className="truncate">{email}</span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#6E6A63]">You sign in with this. It cannot be changed here.</p>
                        </div>
                        <label className={labelClass}>
                          Phone number
                          <input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08012345678" autoComplete="tel" inputMode="tel" />
                        </label>
                        <label className={labelClass}>
                          WhatsApp number
                          <input className={inputClass} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="08012345678" inputMode="tel" />
                        </label>
                      </div>
                    </DashCard>

                    <DashCard title="Delivery details">
                      <p className="-mt-1 mb-4 text-xs text-[#6E6A63]">Filled in for you at checkout. You can still change them for any order.</p>
                      <div className="grid gap-5 sm:grid-cols-2">
                        <label className={`${labelClass} sm:col-span-2`}>
                          Address (street and landmark)
                          <input
                            className={inputClass}
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="e.g. 14 Chime Avenue, near the petrol station"
                            autoComplete="street-address"
                          />
                        </label>
                        <label className={labelClass}>
                          Nearest bus stop
                          <input className={inputClass} value={busStop} onChange={(e) => setBusStop(e.target.value)} placeholder="e.g. Chime Avenue bus stop" />
                        </label>
                        <label className={labelClass}>
                          State
                          <StateSelect value={state} onChange={setStateId} />
                          <span className="mt-1 block text-[11px] font-normal text-[#6E6A63]">Sets your delivery fee and shows products near you.</span>
                        </label>
                      </div>
                    </DashCard>

                    {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
                    {notice && !changed && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

                    <button
                      type="submit"
                      disabled={busy || !changed}
                      className="h-12 w-full rounded-full bg-brand px-8 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-40 sm:w-auto"
                    >
                      {busy ? "Saving…" : "Save changes"}
                    </button>
                  </form>
                )}
              </FadeSection>
              <SignOutButton className="mt-5 flex lg:hidden" />
            </div>
          </div>
        </div>
      </div>
    </DashMotion>
  );
}

function SignOutButton({ className }: { className: string }) {
  return (
    <button
      type="button"
      onClick={() => void logOut()}
      className={`h-11 w-full items-center justify-center gap-3 rounded-2xl px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 lg:justify-start ${className}`}
    >
      <LogOut className="h-4 w-4" aria-hidden /> Sign out
    </button>
  );
}
