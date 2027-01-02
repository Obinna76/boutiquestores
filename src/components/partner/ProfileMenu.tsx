import type { ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { SectionLink } from "@/components/partner/WorkspaceNav";

/** The building blocks of a partner's profile menu. */

export const menuFocus = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand";

export function MenuGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="px-1 text-xs font-bold tracking-wider text-[#6E6A63] uppercase">{title}</h2>
      <ul className="mt-2 divide-y divide-[#F0EDE7] overflow-hidden rounded-2xl border border-[#E9E5DC] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
        {children}
      </ul>
    </section>
  );
}

export interface MenuRowProps {
  title: string;
  icon: LucideIcon;
  /** The current setting. */
  summary: string;
  warn?: boolean;
}

/** The icon, name and current setting shown on a menu button. */
export function MenuRowBody({ title, icon: Icon, summary, warn = false }: MenuRowProps) {
  return (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EFF6F2] text-[#0F7A56]">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-[#111111]">{title}</span>
        <span className={`block truncate text-sm ${warn ? "font-semibold text-[#8A5200]" : "text-[#6E6A63]"}`}>{summary}</span>
      </span>
    </>
  );
}

export function MenuRow({ href, ...body }: MenuRowProps & { href: string }) {
  return (
    <li>
      <SectionLink href={href} className={`flex min-h-18 items-center gap-3 px-4 py-3 transition hover:bg-[#F6FAF8] ${menuFocus}`}>
        <MenuRowBody {...body} />
        <ChevronRight className="h-5 w-5 shrink-0 text-[#9E9990]" aria-hidden />
      </SectionLink>
    </li>
  );
}
