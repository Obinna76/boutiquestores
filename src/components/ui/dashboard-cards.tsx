"use client";

import { useId, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import { AnimatedNumber } from "@/components/ui/dashboard-charts";

export type DashTone = "blue" | "green" | "amber" | "violet";

const TONE: Record<DashTone | "plain" | "attention", { card: string; icon: string }> = {
  plain: { card: "border-[#E9E5DC] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]", icon: "bg-[#EFF6F2] text-[#0F7A56]" },
  attention: { card: "border-[#E9E5DC] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]", icon: "bg-[#FFF0CC] text-[#8A5200]" },
  blue: { card: "border-[#D3E3F7] bg-[#F1F7FE]", icon: "bg-[#2A78D6] text-white" },
  green: { card: "border-[#CBE9DD] bg-[#EFFAF5]", icon: "bg-[#0F7A56] text-white" },
  amber: { card: "border-[#F5E0AE] bg-[#FFF9EA]", icon: "bg-[#F5B52E] text-[#3D2A00]" },
  violet: { card: "border-[#DCD7F3] bg-[#F6F4FD]", icon: "bg-[#4A3AA7] text-white" },
};

/** The green banner at the top of a dashboard. */
export function DashHero({
  eyebrow,
  title,
  subtitle,
  action,
  children,
  as: Heading = "h2",
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children?: ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-brand p-5 text-white sm:p-7">
      <svg aria-hidden viewBox="0 0 300 300" className="pointer-events-none absolute -top-40 -right-28 h-80 w-80 motion-safe:animate-drift">
        <circle cx="150" cy="150" r="140" fill="#145540" />
        <circle cx="150" cy="150" r="98" fill="#1B6B51" />
        <circle cx="150" cy="150" r="40" fill="#D4F53C" />
      </svg>
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 pr-28 sm:pr-0">
          <p className="text-xs font-semibold text-lime">{eyebrow}</p>
          <Heading className="mt-1 font-sans text-2xl font-extrabold tracking-tight break-words sm:text-3xl">{title}</Heading>
          {subtitle && <p className="mt-2 max-w-xl text-sm text-white/80">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children && <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">{children}</div>}
    </section>
  );
}

/** A white card with a title, an optional count and an optional action. Shared by the seller and collection dashboards. */
export function DashCard({
  title,
  count,
  action,
  children,
  className = "",
}: {
  title: string;
  count?: number;
  action?: { label: string; onClick: () => void };
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-[#E7E3DB] bg-white p-4 sm:p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate font-sans text-sm font-bold text-[#111111] sm:text-base">{title}</h3>
          {count !== undefined && (
            <span className="shrink-0 rounded-full bg-[#F4F1EC] px-2 py-0.5 text-[11px] font-bold text-[#4D4942]">{count}</span>
          )}
        </div>
        {action && (
          <button type="button" onClick={action.onClick} className="shrink-0 text-xs font-semibold text-[#111111] hover:underline">
            {action.label}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/** A summary number. Numbers count up; strings show as they are. With onClick it is a button that opens the matching tab. */
export function DashStat({
  label,
  value,
  format,
  hint,
  icon: Icon,
  onClick,
  tone = "green",
  compact = false,
  selected,
}: {
  label: string;
  value: string | number;
  format?: (n: number) => string;
  hint: string;
  icon: ComponentType<{ className?: string }>;
  onClick?: () => void;
  /** "plain" is the white card used in the workspaces. "attention" marks work that is waiting, and looks plain at zero. */
  tone?: DashTone | "plain" | "attention";
  /** Tighter on phones, with the icon hidden, so three fit in a row. */
  compact?: boolean;
  /** For cards that act as a filter: outlines the card while its filter is on. */
  selected?: boolean;
}) {
  const look = TONE[tone === "attention" && (value === 0 || value === "—") ? "plain" : tone];
  const body = (
    <>
      <div className="flex w-full items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#4D4942]">{label}</p>
        <span className={`${compact ? "hidden sm:flex" : "flex"} h-9 w-9 shrink-0 items-center justify-center rounded-xl ${look.icon}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 font-sans text-xl font-extrabold tracking-tight break-words text-[#111111] sm:text-2xl">
        {typeof value === "number" ? <AnimatedNumber value={value} format={format} /> : value}
      </p>
      <p className="mt-1 text-xs leading-snug text-[#5D5952]">{hint}</p>
    </>
  );
  const cls = `flex h-full w-full flex-col rounded-2xl border text-left sm:p-5 ${compact ? "p-3" : "p-4"} ${look.card}`;
  return onClick ? (
    <button type="button" onClick={onClick} aria-pressed={selected} className={`${cls} ${selected ? "ring-2 ring-brand" : ""} transition hover:-translate-y-0.5 hover:shadow-md active:translate-y-0`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** White pill link for the banner that goes back to the list a page was opened from. */
export function DashBackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-full bg-white px-4 text-xs font-semibold text-brand transition hover:bg-lime sm:self-auto"
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
      {label}
    </Link>
  );
}

const COUNT_TONE: Record<DashTone, string> = {
  blue: "bg-[#DDEBFB] text-[#184F90]",
  green: "bg-emerald-100 text-emerald-800",
  amber: "bg-amber-100 text-amber-900",
  violet: "bg-[#E6E1F8] text-[#3A2D86]",
};

/** Labelled counts for one list row. Zero counts are left out. */
export function CountPills({ items }: { items: { count: number; label: string; tone: DashTone }[] }) {
  const shown = items.filter((item) => item.count > 0);
  if (shown.length === 0) return <span className="text-xs text-[#6E6A63]">Nothing waiting</span>;
  return (
    <span className="flex flex-wrap justify-end gap-1.5">
      {shown.map((item) => (
        <span key={item.label} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${COUNT_TONE[item.tone]}`}>
          {item.count} {item.label}
        </span>
      ))}
    </span>
  );
}

export function DashEmpty({ text }: { text: string }) {
  return <p className="rounded-xl bg-[#FAF8F5] px-4 py-6 text-center text-sm text-[#6E6A63]">{text}</p>;
}

export interface DashNavItem<K extends string> {
  key: K;
  label: string;
  icon: ComponentType<{ className?: string }>;
  badge?: number;
  badgeLabel?: string;
}

/**
 * Section tabs: equal-width tabs on phones, a sidebar on desktop.
 * With `animated`, the active highlight slides between tabs instead of jumping.
 */
export function DashNav<K extends string>({
  ariaLabel,
  items,
  active,
  onSelect,
  animated = false,
}: {
  ariaLabel: string;
  items: DashNavItem<K>[];
  active: K;
  onSelect: (key: K) => void;
  animated?: boolean;
}) {
  const groupId = useId();
  const nav = (
    <nav aria-label={ariaLabel} className={`grid ${items.length === 3 ? "grid-cols-3" : "grid-cols-4"} gap-1 rounded-2xl border border-[#E7E3DB] bg-white p-1 lg:flex lg:flex-col lg:gap-1 lg:border-0 lg:bg-transparent lg:p-0`}>
      {items.map((item) => {
        const selected = active === item.key;
        const Icon = item.icon;
        const slides = animated && selected;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelect(item.key)}
            aria-current={selected ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-2.5 text-center transition lg:flex-row lg:justify-between lg:gap-3 lg:rounded-2xl lg:px-4 lg:py-3 lg:text-left ${
              selected ? (animated ? "text-white" : "bg-brand text-white") : "text-[#111111] hover:bg-brand/5"
            }`}
          >
            {slides && (
              <motion.span
                layoutId="dash-nav-pill"
                aria-hidden
                className="absolute inset-0 rounded-xl bg-brand lg:rounded-2xl"
              />
            )}
            <span className="relative flex flex-col items-center gap-1 lg:flex-row lg:gap-3">
              <Icon className={`h-4 w-4 ${selected ? "text-lime" : ""}`} />
              <span className="text-[11px] leading-tight font-semibold sm:text-xs lg:text-sm">{item.label}</span>
            </span>
            {item.badge !== undefined && item.badge > 0 && (
              <span
                aria-label={item.badgeLabel ?? `${item.badge} waiting`}
                className="absolute top-1 right-1 min-w-[18px] rounded-full bg-rose-600 px-1 text-[10px] leading-[18px] font-bold text-white lg:static"
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
  return <LayoutGroup id={groupId}>{nav}</LayoutGroup>;
}
