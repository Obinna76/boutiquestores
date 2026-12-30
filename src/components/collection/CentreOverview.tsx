"use client";

import { ArrowRight, Boxes, CheckCircle2, ChevronRight, Clock, Truck, Users } from "lucide-react";
import type { AwaitingGoods, OutstandingOrder } from "@/lib/collection/awaiting";
import type { Seller } from "@/types/store";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { Card, Empty, Metric, PageHead, Pill, greeting, type PillTone } from "@/components/partner/workspace";

export const OUTSTANDING_STATUS: Record<OutstandingOrder["status"], { label: string; tone: PillTone }> = {
  awaiting_payment: { label: "Awaiting payment", tone: "neutral" },
  awaiting_packing: { label: "Not packed yet", tone: "todo" },
  packed: { label: "Packed, coming in", tone: "moving" },
};

const LIST_LIMIT = 5;

interface Props {
  /** This centre's address, e.g. /collect/lagos. */
  home: string;
  stateName: string;
  sellers: Seller[];
  awaiting: AwaitingGoods[];
  outstanding: OutstandingOrder[];
  readyForBucket: number;
}

/**
 * Collection centre home for one state. Built from the centre's own sellers and orders only.
 * Buyer details are not shown; seller notes stay with the centre.
 */
export function CentreOverview({ home, stateName, sellers, awaiting, outstanding, readyForBucket }: Props) {
  const tab = (key: string) => `${home}?tab=${key}`;
  const waitingBySeller = new Map<string, number>();
  for (const g of awaiting) waitingBySeller.set(g.sellerId, (waitingBySeller.get(g.sellerId) ?? 0) + 1);
  const sellerRows = sellers
    .map((s) => ({ id: s.id, name: s.businessName, waiting: waitingBySeller.get(s.id) ?? 0 }))
    .sort((a, b) => b.waiting - a.waiting || a.name.localeCompare(b.name));

  // The one thing to do next: goods at the counter come first, then the bus.
  const next =
    awaiting.length > 0
      ? { title: `${awaiting.length} ${awaiting.length === 1 ? "parcel" : "parcels"} to confirm`, text: "Sellers have brought these in. Check them and confirm they arrived.", href: tab("confirm"), button: "Confirm goods" }
      : readyForBucket > 0
        ? { title: `${readyForBucket} ready for the bus`, text: "Confirmed goods waiting to be handed to a bus company.", href: tab("bucket"), button: "Hand over" }
        : { title: "All caught up", text: "New parcels show here as soon as sellers bring them in.", href: null, button: "" };

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHead eyebrow={greeting()} title={`${stateName} collection centre`} />

      <section className="flex flex-col gap-5 rounded-2xl bg-brand p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div>
          <h2 className="font-sans text-2xl font-extrabold">{next.title}</h2>
          <p className="mt-1.5 text-sm text-white/85">{next.text}</p>
        </div>
        {next.href && (
          <SectionLink
            href={next.href}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-lime px-6 text-sm font-bold text-brand transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {next.button} <ArrowRight className="h-4 w-4" aria-hidden />
          </SectionLink>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Metric label="Expected" value={outstanding.length} hint="Not brought in yet" icon={Clock} href={tab("submit")} />
        <Metric label="To confirm" value={awaiting.length} hint="At your counter" icon={Boxes} href={tab("confirm")} attention={awaiting.length > 0} />
        <Metric label="For the bus" value={readyForBucket} hint="Ready to hand over" icon={Truck} href={tab("bucket")} attention={readyForBucket > 0} />
        <Metric label="Sellers" value={sellers.length} hint="In this state" icon={Users} />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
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

          <Card title="Expected from sellers" count={outstanding.length} link={outstanding.length > 0 ? { href: tab("submit"), label: "See all" } : undefined}>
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

        <Card title="Sellers" count={sellerRows.length}>
          {sellerRows.length === 0 ? (
            <p className="text-sm text-[#6E6A63]">No sellers in this state yet.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-[#F0EDE7] overflow-y-auto">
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
