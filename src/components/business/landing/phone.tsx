import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Sample phone screens for the business landing pages. They hold example data only. */

/** Pass `interactive` when the screen has buttons, so screen readers can reach them. */
export function PhoneFrame({ children, label, interactive = false }: { children: ReactNode; label: string; interactive?: boolean }) {
  return (
    <div
      role={interactive ? "group" : "img"}
      aria-label={label}
      className="mx-auto w-[248px] rounded-[2.4rem] border-[10px] border-[#111111] bg-white p-3 shadow-xl"
    >
      <div className="h-[460px] overflow-hidden rounded-[1.6rem] bg-[#FBFAF7]">{children}</div>
    </div>
  );
}

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <p className="font-sans text-sm font-extrabold text-[#111111]">{title}</p>
      {children}
    </div>
  );
}

export function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#E6E1D8] bg-white px-3 py-2">
      <p className="text-[10px] font-semibold text-[#6E6A63]">{label}</p>
      <p className="text-xs text-[#111111]">{value}</p>
    </div>
  );
}

export function ScreenCard({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-[#E6E1D8] bg-white p-3">{children}</div>;
}

/** A picture of a button inside a sample screen. It does nothing when tapped. */
export function ScreenButton({ children, tone = "dark" }: { children: ReactNode; tone?: "dark" | "green" }) {
  return (
    <div className={`rounded-xl py-2.5 text-center text-[11px] font-bold text-white ${tone === "green" ? "bg-[#0B3D2E]" : "bg-[#111111]"}`}>{children}</div>
  );
}

export function ScreenStatus({ children }: { children: ReactNode }) {
  return <div className="rounded-xl bg-[#F1F7FE] px-3 py-2 text-xs font-semibold text-[#1F5FA8]">{children}</div>;
}

export function Stat({ label, value, icon: Icon, tone }: { label: string; value: string; icon?: LucideIcon; tone?: "alert" }) {
  return (
    <div className="rounded-xl border border-[#E6E1D8] bg-white p-2.5">
      <p className="flex items-center gap-1 text-[9px] font-semibold text-[#6E6A63]">
        {Icon && <Icon className="h-3 w-3" aria-hidden />}
        {label}
      </p>
      <p className={`mt-0.5 text-sm font-extrabold ${tone === "alert" ? "text-red-600" : "text-[#111111]"}`}>{value}</p>
    </div>
  );
}

export function Row({ title, meta }: { title: string; meta: string }) {
  return (
    <div className="rounded-xl border border-[#E6E1D8] bg-white p-3">
      <p className="text-[11px] font-bold text-[#111111]">{title}</p>
      <p className="text-[10px] text-[#6E6A63]">{meta}</p>
    </div>
  );
}

export function RowHeading({ children }: { children: ReactNode }) {
  return <p className="text-[10px] font-bold tracking-wider text-[#6E6A63] uppercase">{children}</p>;
}
