"use client";

import Image from "next/image";
import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { SectionLink } from "@/components/partner/WorkspaceNav";

/** The photo card and stage strip at the top of the seller, rider, collection and admin home pages. */

const LIME_FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime";

/** The main action on a green or photo card. */
export const limeButton = `inline-flex h-11 items-center justify-center gap-2 rounded-full bg-lime px-5 text-sm font-bold whitespace-nowrap text-brand shadow-[0_4px_14px_rgba(0,0,0,0.12)] transition hover:bg-white active:scale-[0.98] ${LIME_FOCUS}`;
/** A round icon-only button beside the main action. */
export const frostedIconButton = `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/70 bg-white/60 text-ink shadow-[0_4px_14px_rgba(0,0,0,0.12)] backdrop-blur-xl transition hover:bg-white/80 active:scale-95 ${LIME_FOCUS}`;

interface DutyCardProps {
  /** Shown darkened behind the card. Without one the card is plain green. */
  photoUrl?: string;
  children: ReactNode;
  actions?: ReactNode;
  /** Folded under the arrow button until it is opened. Leave out for no arrow. */
  details?: ReactNode;
  detailsLabel?: string;
}

export function DutyCard({ photoUrl, children, actions, details, detailsLabel = "More details" }: DutyCardProps) {
  const [opened, setOpened] = useState(false);
  const detailsId = useId();
  const open = opened && !!details;
  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-brand p-5 text-white sm:p-6">
      {photoUrl && (
        <div aria-hidden className="absolute inset-0 -z-10">
          {/* The photo fills the top. The tints keep the text readable on any photo and, when it is open, end in solid green behind the details. */}
          <div className={`absolute inset-x-0 top-0 ${open ? "h-3/4" : "h-full"}`}>
            <Image src={photoUrl} alt="" fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" />
            <div className="absolute inset-0 bg-brand/50" />
            <div className="absolute inset-0 bg-linear-to-r from-brand/75 to-transparent" />
            {open && <div className="absolute inset-0 bg-linear-to-t from-brand from-25% to-transparent to-75%" />}
          </div>
        </div>
      )}
      {children}
      {(actions || details) && (
        <div className="mt-4 flex items-center gap-2.5">
          {actions}
          {details && (
            <button type="button" onClick={() => setOpened((v) => !v)} aria-expanded={open} aria-controls={detailsId} aria-label={detailsLabel} className={frostedIconButton}>
              <ChevronDown className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
          )}
        </div>
      )}
      {details && (
        <div id={detailsId} hidden={!open} className="mt-8">
          {details}
        </div>
      )}
    </section>
  );
}

export interface Stage {
  label: string;
  /** A dash while the figures load. */
  count: number | "—";
  href: string;
  tone: "waiting" | "todo" | "moving" | "done";
}

const DOT: Record<Stage["tone"], string> = {
  waiting: "bg-[#B9B3A8]",
  todo: "bg-[#EDA100]",
  moving: "bg-[#2A78D6]",
  done: "bg-[#1BAA7A]",
};

/** Four stages of the work, in the order they happen. Each one opens its list. */
export function StageStrip({ label, stages }: { label: string; stages: Stage[] }) {
  return (
    <nav aria-label={label} className="grid flex-1 grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#E9E5DC] bg-[#E9E5DC] sm:grid-cols-4 lg:grid-cols-2">
      {stages.map((stage) => (
        <SectionLink
          key={stage.label}
          href={stage.href}
          className="bg-white px-4 py-3.5 transition-colors hover:bg-[#F6FAF8] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:px-5 sm:py-4"
        >
          <span className="flex items-center gap-2 text-[13px] font-medium text-[#5D5952]">
            <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${DOT[stage.tone]}`} />
            {stage.label}
          </span>
          <span className="mt-1 block font-sans text-2xl font-extrabold tracking-tight text-[#111111] tabular-nums">{stage.count}</span>
        </SectionLink>
      ))}
    </nav>
  );
}
