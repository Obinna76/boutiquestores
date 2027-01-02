"use client";

import { CheckCircle2, ChevronRight, Truck } from "lucide-react";
import type { AwaitingGoods, OutstandingOrder } from "@/lib/collection/awaiting";
import type { Seller } from "@/types/store";
import { lagosDateKey } from "@/lib/collection/schedule";
import { DutyCard, StageStrip, limeButton } from "@/components/partner/duty";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { Card, Empty, Pill, formatDay, type PillTone } from "@/components/partner/workspace";

export const OUTSTANDING_STATUS: Record<OutstandingOrder["status"], { label: string; tone: PillTone }> = {
  awaiting_payment: { label: "Awaiting payment", tone: "neutral" },
  awaiting_packing: { label: "Not packed yet", tone: "todo" },
  packed: { label: "Packed, coming in", tone: "moving" },
};

const PHOTO = "/images/collection-duty.webp";
const LIST_LIMIT = 5;

/** Confirmed parcels that travel together. `date` is null when the destination has no delivery days set. */
export interface NextBus {
  key: string;
  destination: string;
  date: string | null;
  parcels: number;
}

interface Props {
  /** This centre's address, e.g. /collect/lagos. */
  home: string;
  stateName: string;
  sellers: Seller[];
  awaiting: AwaitingGoods[];
  outstanding: OutstandingOrder[];
  readyForBucket: number;
  buses: NextBus[];
  handedOver: number;
}

/**
 * Collection centre home for one state. Built from the centre's own sellers and orders only.
 * Buyer details are not shown; seller notes stay with the centre.
 */
