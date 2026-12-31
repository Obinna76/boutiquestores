"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { canGoBackInStore, type VisitArea } from "@/lib/navigation/visit-trail";

/** The round back button in every top bar. Returns to the page before this one, or to `fallback` when this is the first page opened. */
export function BackButton({ fallback, area }: { fallback: string; area?: VisitArea }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        if (canGoBackInStore(area)) router.back();
        else router.push(fallback);
      }}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/70 bg-white/60 text-ink shadow-[0_4px_14px_rgba(0,0,0,0.12)] backdrop-blur-xl transition hover:bg-white/80 active:scale-95"
      aria-label="Go back"
    >
      <ArrowLeft className="h-5 w-5" />
    </button>
  );
}

export interface BackTarget {
  /** Page name shown beside the button. */
  title: string;
  fallback: string;
}

/** Back button and page name, in place of the profile button on pages opened from a list. */
export function TopBarBack({ target, area }: { target: BackTarget; area: VisitArea }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <BackButton fallback={target.fallback} area={area} />
      {/* Not a heading: each page has its own h1. */}
      <p className="truncate font-sans text-base font-bold tracking-[0.02em] text-ink sm:text-lg">{target.title}</p>
    </div>
  );
}
