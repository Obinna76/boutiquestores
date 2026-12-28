"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { SHOP_MENU } from "@/lib/utils/audience";

const MORE_LINKS = [
  { label: "All items", href: "/shop" },
  { label: "Newest first", href: "/shop?sort=newest" },
  { label: "Offers", href: "/offers" },
];

/** The Shop link with a drop-down of women's and men's categories. Opens on hover, or with the arrow button. */
export function ShopMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div
      className="flex h-16 items-center"
      onPointerEnter={(event) => event.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && close()}
      onKeyDown={(event) => event.key === "Escape" && close()}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <Link href="/shop" onClick={close} className="text-[13px] font-medium text-ink transition-colors hover:text-ink-muted">
        Shop
      </Link>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="shop-menu"
        aria-label="Shop categories"
        className="ml-0.5 flex h-7 w-6 items-center justify-center rounded-full text-ink hover:bg-surface-muted"
      >
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {open && (
        <div id="shop-menu" className="absolute inset-x-0 top-16 z-50 border-y border-[#ECE8E1] bg-surface shadow-[0_18px_40px_rgba(0,0,0,0.08)]">
          <div className="mx-auto grid max-w-7xl grid-cols-3 gap-10 px-6 py-8 lg:px-10">
            {[...SHOP_MENU, { title: "More to shop", links: MORE_LINKS }].map((group) => (
              <div key={group.title}>
                <p className="font-sans text-base font-extrabold text-[#111111]">{group.title}</p>
                <ul className="mt-2 divide-y divide-[#ECE8E1]">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={close}
                        className="group flex items-center justify-between py-3 text-sm font-medium text-[#4D4942] transition hover:text-[#0B5A40]"
                      >
                        {link.label}
                        <ArrowRight className="h-4 w-4 text-[#0F7A56] opacity-0 transition group-hover:opacity-100" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
