"use client";

import type { ReactNode } from "react";
import { DashHero } from "@/components/ui/dashboard-cards";

/** Shared look for every partner workspace (rider, seller, collection officer). */

export function PartnerHeader({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <DashHero as="h1" eyebrow={eyebrow} title={title} subtitle={subtitle}>
      {children}
    </DashHero>
  );
}

export function StatTile({ label, value, tone = "default" }: { label: string; value: number | string; tone?: "default" | "alert" }) {
  return (
    <div className="rounded-2xl bg-[#145540] px-4 py-3">
      <p className={`font-sans text-2xl font-extrabold ${tone === "alert" ? "text-amber-300" : "text-white"}`}>{value}</p>
      <p className="mt-0.5 text-[11px] font-medium text-white/80">{label}</p>
    </div>
  );
}

export function PillTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-2">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
              active ? "bg-brand text-white" : "border border-[#DED9D0] bg-white text-[#111111] hover:bg-[#F7F5F2]"
            }`}
          >
            {tab.label}
            {tab.count !== undefined && tab.count > 0 && (
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active ? "bg-white text-[#111111]" : "bg-rose-600 text-white"}`}>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function PartnerCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-[#ECE8E1] bg-white p-4 sm:p-5 ${className}`}>{children}</div>;
}

export function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold text-[#111111]">
        {title}
        {count !== undefined && <span className="ml-1.5 font-medium text-[#6E6A63]">({count})</span>}
      </h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-[#DED9D0] bg-white px-4 py-6 text-center text-xs text-[#6E6A63]">{text}</p>
  );
}

const STATUS_STYLE: Record<string, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
  rejected: "border-red-200 bg-red-50 text-red-700",
  suspended: "border-red-200 bg-red-50 text-red-700",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_STYLE[status] ?? "border-[#DED9D0] bg-[#F7F5F2] text-[#111111]"}`}>
      {status}
    </span>
  );
}

export function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-2.5 text-xs text-red-700">
      {message}
    </p>
  );
}

export function NoticeLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="status" className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
      {message}
    </p>
  );
}

export const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none";
export const labelClass = "block text-xs font-semibold text-[#111111]";
