"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowRight, Bike, ShoppingBag, Warehouse, type LucideIcon } from "lucide-react";
import { CentreAppPreview } from "@/components/business/landing/centre-demo";
import { RiderAppPreview } from "@/components/business/landing/rider-demo";
import { SellerAppPreview } from "@/components/sellers/landing/SellerAppPreview";

const APPS: { key: string; icon: LucideIcon; title: string; text: string; href: string; link: string; preview: ReactNode }[] = [
  {
    key: "seller",
    icon: ShoppingBag,
    title: "Seller",
    text: "Add products, see the orders to pack and follow what you have earned.",
    href: "/sell",
    link: "Open seller page",
    preview: <SellerAppPreview />,
  },
  {
    key: "rider",
    icon: Bike,
    title: "Rider",
    text: "See the deliveries open in your state, accept one and mark it as delivered.",
    href: "/ride",
    link: "Open rider page",
    preview: <RiderAppPreview />,
  },
  {
    key: "officer",
    icon: Warehouse,
    title: "Collection officer",
    text: "Confirm goods from sellers and hand them to the bus for each destination.",
    href: "/collect",
    link: "Open collection officer page",
    preview: <CentreAppPreview />,
  },
];

/** The three business apps side by side: choose one to look around its sample. */
export function AppSwitcher() {
  const [active, setActive] = useState(APPS[0].key);
  const current = APPS.find((app) => app.key === active) ?? APPS[0];

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
      <div>
        <div role="group" aria-label="Choose an app to look at" className="grid gap-2">
          {APPS.map(({ key, icon: Icon, title, text }) => {
            const on = key === current.key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActive(key)}
                aria-pressed={on}
                className={`flex items-start gap-4 rounded-2xl border p-4 text-left transition ${
                  on ? "border-[#111111] bg-white shadow-sm" : "border-[#ECE8E1] hover:bg-[#FBFAF7]"
                }`}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${on ? "bg-[#0B3D2E] text-lime" : "bg-[#ECE8E1] text-[#4D4942]"}`}>
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span>
                  <span className="block font-sans text-base font-bold text-[#111111]">{title}</span>
                  <span className="mt-1 block text-sm text-[#4D4942]">{text}</span>
                </span>
              </button>
            );
          })}
        </div>
        <Link href={current.href} className="mt-5 inline-flex h-11 items-center gap-2 text-sm font-semibold text-[#111111] hover:underline">
          {current.link} <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      {/* The key starts each app on its first tab. */}
      <div key={current.key}>{current.preview}</div>
    </div>
  );
}
