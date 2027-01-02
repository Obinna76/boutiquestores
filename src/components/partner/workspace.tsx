"use client";

import { useId, useState, type ReactNode } from "react";
import { AlertCircle, ChevronDown, ChevronRight, X, type LucideIcon } from "lucide-react";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { AnimatedNumber } from "@/components/ui/dashboard-charts";
import { Skeleton } from "@/components/ui/motion";

/** Shared building blocks for the seller, rider and collection workspaces. */

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export const primaryButton = `inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold whitespace-nowrap text-white transition hover:bg-brand-hover active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 ${FOCUS}`;
export const secondaryButton = `inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#DED9D0] bg-white px-5 text-sm font-semibold whitespace-nowrap text-[#111111] transition hover:border-brand hover:bg-[#F6FAF8] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 ${FOCUS}`;

/** Morning, afternoon or evening, from the person's own clock. */
export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
}

/** e.g. "Fri 1 Jan, 8:18 pm" */
export function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase();
  return `${day}, ${time}`;
}

/** e.g. "Wed 30 Dec" from 2026-12-30. Anything that is not a date is shown as it is. */
export function formatDay(key: string | undefined): string {
  if (!key) return "—";
  const d = new Date(`${key}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return key;
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export function PageHead({
  title,
  subtitle,
  eyebrow,
  action,
}: {
  title: string;
  subtitle?: ReactNode;
  eyebrow?: string;
  action?: ReactNode;
}) {
  return (
    <header>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          {eyebrow && <p className="text-sm text-[#6E6A63]">{eyebrow}</p>}
          <h1 className="font-sans text-2xl font-extrabold tracking-tight break-words text-[#111111] sm:text-[28px] sm:leading-9">{title}</h1>
          {subtitle && <div className="mt-1 max-w-2xl text-sm text-[#5D5952]">{subtitle}</div>}
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
    </header>
  );
}

/** White surface with an optional title row. With `fold`, phones show only the title until it is tapped. */
export function Card({
  title,
  count,
  link,
  children,
  className = "",
  fold = false,
}: {
  title?: string;
  count?: number;
  link?: { href: string; label: string };
  children: ReactNode;
  className?: string;
  fold?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const folds = fold && !!title;
  const closed = folds && !open;
  const heading = (
    <>
      {title}
      {count !== undefined && <span className="ml-2 text-sm font-semibold text-[#6E6A63] tabular-nums">{count}</span>}
    </>
  );
  return (
    <section className={`min-w-0 rounded-2xl border border-[#E9E5DC] bg-white p-4 shadow-[0_1px_2px_rgba(17,17,17,0.04)] sm:p-5 ${className}`}>
      {title && (
        <div className={`flex items-center justify-between gap-3 ${closed ? "sm:mb-3" : "mb-3"}`}>
          <h2 className={`min-w-0 font-sans text-base font-bold text-[#111111] ${folds ? "flex-1" : "truncate"}`}>
            {folds ? (
              <>
                <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={bodyId} className={`-my-2 flex min-h-11 w-full items-center gap-2 text-left sm:hidden ${FOCUS}`}>
                  <span className="min-w-0 flex-1 truncate">{heading}</span>
                  <ChevronDown className={`h-5 w-5 shrink-0 text-[#6E6A63] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
                </button>
                <span className="hidden truncate sm:block">{heading}</span>
              </>
            ) : (
              heading
            )}
          </h2>
          {link && (
            <SectionLink href={link.href} className={`-my-2 inline-flex h-10 shrink-0 items-center gap-0.5 rounded-full text-sm font-semibold text-[#0F6A4B] hover:text-brand ${FOCUS}`}>
              {link.label}
              <ChevronRight className="h-4 w-4" aria-hidden />
            </SectionLink>
          )}
        </div>
      )}
      {folds ? (
        <div id={bodyId} className={closed ? "max-sm:hidden" : ""}>
          {children}
        </div>
      ) : (
        children
      )}
    </section>
  );
}

/** One headline number. With `href` the whole card opens the matching section. `attention` marks work that is waiting. */
export function Metric({
  label,
  value,
  hint,
  icon: Icon,
  href,
  attention = false,
}: {
  label: string;
  value: number | string;
  hint: string;
  icon: LucideIcon;
  href?: string;
  attention?: boolean;
}) {
  const cls = "flex h-full min-w-0 flex-col rounded-2xl border border-[#E9E5DC] bg-white p-4 shadow-[0_1px_2px_rgba(17,17,17,0.04)] sm:p-5";
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[#5D5952]">{label}</span>
        <Icon className={`h-[18px] w-[18px] shrink-0 ${attention ? "text-[#B26A00]" : "text-[#0F7A56]"}`} aria-hidden />
      </span>
      <span className="mt-2 font-sans text-2xl font-extrabold tracking-tight text-[#111111] sm:text-[28px]">
        {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
      </span>
      <span className={`mt-0.5 text-xs leading-snug ${attention ? "font-semibold text-[#8A5200]" : "text-[#6E6A63]"}`}>{hint}</span>
    </>
  );
  if (!href) return <div className={cls}>{body}</div>;
  return (
    <SectionLink href={href} className={`${cls} transition hover:border-[#9FD4BF] hover:shadow-md ${FOCUS}`}>
      {body}
    </SectionLink>
  );
}

export type PillTone = "neutral" | "todo" | "moving" | "done" | "bad";

const PILL: Record<PillTone, string> = {
  neutral: "bg-[#F1EEE8] text-[#4D4942]",
  todo: "bg-[#FFF0CC] text-[#7A4A00]",
  moving: "bg-[#E1EDFB] text-[#184F90]",
  done: "bg-[#DDF3E9] text-[#0B5A40]",
  bad: "bg-rose-100 text-rose-800",
};

export function Pill({ tone = "neutral", children }: { tone?: PillTone; children: ReactNode }) {
  return <span className={`inline-flex w-fit shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${PILL[tone]}`}>{children}</span>;
}

/** Nothing to show. Says what will appear here, and can offer the next step. */
export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF6F2] text-[#0F7A56]">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-3 font-sans text-base font-bold text-[#111111]">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-[#6E6A63]">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Shown when a page's data did not load, instead of an empty list that would look like "nothing here". */
export function LoadProblem({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-[#E9E5DC] bg-white px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-700">
        <AlertCircle className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-3 font-sans text-base font-bold text-[#111111]">This did not load</p>
      <p className="mt-1 text-sm text-[#5D5952]">{message}</p>
      <button type="button" onClick={onRetry ?? (() => window.location.reload())} className={`${primaryButton} mt-5`}>
        Try again
      </button>
    </div>
  );
}

/** Page-shaped placeholder while the first data loads. */
export function WorkspaceSkeleton({ label = "Loading your workspace" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-56" />
      </div>
      <Skeleton className="h-40 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-56 w-full rounded-2xl" />
    </div>
  );
}

/** One result message above the bottom bar, visible wherever the person has scrolled. Success messages close themselves. */
/** A problem message at the bottom of the screen. Success is shown by the feedback screen. */
export function Toast({ error, onClose }: { error: string | null; onClose: () => void }) {
  if (!error) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-50 flex justify-center px-4 lg:bottom-6 lg:pl-64">
      <div
        role="alert"
        className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl bg-[#9F1239] px-4 py-3 text-sm font-medium text-white shadow-xl"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1">{error}</p>
        <button type="button" onClick={onClose} aria-label="Close message" className="-m-2 p-2 text-white/75 hover:text-white">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** A single centred message: application status, wrong account and similar. */
export function MessagePanel({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text: string; children?: ReactNode }) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-[#E9E5DC] bg-white px-6 py-10 text-center shadow-[0_1px_2px_rgba(17,17,17,0.04)] sm:px-10">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand text-lime">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="mt-5 font-sans text-xl font-extrabold text-[#111111]">{title}</h1>
      <p className="mt-2 text-sm text-[#5D5952]">{text}</p>
      {children && <div className="mt-6 flex flex-col items-center gap-3">{children}</div>}
    </section>
  );
}
