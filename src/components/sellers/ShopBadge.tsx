import { Playfair_Display } from "next/font/google";
import type { LucideIcon } from "lucide-react";

export const shopSerif = Playfair_Display({ subsets: ["latin"], weight: "700", style: "italic" });

/**
 * A round black and gold badge: a picture over a name. Shops have a hanger; other partners pass their own `icon`.
 * `small` is the top bar size. Without it the badge is the large one on the shop page.
 */
export function ShopBadge({ name, small = false, icon: Icon, className = "" }: { name: string; small?: boolean; icon?: LucideIcon; className?: string }) {
  const art = small ? "w-5" : "w-10 sm:w-16";
  return (
    <span
      aria-hidden
      className={`flex shrink-0 flex-col items-center justify-center rounded-full bg-[#0D0A0B] text-center text-[#F2D27E] ${
        small ? "h-11 w-11 px-0.5 pb-1.5" : "h-26 w-26 border-2 border-white px-1.5 sm:h-44 sm:w-44"
      } ${className}`}
    >
      {Icon ? (
        <Icon className={`${art} ${small ? "h-4" : "h-8"}`} aria-hidden />
      ) : (
        <svg viewBox="0 0 48 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={art}>
          <path d="M21 6.5a3.5 3.5 0 1 1 4.6 3.3c-1 .4-1.6 1-1.6 2.2v1L44 23c1.6.9 1 3-.8 3H4.8C3 26 2.4 23.9 4 23l20-10" />
        </svg>
      )}
      <span className={`${shopSerif.className} line-clamp-2 max-w-full leading-[1.1] break-words capitalize ${small ? "text-[7px]" : "text-sm sm:text-2xl"}`}>{name}</span>
      {!small && <span className="mt-1 h-px w-10 bg-current sm:w-16" />}
    </span>
  );
}
