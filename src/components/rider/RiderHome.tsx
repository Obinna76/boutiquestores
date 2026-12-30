"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronRight, Inbox, MapPin, Truck } from "lucide-react";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { Card, Metric, PageHead, Pill, greeting } from "@/components/partner/workspace";
import { deliveryHref, destinationOf, nextStepOf, statusTone, statusLabel, type RiderPackage } from "@/components/rider/rider-model";

/** Rider home: the delivery to do now, then offers, totals and what comes after. */
export function RiderHome({ name, waiting, mine, delivered }: { name: string; waiting: number; mine: RiderPackage[]; delivered: number }) {
  const firstName = name.trim().split(" ")[0];
  const [current, ...later] = mine;

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHead eyebrow={greeting()} title={firstName || "Welcome back"} />

      <section className="relative overflow-hidden rounded-2xl bg-brand p-5 text-white sm:p-7">
        <svg aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-1/2 sm:block" viewBox="0 0 400 220" preserveAspectRatio="xMaxYMid slice">
          <path d="M20 200 C 120 180, 130 90, 220 100 S 330 60, 360 40" fill="none" stroke="#D4F53C" strokeOpacity="0.55" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
          <circle cx="360" cy="40" r="16" fill="#D4F53C" fillOpacity="0.2" />
          <circle cx="360" cy="40" r="6" fill="#D4F53C" />
        </svg>
        <div className="relative sm:max-w-md">
          {current ? (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold text-lime">
                <span className="relative flex h-2.5 w-2.5" aria-hidden>
                  <span className="absolute inline-flex h-full w-full rounded-full bg-lime opacity-60 motion-safe:animate-ping" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-lime" />
                </span>
                {nextStepOf(current)}
              </p>
              <h2 className="mt-2 font-sans text-2xl font-extrabold">{current.orderCode}</h2>
              <p className="mt-2 flex items-start gap-2 text-sm text-white/85">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-lime" aria-hidden />
                {destinationOf(current)}
              </p>
              <Link
                href={deliveryHref(current)}
                className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-lime px-6 text-sm font-bold text-brand transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto"
              >
                Open delivery <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </>
          ) : (
            <>
              <h2 className="font-sans text-2xl font-extrabold">{waiting > 0 ? "Ready to ride?" : "Nothing in progress"}</h2>
              <p className="mt-2 text-sm text-white/85">
                {waiting > 0
                  ? `${waiting} ${waiting === 1 ? "delivery is" : "deliveries are"} open in your state.`
                  : "New deliveries in your state show here as soon as they open."}
              </p>
              {waiting > 0 && (
                <SectionLink
                  href="/ride?tab=offers"
                  className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-lime px-6 text-sm font-bold text-brand transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto"
                >
                  See offers <ArrowRight className="h-4 w-4" aria-hidden />
                </SectionLink>
              )}
            </>
          )}
        </div>
      </section>

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Metric label="Offers" value={waiting} hint="Open to you" icon={Inbox} href="/ride?tab=offers" attention={waiting > 0} />
        <Metric label="Active" value={mine.length} hint="In progress" icon={Truck} href="/ride?tab=deliveries" />
        <Metric label="Done" value={delivered} hint="Delivered" icon={CheckCircle2} href="/ride?tab=delivered" />
      </div>

      {later.length > 0 && (
        <Card title="Up next" link={{ href: "/ride?tab=deliveries", label: "See all" }}>
          <DeliveryRows packages={later.slice(0, 4)} />
        </Card>
      )}
    </div>
  );
}

/** Deliveries as rows. Each row opens that delivery. */
export function DeliveryRows({ packages }: { packages: RiderPackage[] }) {
  return (
    <ul className="-mx-2 divide-y divide-[#F0EDE7]">
      {packages.map((pkg) => (
        <li key={`${pkg.orderId}:${pkg.sellerId}`}>
          <Link
            href={deliveryHref(pkg)}
            className="flex items-center gap-3 rounded-xl px-2 py-3.5 transition-colors hover:bg-[#FAF8F5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
          >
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
