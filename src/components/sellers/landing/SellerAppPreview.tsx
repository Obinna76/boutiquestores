"use client";

import { useState } from "react";
import { Copy, Home, Package, Settings, Wallet } from "lucide-react";
import { PhoneFrame } from "@/components/sellers/landing/Walkthrough";

type Tab = "dashboard" | "products" | "settings";

const TABS: { key: Tab; label: string; icon: typeof Home }[] = [
  { key: "dashboard", label: "Dashboard", icon: Home },
  { key: "products", label: "Products", icon: Package },
  { key: "settings", label: "Settings", icon: Settings },
];

/** A tappable picture of the seller workspace. Sample data only, marked as an example. */
export function SellerAppPreview() {
  const [tab, setTab] = useState<Tab>("dashboard");

  return (
    <PhoneFrame label="Example of the seller app">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between bg-[#0B3D2E] px-4 py-3 text-white">
          <span className="font-sans text-xs font-extrabold">Seller workspace</span>
          <span className="rounded-full bg-lime px-2 py-0.5 text-[9px] font-bold text-[#0B3D2E]">EXAMPLE</span>
        </div>

        <div className="flex-1 space-y-3 overflow-hidden p-3">
          {tab === "dashboard" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Sales today" value="₦74,000" />
                <Stat label="Your earnings" value="₦70,300" />
                <Stat label="Orders to pack" value="3" tone="alert" />
                <Stat label="Products live" value="12" />
              </div>
              <p className="text-[10px] font-bold tracking-wider text-[#6E6A63] uppercase">Waiting for you</p>
              <Row title="Ankara two-piece set × 1" meta="Paid · pack within 48 hrs" />
              <Row title="Denim jacket × 2" meta="Packed · waiting for pickup" />
            </>
          )}

          {tab === "products" && (
            <>
              <Row title="Ankara two-piece set" meta="₦18,500 · 12 in stock · Live" />
              <Row title="Leather tote bag" meta="₦32,000 · 4 in stock · Live" />
              <Row title="Men's linen shirt" meta="₦12,000 · Waiting for review" />
              <div className="rounded-xl bg-[#111111] py-2.5 text-center text-[11px] font-bold text-white">+ Add product</div>
            </>
          )}

          {tab === "settings" && (
            <>
              <div className="rounded-xl border border-[#E6E1D8] bg-white p-3">
                <p className="text-[10px] font-semibold text-[#6E6A63]">Your shop link</p>
                <p className="mt-1 truncate text-[11px] text-[#111111]">boutiquestores.ng/example-boutique</p>
                <div className="mt-2 flex w-fit items-center gap-1 rounded-full bg-[#111111] px-3 py-1.5 text-[10px] font-bold text-white">
                  <Copy className="h-3 w-3" aria-hidden /> Copy
                </div>
              </div>
              <Row title="Payout account" meta="Bank account verified · paid after each sale is complete" />
              <Row title="Commission" meta="5% of item price · delivery fees not included" />
            </>
          )}
        </div>

        <nav className="grid grid-cols-3 border-t border-[#E6E1D8] bg-white">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-pressed={tab === key}
              className={`flex flex-col items-center gap-0.5 py-2 text-[9px] font-semibold ${tab === key ? "text-[#0B3D2E]" : "text-[#6E6A63]"}`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </button>
          ))}
        </nav>
      </div>
    </PhoneFrame>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "alert" }) {
  return (
    <div className="rounded-xl border border-[#E6E1D8] bg-white p-2.5">
      <p className="flex items-center gap-1 text-[9px] font-semibold text-[#6E6A63]">
        {label === "Your earnings" && <Wallet className="h-3 w-3" aria-hidden />}
        {label}
      </p>
      <p className={`mt-0.5 text-sm font-extrabold ${tone === "alert" ? "text-red-600" : "text-[#111111]"}`}>{value}</p>
    </div>
  );
}

function Row({ title, meta }: { title: string; meta: string }) {
  return (
    <div className="rounded-xl border border-[#E6E1D8] bg-white p-3">
      <p className="text-[11px] font-bold text-[#111111]">{title}</p>
      <p className="text-[10px] text-[#6E6A63]">{meta}</p>
    </div>
  );
}