export function CentreOverview({ home, stateName, sellers, awaiting, outstanding, readyForBucket, buses, handedOver }: Props) {
  const tab = (key: string) => `${home}?tab=${key}`;
  const waitingBySeller = new Map<string, number>();
  for (const g of awaiting) waitingBySeller.set(g.sellerId, (waitingBySeller.get(g.sellerId) ?? 0) + 1);
  const sellerRows = sellers
    .map((s) => ({ id: s.id, name: s.businessName, waiting: waitingBySeller.get(s.id) ?? 0 }))
    .sort((a, b) => b.waiting - a.waiting || a.name.localeCompare(b.name));
  const broughtBy = sellerRows.filter((s) => s.waiting > 0);
  const today = lagosDateKey(new Date());

  // The one thing to do next: goods at the counter come first, then the bus.
  const next =
    awaiting.length > 0
      ? { title: `${awaiting.length} ${awaiting.length === 1 ? "parcel" : "parcels"} to confirm`, text: "Sellers have brought these in. Check and confirm them.", href: tab("confirm"), button: "Confirm goods" }
      : readyForBucket > 0
        ? { title: `${readyForBucket} ready for the bus`, text: "Confirmed goods waiting to be handed to a bus company.", href: tab("bucket"), button: "Hand over" }
        : { title: "All caught up", text: "New parcels show here as soon as sellers bring them in.", href: null, button: "" };

  return (
    <div className="space-y-5 sm:space-y-6">
      <h1 className="sr-only">{stateName} collection centre</h1>
      <div className="grid items-start gap-4 lg:grid-cols-5 lg:grid-rows-[auto_1fr]">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <DutyCard
            photoUrl={PHOTO}
            actions={
              next.href ? (
                <SectionLink href={next.href} className={limeButton}>
                  {next.button}
                </SectionLink>
              ) : undefined
            }
            detailsLabel="Who brought them"
            details={
              broughtBy.length > 0 ? (
                <dl className="space-y-2.5 text-sm">
                  {broughtBy.map((s) => (
                    <div key={s.id} className="flex justify-between gap-3">
                      <dt className="min-w-0 truncate text-white/90">{s.name}</dt>
                      <dd className="shrink-0 font-semibold tabular-nums">
                        {s.waiting} {s.waiting === 1 ? "parcel" : "parcels"}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : undefined
            }
          >
            <p className="text-sm font-medium text-white/90">{stateName} collection centre</p>
            <h2 className="mt-1 font-sans text-3xl font-extrabold tracking-tight">{next.title}</h2>
            <p className="mt-1.5 max-w-[75%] text-sm text-white">{next.text}</p>
          </DutyCard>
          <StageStrip
            label="Parcels by stage"
            stages={[
              { label: "Expected", count: outstanding.length, href: tab("submit"), tone: "waiting" },
              { label: "To confirm", count: awaiting.length, href: tab("confirm"), tone: "todo" },
              { label: "For the bus", count: readyForBucket, href: tab("bucket"), tone: "moving" },
              { label: "Handed over", count: handedOver, href: tab("bucket"), tone: "done" },
            ]}
          />
        </div>

        <div className="grid min-w-0 gap-4 lg:col-span-3 lg:row-span-2">
          <Card title="To confirm" count={awaiting.length} link={awaiting.length > 0 ? { href: tab("confirm"), label: "Open" } : undefined}>
            {awaiting.length === 0 ? (
              <Empty icon={CheckCircle2} title="Nothing at the counter" text="Parcels that sellers bring in show here." />
            ) : (
              <ul className="-mx-2 divide-y divide-[#F0EDE7]">
                {awaiting.slice(0, LIST_LIMIT).map((g) => (
                  <li key={`${g.orderId}:${g.sellerId}`}>
                    <Row href={tab("confirm")} title={g.orderCode} text={`${g.sellerName} · ${g.items.join(", ")}`} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card fold title="Next buses" count={buses.length} link={buses.length > 0 ? { href: tab("bucket"), label: "Hand over" } : undefined}>
            {buses.length === 0 ? (
              <Empty icon={Truck} title="Nothing for the bus" text="Parcels you confirm are grouped here by destination and travel day." />
            ) : (
              <ul className="-mx-2 divide-y divide-[#F0EDE7]">
                {buses.slice(0, LIST_LIMIT).map((bus) => (
                  <li key={bus.key}>
                    <Row
                      href={tab("bucket")}
                      title={bus.destination}
                      text={`${bus.parcels} ${bus.parcels === 1 ? "parcel" : "parcels"}`}
                      pill={
                        !bus.date
                          ? { label: "No travel day set", tone: "neutral" }
                          : bus.date === today
                            ? { label: "Today", tone: "todo" }
                            : { label: formatDay(bus.date), tone: "moving" }
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card fold title="Expected from sellers" count={outstanding.length} link={outstanding.length > 0 ? { href: tab("submit"), label: "See all" } : undefined}>
            {outstanding.length === 0 ? (
              <Empty icon={CheckCircle2} title="Nothing outstanding" text="Every seller in this state has brought in their goods." />
            ) : (
              <ul className="-mx-2 divide-y divide-[#F0EDE7]">
                {outstanding.slice(0, LIST_LIMIT).map((o) => (
                  <li key={`${o.orderId}:${o.sellerId}`}>
                    <Row href={tab("submit")} title={o.orderCode} text={o.sellerName} pill={OUTSTANDING_STATUS[o.status]} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* Last on phones, under the stages on desktop. */}
        <Card fold title="Sellers" count={sellerRows.length} className="lg:col-span-2">
          {sellerRows.length === 0 ? (
            <p className="text-sm text-[#6E6A63]">No sellers in this state yet.</p>
          ) : (
            <ul className="max-h-72 divide-y divide-[#F0EDE7] overflow-y-auto">
              {sellerRows.map((s) => (
                <li key={s.id} className="flex min-h-11 items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate text-sm font-medium">{s.name}</span>
                  {s.waiting > 0 && <Pill tone="todo">{s.waiting} to confirm</Pill>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function Row({ href, title, text, pill }: { href: string; title: string; text: string; pill?: { label: string; tone: PillTone } }) {
  return (
    <SectionLink href={href} className="flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[#FAF8F5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="mt-0.5 block truncate text-sm text-[#5D5952]">{text}</span>
      </span>
      {pill && <Pill tone={pill.tone}>{pill.label}</Pill>}
      <ChevronRight className="h-4 w-4 shrink-0 text-[#9E9990]" aria-hidden />
    </SectionLink>
  );
}
