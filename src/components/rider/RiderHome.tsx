"use client";

import Link from "next/link";
import { Boxes, ChevronRight, Inbox, MapPin, Navigation, Phone, Store, Truck } from "lucide-react";
import { DutyCard, StageStrip, frostedIconButton, limeButton } from "@/components/partner/duty";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { Card, Empty, Pill, formatDay } from "@/components/partner/workspace";
import {
  bucketHref,
  buyerPlace,
  deliveryHref,
  destinationOf,
  mapsUrl,
  nextStepOf,
  shopPlace,
  stateLabel,
  statusLabel,
  statusTone,
  type RiderBucket,
  type RiderPackage,
} from "@/components/rider/rider-model";

const PHOTO = "/images/rider-duty.webp";
const OFFERS = "/ride?tab=offers";
const DELIVERIES = "/ride?tab=deliveries";
const LIST_LIMIT = 4;

interface Props {
  waiting: number;
  offerSingles: RiderPackage[];
  offerBuckets: RiderBucket[];
  /** Deliveries in progress, the one to do now first. */
  mine: RiderPackage[];
  delivered: number;
}

/** Rider home: the delivery to do now, then the stages of the work, what comes next and what is open to take. */
export function RiderHome({ waiting, offerSingles, offerBuckets, mine, delivered }: Props) {
  const [current, ...later] = mine;
  const toCollect = mine.filter((p) => p.status === "to_pickup").length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <h1 className="sr-only">Home</h1>
      <div className="grid items-start gap-4 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          {current ? <CurrentDelivery key={`${current.orderId}:${current.sellerId}`} pkg={current} /> : <NoDelivery waiting={waiting} />}
          <StageStrip
            label="Deliveries by stage"
            stages={[
              { label: "Offers", count: waiting, href: OFFERS, tone: "waiting" },
              { label: "To collect", count: toCollect, href: DELIVERIES, tone: "todo" },
              { label: "With you", count: mine.length - toCollect, href: DELIVERIES, tone: "moving" },
              { label: "Delivered", count: delivered, href: "/ride?tab=delivered", tone: "done" },
            ]}
          />
        </div>

        <div className="grid min-w-0 gap-4 lg:col-span-3">
          {later.length > 0 && (
            <Card fold title="Up next" count={later.length} link={{ href: DELIVERIES, label: "See all" }}>
              <DeliveryRows packages={later.slice(0, LIST_LIMIT)} />
            </Card>
          )}
          <Card fold title="Open offers" count={waiting} link={waiting > 0 ? { href: OFFERS, label: "See all" } : undefined}>
            {waiting === 0 ? (
              <Empty icon={Inbox} title="No offers right now" text="This page checks for new deliveries every minute." />
            ) : (
              <>
                <p className="mb-1 text-sm text-[#6E6A63]">The first rider to accept takes it.</p>
                <ul className="-mx-2 divide-y divide-[#F0EDE7]">
                  {offerSingles.slice(0, LIST_LIMIT).map((p) => (
                    <li key={`${p.orderId}:${p.sellerId}`}>
                      <SectionLink href={OFFERS} className={ROW}>
                        <OfferBody icon={Store} title={p.shopName || "Shop pickup"} text={p.shopAddress || p.items.join(", ")} tag="1 delivery" />
                      </SectionLink>
                    </li>
                  ))}
                  {offerBuckets.slice(0, LIST_LIMIT).map((b) => {
                    const open = b.packages.filter((p) => p.status === "available").length;
                    return (
                      <li key={b.key}>
                        <Link href={bucketHref(b.key)} className={ROW}>
                          <OfferBody
                            icon={Boxes}
                            title={b.company}
                            text={`Bus of ${formatDay(b.bucketDate)}${b.destState ? ` · to ${stateLabel(b.destState)}` : ""}`}
                            tag={`${open} ${open === 1 ? "delivery" : "deliveries"}`}
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/** The delivery to do now. The pickup, buyer and parcel details fold under the arrow. */
function CurrentDelivery({ pkg }: { pkg: RiderPackage }) {
  const collecting = pkg.kind === "shop" && pkg.status === "to_pickup";
  const hasPlace = collecting ? !!(pkg.shopName || pkg.shopAddress) : !!pkg.address;
  return (
    <DutyCard
      photoUrl={PHOTO}
      detailsLabel="Delivery details"
      actions={
        <>
          <Link href={deliveryHref(pkg)} className={limeButton}>
            Open delivery
          </Link>
          {hasPlace && (
            <a href={mapsUrl(destinationOf(pkg))} target="_blank" rel="noopener noreferrer" aria-label="Open in Maps" className={frostedIconButton}>
              <Navigation className="h-5 w-5" aria-hidden />
            </a>
          )}
        </>
      }
      details={
        <dl className="space-y-3.5 text-sm">
          {pkg.kind === "shop" && <Detail label="Collect from">{shopPlace(pkg)}</Detail>}
          <Detail label="Deliver to">
            {pkg.buyerName && <span className="block">{pkg.buyerName}</span>}
            <span className="block font-normal text-white/90">{buyerPlace(pkg)}</span>
            {pkg.buyerPhone && (
              <a href={`tel:${pkg.buyerPhone.replace(/\s/g, "")}`} className="mt-1 inline-flex h-10 items-center gap-2 rounded-full font-semibold text-lime hover:text-white focus-visible:outline-2 focus-visible:outline-lime">
                <Phone className="h-4 w-4" aria-hidden />
                {pkg.buyerPhone}
              </a>
            )}
          </Detail>
          <Detail label="In the parcel">{pkg.items.join(", ")}</Detail>
          {pkg.note && <Detail label="Buyer's note">{pkg.note}</Detail>}
        </dl>
      }
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-lime">
        <span className="relative flex h-2.5 w-2.5" aria-hidden>
          <span className="absolute inline-flex h-full w-full rounded-full bg-lime opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-lime" />
        </span>
        {nextStepOf(pkg)}
      </p>
      <h2 className="mt-1 font-sans text-3xl font-extrabold tracking-tight break-words">{pkg.orderCode}</h2>
      <p className="mt-1.5 flex max-w-[85%] items-start gap-2 text-sm text-white">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-lime" aria-hidden />
        <span className="line-clamp-2">{destinationOf(pkg)}</span>
      </p>
    </DutyCard>
  );
}

function NoDelivery({ waiting }: { waiting: number }) {
  return (
    <DutyCard
      photoUrl={PHOTO}
      actions={
        waiting > 0 ? (
          <SectionLink href={OFFERS} className={limeButton}>
            See offers
          </SectionLink>
        ) : undefined
      }
    >
      <h2 className="font-sans text-3xl font-extrabold tracking-tight">{waiting > 0 ? "Ready to ride?" : "Nothing in progress"}</h2>
      <p className="mt-1.5 max-w-[75%] text-sm text-white">
        {waiting > 0
          ? `${waiting} ${waiting === 1 ? "delivery is" : "deliveries are"} open in your state.`
          : "New deliveries in your state show here as soon as they open."}
      </p>
    </DutyCard>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-white/80">{label}</dt>
      <dd className="mt-0.5 font-semibold break-words">{children}</dd>
    </div>
  );
}

const ROW =
  "flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[#FAF8F5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand";

function OfferBody({ icon: Icon, title, text, tag }: { icon: typeof Truck; title: string; text: string; tag: string }) {
  return (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFF6F2] text-[#0F7A56]">
        <Icon className="h-[18px] w-[18px]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="mt-0.5 block truncate text-sm text-[#5D5952]">{text}</span>
      </span>
      <Pill tone="todo">{tag}</Pill>
      <ChevronRight className="hidden h-4 w-4 shrink-0 text-[#9E9990] sm:block" aria-hidden />
    </>
  );
}

/** Deliveries as rows. Each row opens that delivery. */
export function DeliveryRows({ packages }: { packages: RiderPackage[] }) {
  return (
    <ul className="-mx-2 divide-y divide-[#F0EDE7]">
      {packages.map((pkg) => (
        <li key={`${pkg.orderId}:${pkg.sellerId}`}>
          <Link href={deliveryHref(pkg)} className={ROW}>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{pkg.orderCode}</span>
              <span className="mt-0.5 block truncate text-sm text-[#5D5952]">{destinationOf(pkg)}</span>
            </span>
            <Pill tone={statusTone(pkg)}>{statusLabel(pkg)}</Pill>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#9E9990]" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
