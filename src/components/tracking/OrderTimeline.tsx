"use client";

import { Check, X } from "lucide-react";
import { motion } from "motion/react";
import { DashCard, DashEmpty } from "@/components/ui/dashboard-cards";
import { formatTrackingDate } from "@/lib/tracking/tracking-service";
import type { TrackingEvent } from "@/types/store";

/** Every checkpoint of the order, newest first. */
export function OrderTimeline({ events }: { events: TrackingEvent[] }) {
  if (events.length === 0) {
    return (
      <DashCard title="Delivery history">
        <DashEmpty text="Updates will show here once your order starts moving." />
      </DashCard>
    );
  }
  return (
    <DashCard title="Delivery history">
      <motion.ol className="mt-2" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } } }}>
        {events.map((event, index) => {
          const isLatest = index === 0;
          const isLast = index === events.length - 1;
          const Icon = event.status === "cancelled" ? X : Check;
          return (
            <motion.li
              key={`${event.status}-${event.timestamp}-${index}`}
              variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
              className="relative flex gap-3.5 pb-6 last:pb-1"
            >
              {!isLast && <span aria-hidden className="absolute top-7 bottom-0 left-[13px] w-0.5 bg-[#CBE9DD]" />}
              <span
                className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                  event.status === "cancelled"
                    ? "bg-rose-100 text-rose-800"
                    : isLatest
                      ? "bg-brand text-lime ring-4 ring-lime/50"
                      : "bg-[#DDF3E9] text-[#0B5A40]"
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={2.5} aria-hidden />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex flex-col gap-x-3 sm:flex-row sm:items-baseline sm:justify-between">
                  <p className={`text-sm text-[#111111] ${isLatest ? "font-bold" : "font-semibold"}`}>{event.title}</p>
                  <time dateTime={event.timestamp} className="shrink-0 text-xs text-[#6E6A63]">
                    {formatTrackingDate(event.timestamp)}
                  </time>
                </div>
                <p className="mt-0.5 text-sm break-words text-[#5D5952]">{event.location}</p>
                {event.note && <p className="mt-2 rounded-xl bg-[#F7F5F2] px-3 py-2 text-sm break-words text-[#4D4942]">{event.note}</p>}
              </div>
            </motion.li>
          );
        })}
      </motion.ol>
    </DashCard>
  );
}
