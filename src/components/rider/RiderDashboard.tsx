"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { Boxes, CheckCircle2, Hourglass, Inbox, MapPin, Navigation, Phone, Store, Truck } from "lucide-react";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { useAccountStore } from "@/lib/store/account-store";
import { usePublishBadge } from "@/lib/store/workspace-badges";
import { buildWhatsAppUrl, normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import { WhatsAppIcon } from "@/components/ui/WhatsAppLink";
import { DashMotion, FadeSection } from "@/components/ui/motion";
import { RiderApplyForm } from "@/components/rider/RiderApplyForm";
import { DeliveryRows, RiderHome } from "@/components/rider/RiderHome";
import {
  bucketHref,
  buyerPlace,
  groupBuckets,
  nextStepOf,
  openDeliveries,
  riderFetch,
  shopPlace,
  stateLabel,
  statusLabel,
  statusTone,
  type RiderBucket,
  type RiderPackage,
} from "@/components/rider/rider-model";
import type { RiderSectionKey } from "@/components/rider/rider-sections";
import { fetchMyRider } from "@/lib/riders/client";
import { PayoutAccountPrompt } from "@/components/partner/PayoutAccountCard";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { Progress } from "@/components/partner/Progress";
import {
  Card,
  Empty,
  LoadProblem,
  MessagePanel,
  PageHead,
  Pill,
  Toast,
  WorkspaceSkeleton,
  formatDay,
  primaryButton,
  secondaryButton,
} from "@/components/partner/workspace";
import type { Rider } from "@/types/store";

/** Which screen of the rider workspace to show. */
export type RiderView =
  | { kind: "list" }
  | { kind: "section"; section: RiderSectionKey }
  | { kind: "bucket"; bucketKey: string }
  | { kind: "delivery"; orderId: string; sellerId: string };

type RiderTab = "home" | "offers" | "deliveries" | "delivered";
type GateState = "checking" | "rider" | "applicant" | "signed_out" | "error";

const REFRESH_MS = 60_000;

/** Older section pages open the matching tab. */
const SECTION_TAB: Record<RiderSectionKey, RiderTab> = {
  "buckets-waiting": "offers",
  "singles-waiting": "offers",
  "my-buckets": "deliveries",
  "my-singles": "deliveries",
  delivered: "delivered",
};

/** The rider's workspace: offers, deliveries in progress and finished ones, with a page for each bucket and delivery. */
export function RiderDashboard({ view = { kind: "list" } }: { view?: RiderView }) {
  const profileName = useAccountStore((s) => s.profile?.name ?? "");
  const tabParam = useSearchParams().get("tab");
  const [application, setApplication] = useState<Rider | null>(null);
  const [gate, setGate] = useState<GateState>(() => (isFirebaseClientConfigured() ? "checking" : "signed_out"));
  const [packages, setPackages] = useState<RiderPackage[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [riderRecord, setRiderRecord] = useState<Rider | null>(null);
  const router = useRouter();

  const closeToast = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  // The approved rider's record, for their name and the payout-account pop-up.
  useEffect(() => {
    if (gate !== "rider") return;
    let active = true;
    fetchMyRider()
      .then((rider) => {
        if (active) setRiderRecord(rider);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [gate]);

  useEffect(() => {
    if (!isFirebaseClientConfigured()) return;
    return onAuthStateChanged(getClientAuth(), async (user) => {
      if (!user) {
        setGate("signed_out");
        return;
      }
      try {
        const result = await user.getIdTokenResult(true);
        if (result.claims.rider === true) {
          setGate("rider");
          return;
        }
        // Not a rider yet: show the application, or its status if already sent.
        setApplication(await fetchMyRider());
        setGate("applicant");
      } catch {
        setGate("error");
      }
    });
  }, []);

  const load = useCallback(async () => {
    const data = await riderFetch<{ packages: RiderPackage[] }>("/api/rider/packages");
    setPackages(data.packages);
    setLoadError(null);
  }, []);

  // Loads once the rider is confirmed, then every minute while the page is open, so new offers appear.
  useEffect(() => {
    if (gate !== "rider") return;
    let active = true;
    const refresh = () =>
      riderFetch<{ packages: RiderPackage[] }>("/api/rider/packages")
        .then((data) => {
          if (!active) return;
          setPackages(data.packages);
          setLoadError(null);
        })
        .catch((err: unknown) => {
          if (active) setLoadError(err instanceof Error ? err.message : "Could not load your deliveries.");
        });
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, REFRESH_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [gate]);

  async function act(key: string, path: string, body: unknown, done: string) {
    setBusy(key);
    closeToast();
    try {
      await riderFetch(path, { method: "POST", body: JSON.stringify(body) });
      setNotice(done);
      await load().catch(() => setError("Saved, but the list did not refresh. Reload the page."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this delivery.");
    } finally {
      setBusy(null);
    }
  }

  /** Accepts every package still open in a bucket. Each one is accepted separately, so a taken package is skipped. */
  async function acceptBucket(bucket: RiderBucket) {
    const open = bucket.packages.filter((p) => p.status === "available");
    setBusy(`bucket:${bucket.key}`);
    closeToast();
    let accepted = 0;
    let failure: string | null = null;
    for (const pkg of open) {
      try {
        await riderFetch("/api/rider/accept", {
          method: "POST",
          body: JSON.stringify({ orderId: pkg.orderId, sellerId: pkg.sellerId, kind: "handover" }),
        });
        accepted += 1;
      } catch (err) {
        failure = err instanceof Error ? err.message : "Could not accept a delivery in this bucket.";
      }
    }
    await load().catch(() => undefined);
    setBusy(null);
    if (accepted > 0) setNotice(`You accepted ${accepted} ${accepted === 1 ? "delivery" : "deliveries"} from ${bucket.company}.`);
    if (failure) setError(accepted > 0 ? `${accepted} accepted. The rest were not: ${failure}` : failure);
  }

  const all = useMemo(() => packages ?? [], [packages]);
  const buckets = useMemo(() => groupBuckets(all), [all]);
  const offerBuckets = buckets.filter((b) => b.packages.some((p) => p.status === "available"));
  const offerSingles = all.filter((p) => p.kind === "shop" && p.status === "available");
  const waiting = all.filter((p) => p.status === "available").length;
  const mine = useMemo(() => openDeliveries(all), [all]);
  const delivered = all.filter((p) => p.status === "delivered");
  usePublishBadge("offers", waiting);
  usePublishBadge("deliveries", mine.length);

  if (gate === "signed_out") return <BusinessAuthCard businessType="rider" />;
  if (gate === "error") return <LoadProblem message="We could not check your rider account. Check your connection." />;
  if (gate === "checking") return <WorkspaceSkeleton label="Checking your access" />;

  if (gate === "applicant") {
    if (!application) {
      return (
        <RiderApplyForm
          onSubmitted={(rider) => {
            setApplication(rider);
            // After registration the rider lands on their profile, where the payout account lives.
            router.push("/ride/profile");
          }}
        />
      );
    }
    const [title, text] =
      application.status === "rejected"
        ? ["Application not approved", "Contact the store for more information."]
        : application.status === "approved"
          ? ["You are approved", "Sign out and sign back in to open your deliveries."]
          : ["Application under review", "We will tell you when you are approved."];
    return <MessagePanel icon={Hourglass} title={title} text={text} />;
  }

  function content() {
    if (!packages) return loadError ? <LoadProblem message={loadError} /> : <WorkspaceSkeleton label="Loading your deliveries" />;

    if (view.kind === "bucket") {
      return <BucketPage bucket={buckets.find((b) => b.key === view.bucketKey)} busy={busy} onAccept={acceptBucket} />;
    }
    if (view.kind === "delivery") {
      const pkg = all.find((p) => p.orderId === view.orderId && p.sellerId === view.sellerId);
      return <DeliveryPage pkg={pkg} busy={busy} onAction={act} />;
    }

    const tab: RiderTab =
      view.kind === "section"
        ? SECTION_TAB[view.section]
        : tabParam === "offers" || tabParam === "deliveries" || tabParam === "delivered"
          ? tabParam
          : "home";

    if (tab === "home") {
      return <RiderHome name={riderRecord?.name || profileName} waiting={waiting} mine={mine} delivered={delivered.length} />;
    }

    if (tab === "offers") {
      return (
        <div className="space-y-6">
          <PageHead title="Offers" subtitle="Deliveries open in your state. The first rider to accept takes it." />
          {waiting === 0 && (
            <Card>
              <Empty icon={Inbox} title="No offers right now" text="This page checks for new deliveries every minute." />
            </Card>
          )}
          {offerSingles.length > 0 && (
            <OfferGroup title="Single deliveries" text="Collect from a shop and deliver in the same state.">
              {offerSingles.map((p) => {
                const key = `acc:${p.orderId}:${p.sellerId}`;
                return (
                  <SingleOfferCard
                    key={key}
                    pkg={p}
                    busy={busy === key}
                    disabled={busy !== null}
                    onAccept={() =>
                      act(
                        key,
                        "/api/rider/accept",
                        { orderId: p.orderId, sellerId: p.sellerId, kind: "shop" },
                        `${p.orderCode} is yours. Collect it from ${p.shopName ?? "the shop"}.`,
                      )
                    }
                  />
                );
              })}
            </OfferGroup>
          )}
          {offerBuckets.length > 0 && (
            <OfferGroup title="Bus buckets" text="Several deliveries that arrived together with a bus company.">
              {offerBuckets.map((bucket) => (
                <BucketOfferCard key={bucket.key} bucket={bucket} busy={busy === `bucket:${bucket.key}`} disabled={busy !== null} onAccept={() => acceptBucket(bucket)} />
              ))}
            </OfferGroup>
          )}
        </div>
      );
    }

    if (tab === "deliveries") {
      return (
        <div className="space-y-5">
          <PageHead title="Your deliveries" subtitle={mine.length > 0 ? `${mine.length} in progress` : undefined} />
          <Card>
            {mine.length === 0 ? (
              <Empty
                icon={Truck}
                title="Nothing in progress"
                text="Deliveries you accept show here until they are delivered."
                action={
                  waiting > 0 ? (
                    <Link href="/ride?tab=offers" className={primaryButton}>
                      See {waiting} {waiting === 1 ? "offer" : "offers"}
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <DeliveryRows packages={mine} />
            )}
          </Card>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <PageHead title="Delivered" subtitle={delivered.length > 0 ? `${delivered.length} completed` : undefined} />
        <Card>
          {delivered.length === 0 ? (
            <Empty icon={CheckCircle2} title="No deliveries yet" text="Your completed deliveries show here." />
          ) : (
            <DeliveryRows packages={delivered} />
          )}
        </Card>
      </div>
    );
  }

  return (
    <DashMotion>
      {riderRecord && (
        <PayoutAccountPrompt bank={riderRecord.bank} onSaved={(bank) => setRiderRecord((prev) => (prev ? { ...prev, bank } : prev))} />
      )}
      <FadeSection key={view.kind === "list" ? (tabParam ?? "home") : view.kind}>{content()}</FadeSection>
      <Toast error={error} notice={notice} onClose={closeToast} />
    </DashMotion>
  );
}

function OfferGroup({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-sans text-base font-bold">{title}</h2>
      <p className="mb-3 text-sm text-[#6E6A63]">{text}</p>
      <div className="grid gap-3 md:grid-cols-2">{children}</div>
    </section>
  );
}

/** A bucket waiting for a rider: its details are visible before accepting. */
function BucketOfferCard({ bucket, busy, disabled, onAccept }: { bucket: RiderBucket; busy: boolean; disabled: boolean; onAccept: () => void }) {
  const open = bucket.packages.filter((p) => p.status === "available").length;
  return (
    <Card className="flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 font-sans text-base font-bold">{bucket.company}</h3>
          <Pill tone="todo">
            {open} {open === 1 ? "delivery" : "deliveries"}
          </Pill>
        </div>
        <p className="mt-1 text-sm text-[#5D5952]">
          Bus of {formatDay(bucket.bucketDate)}
          {bucket.destState && ` · to ${stateLabel(bucket.destState)}`}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link href={bucketHref(bucket.key)} className={`${secondaryButton} px-3`}>
          See inside
        </Link>
        <button type="button" onClick={onAccept} disabled={disabled} className={`${primaryButton} px-3`}>
          {busy ? "Accepting…" : "Accept all"}
        </button>
      </div>
    </Card>
  );
}

/** A single same-state delivery waiting for a rider. The buyer is shown only after accepting. */
function SingleOfferCard({ pkg, busy, disabled, onAccept }: { pkg: RiderPackage; busy: boolean; disabled: boolean; onAccept: () => void }) {
  return (
    <Card className="flex flex-col justify-between gap-4">
      <div>
        <h3 className="font-sans text-base font-bold">{pkg.orderCode}</h3>
        <p className="mt-2 flex items-start gap-2 text-sm">
          <Store className="mt-0.5 h-4 w-4 shrink-0 text-[#0F7A56]" aria-hidden />
          <span>Collect from {shopPlace(pkg)}</span>
        </p>
        <p className="mt-2 text-sm text-[#5D5952]">{pkg.items.join(", ")}</p>
        <p className="mt-2 text-xs text-[#6E6A63]">The buyer&apos;s details show after you accept.</p>
      </div>
      <button type="button" onClick={onAccept} disabled={disabled} className={`${primaryButton} w-full`}>
        {busy ? "Accepting…" : "Accept delivery"}
      </button>
    </Card>
  );
}

/** Every delivery inside one bucket. Accepted ones open their delivery page. */
function BucketPage({ bucket, busy, onAccept }: { bucket: RiderBucket | undefined; busy: string | null; onAccept: (bucket: RiderBucket) => void }) {
  const back = { href: "/ride?tab=offers", label: "Offers" };
  if (!bucket) return <PageHead back={back} title="Bucket not found" subtitle="It is not in your list any more. Another rider may have taken it." />;

  const open = bucket.packages.filter((p) => p.status === "available");
  const mine = bucket.packages.filter((p) => p.status !== "available");
  return (
    <div className="space-y-5">
      <PageHead
        back={back}
        title={bucket.company}
        subtitle={`Bus of ${formatDay(bucket.bucketDate)}${bucket.destState ? ` · to ${stateLabel(bucket.destState)}` : ""}`}
        action={
          open.length > 0 ? (
            <button type="button" onClick={() => onAccept(bucket)} disabled={busy !== null} className={primaryButton}>
              {busy === `bucket:${bucket.key}` ? "Accepting…" : `Accept ${open.length === 1 ? "delivery" : `all ${open.length}`}`}
            </button>
          ) : undefined
        }
      />
      {mine.length > 0 && (
        <Card title="Yours" count={mine.length}>
          <DeliveryRows packages={mine} />
        </Card>
      )}
      {open.length > 0 && (
        <Card title="Open" count={open.length}>
          <ul className="divide-y divide-[#F0EDE7]">
            {open.map((p) => (
              <li key={`${p.orderId}:${p.sellerId}`} className="py-3.5 first:pt-0 last:pb-0">
                <p className="text-sm font-semibold">
                  {p.orderCode}
                  {p.buyerName && <span className="font-normal text-[#5D5952]"> · {p.buyerName}</span>}
                </p>
                <p className="mt-1 flex items-start gap-2 text-sm text-[#5D5952]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0F7A56]" aria-hidden />
                  {buyerPlace(p)}
                </p>
                {p.note && <p className="mt-1 text-sm">Note: {p.note}</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

interface DeliveryAction {
  key: string;
  label: string;
  path: string;
  done: string;
  /** Asked before saving, for a step that cannot be undone. */
  confirm?: string;
}

/** The next button for a delivery, from where the package is in its journey. */
function actionFor(pkg: RiderPackage): DeliveryAction | null {
  const key = `${pkg.orderId}:${pkg.sellerId}`;
  if (pkg.kind === "shop" && pkg.status === "to_pickup") {
    return { key: `pick:${key}`, label: "I have collected it", path: "/api/rider/shop-pickup", done: `${pkg.orderCode} is collected. Take it to the buyer.` };
  }
  if (pkg.status === "transit") {
    return { key: `out:${key}`, label: "Start delivery", path: "/api/rider/out-for-delivery", done: `${pkg.orderCode} is out for delivery.` };
  }
  if (pkg.status === "out") {
    return {
      key: `done:${key}`,
      label: "Mark as delivered",
      path: "/api/rider/delivered",
      done: `${pkg.orderCode} is delivered. Well done.`,
      confirm: `Has ${pkg.buyerName || "the buyer"} received it?`,
    };
  }
  return null;
}

function progressOf(pkg: RiderPackage): { steps: string[]; done: number } {
  if (pkg.kind === "shop") {
    return { steps: ["Accepted", "Collected", "Out for delivery", "Delivered"], done: { available: 0, to_pickup: 1, transit: 2, out: 3, delivered: 4 }[pkg.status] };
  }
  return { steps: ["Accepted", "Out for delivery", "Delivered"], done: { available: 0, to_pickup: 1, transit: 1, out: 2, delivered: 3 }[pkg.status] };
}

const mapsUrl = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

/** One delivery: where to go, who to call, and the next step within thumb reach. */
function DeliveryPage({
  pkg,
  busy,
  onAction,
}: {
  pkg: RiderPackage | undefined;
  busy: string | null;
  onAction: (key: string, path: string, body: unknown, done: string) => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  const back = { href: `/ride?tab=${pkg?.status === "delivered" ? "delivered" : pkg?.status === "available" ? "offers" : "deliveries"}`, label: "Deliveries" };
  if (!pkg) return <PageHead back={back} title="Delivery not found" subtitle="This delivery is not in your list any more." />;

  const action = actionFor(pkg);
  const saving = action !== null && busy === action.key;
  const buyerWa = normalizeNigerianWhatsApp(pkg.buyerPhone);
  const waHref = buyerWa ? buildWhatsAppUrl(`Hello ${pkg.buyerName}, this is 9ja Boutique Stores delivering your order ${pkg.orderCode}.`, buyerWa) : null;
  const collecting = pkg.status === "to_pickup";

  async function run() {
    if (!action || !pkg) return;
    setAsking(false);
    await onAction(action.key, action.path, { orderId: pkg.orderId, sellerId: pkg.sellerId }, action.done);
  }

  return (
    <div className={`mx-auto max-w-2xl space-y-4 ${action ? "pb-24 lg:pb-0" : ""}`}>
      <PageHead back={back} title={pkg.orderCode} subtitle={nextStepOf(pkg)} action={<Pill tone={statusTone(pkg)}>{statusLabel(pkg)}</Pill>} />
      <Card className="sm:py-6">
        <Progress label="Delivery progress" {...progressOf(pkg)} />
      </Card>

      {pkg.kind === "shop" && pkg.status !== "delivered" && (
        <Card title="Collect from">
          <p className="text-sm font-semibold">{pkg.shopName || "The shop"}</p>
          {pkg.shopAddress && <p className="mt-0.5 text-sm text-[#5D5952]">{pkg.shopAddress}</p>}
          {collecting && (
            <a href={mapsUrl(shopPlace(pkg))} target="_blank" rel="noopener noreferrer" className={`${secondaryButton} mt-4 w-full`}>
              <Navigation className="h-4 w-4" aria-hidden />
              Open in Maps
            </a>
          )}
        </Card>
      )}

      <Card title="Deliver to">
        <p className="text-sm font-semibold">{pkg.buyerName || "Buyer"}</p>
        <p className="mt-0.5 text-sm text-[#5D5952]">{buyerPlace(pkg)}</p>
        {pkg.note && <p className="mt-3 rounded-xl bg-[#FFF9EA] px-3 py-2.5 text-sm text-[#5C3A00]">Buyer&apos;s note: {pkg.note}</p>}
        <div className="mt-4 grid grid-cols-2 gap-2">
          {pkg.address && !collecting && (
            <a href={mapsUrl(buyerPlace(pkg))} target="_blank" rel="noopener noreferrer" className={`${secondaryButton} col-span-2`}>
              <Navigation className="h-4 w-4" aria-hidden />
              Open in Maps
            </a>
          )}
          {pkg.buyerPhone && (
            <a href={`tel:${pkg.buyerPhone.replace(/\s/g, "")}`} className={`${secondaryButton} px-3 ${waHref ? "" : "col-span-2"}`}>
              <Phone className="h-4 w-4" aria-hidden />
              Call
            </a>
          )}
          {waHref && (
            <a href={waHref} target="_blank" rel="noopener noreferrer" className={`${secondaryButton} px-3`}>
              <WhatsAppIcon className="h-4 w-4 text-[#128C4B]" />
              WhatsApp
            </a>
          )}
        </div>
      </Card>

      <Card title="In the parcel">
        <ul className="space-y-1.5 text-sm">
          {pkg.items.map((item, i) => (
            <li key={`${item}-${i}`}>{item}</li>
          ))}
        </ul>
        <p className="mt-3 flex items-center gap-2 border-t border-[#F0EDE7] pt-3 text-sm text-[#6E6A63]">
          <Boxes className="h-4 w-4 shrink-0" aria-hidden />
          {pkg.kind === "shop" ? `Sold by ${pkg.sellerName}` : `${pkg.company ?? "Bus company"}, bus of ${formatDay(pkg.bucketDate)}`}
        </p>
      </Card>

      {action && (
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4rem)] z-30 border-t border-[#E7E3DB] bg-white/95 px-4 py-3 backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:p-0">
          <div className="mx-auto max-w-2xl">
            {asking && action.confirm ? (
              <div role="group" aria-label={action.confirm}>
                <p className="mb-2 text-center text-sm font-semibold">{action.confirm}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setAsking(false)} className={`${secondaryButton} h-12`}>
                    Not yet
                  </button>
                  <button type="button" autoFocus onClick={() => void run()} className={`${primaryButton} h-12`}>
                    Yes, delivered
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" disabled={busy !== null} onClick={() => (action.confirm ? setAsking(true) : void run())} className={`${primaryButton} h-12 w-full`}>
                {saving ? "Saving…" : action.label}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
