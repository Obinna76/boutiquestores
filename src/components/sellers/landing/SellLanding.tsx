"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, Link2, MessageCircle, ShieldCheck, Store, Users } from "lucide-react";
import { DashMotion, FadeSection, Stagger, StaggerItem } from "@/components/ui/motion";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { STORE_INFO } from "@/lib/constants/store";
import { SELLER_COMMISSION_PERCENT } from "@/lib/sellers/commission";
import { EarningsCalculator } from "@/components/sellers/landing/EarningsCalculator";
import { SellerAppPreview } from "@/components/sellers/landing/SellerAppPreview";
import { Walkthrough } from "@/components/sellers/landing/Walkthrough";

const PERKS = [
  { icon: Check, title: "Free to register", text: "No sign-up fee. You only pay the commission on sales that happen." },
  { icon: Link2, title: "Your own shop link", text: "Share your personal shop link on WhatsApp, Instagram or anywhere your customers are." },
  { icon: Users, title: "Simple enough for a small team", text: "Two people in a parlour can run it: add products, pack orders, and see what you have earned." },
  { icon: ShieldCheck, title: "Safe payments", text: "Buyers pay through a verified, secured payment page. You don't chase money, and if money is lost in a payment, the store handles it." },
];

const RULES = [
  "Sell new and original items only. No okrika, fairly used items or copies. Selling them can close your account.",
  `The store keeps ${SELLER_COMMISSION_PERCENT}% of the item price of each sale. Delivery fees are not commissioned.`,
  "Pack and dispatch within 48 hours of payment, and keep the delivery status updated. Items not delivered in 48 hours are cancelled.",
  "Payment to your bank account within 7 working days after a sale becomes payable (when the buyer confirms receipt, or 3 days after delivery).",
  "A refund for a cancelled item is taken from your share of that sale.",
  "Use a business email that is different from your shopping account.",
];

const PREPARE = ["Phone and WhatsApp number", "Shop name, address and state", "A photo of your shop front", "Your bank account (the name is checked automatically)", "A live selfie for identity checks"];

export function SellLanding() {
  const [joining, setJoining] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  function startRegister() {
    setJoining(true);
    // Wait for the form to render, then bring it into view.
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  return (
    <main className="bg-surface">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
        <DashMotion>
          {/* Hero */}
          <FadeSection>
            <section className="relative overflow-hidden rounded-3xl bg-[#0B3D2E] px-6 pt-72 pb-8 text-white sm:px-12 sm:pt-80 sm:pb-12 lg:py-16">
              <div className="grid items-center gap-10 lg:grid-cols-2">
                <div className="relative z-10">
                  <p className="inline-flex rounded-full bg-lime px-3 py-1 text-xs font-bold text-[#0B3D2E]">Free to register</p>
                  <h1 className="mt-5 font-sans text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl">
                    Put your shop in front of buyers across Nigeria.
                  </h1>
                  {/* Below lg the intro folds under this button so it covers less of the photo; on desktop it always shows. */}
                  <button
                    type="button"
                    onClick={() => setIntroOpen((open) => !open)}
                    aria-expanded={introOpen}
                    aria-controls="sell-intro"
                    aria-label="More about selling here"
                    className="mt-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/70 bg-white/60 text-ink shadow-[0_4px_14px_rgba(0,0,0,0.12)] backdrop-blur-xl transition hover:bg-white/80 active:scale-95 lg:hidden"
                  >
                    <ChevronDown className={`h-5 w-5 transition-transform ${introOpen ? "rotate-180" : ""}`} aria-hidden />
                  </button>
                  <p id="sell-intro" className={`mt-4 max-w-md text-base text-white/85 lg:block ${introOpen ? "block" : "hidden"}`}>
                    Register your business, post your products and get your own shop link. We handle the payments and the delivery
                    coordination, so you can focus on what you sell.
                  </p>
                  <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={startRegister}
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-lime px-7 text-sm font-bold text-[#0B3D2E] transition hover:bg-white"
                    >
                      Register my shop free
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </button>
                    <a
                      href={`https://wa.me/${STORE_INFO.whatsappNumber}?text=${encodeURIComponent("Hello, I want to sell on 9ja Boutique Stores.")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-white/40 px-7 text-sm font-semibold text-white transition hover:bg-white/10"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden /> Ask on WhatsApp
                    </a>
                  </div>
                </div>
                {/* Below lg the photo is the card's background, faded to green behind the text; on desktop it sits beside it. */}
                <div className="absolute inset-0 overflow-hidden lg:relative lg:inset-auto lg:aspect-[4/3] lg:w-full lg:rounded-2xl lg:bg-white/10">
                  <Image src="/images/sell_landing.png" alt="A smiling seller photographing her clothes to post them online" fill sizes="(min-width: 1024px) 560px, 1080px" className="object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B3D2E] from-35% via-[#0B3D2E]/80 via-60% to-transparent to-85% lg:hidden" aria-hidden />
                </div>
              </div>
            </section>
          </FadeSection>

          {/* Perks */}
          <Stagger className="grid gap-3 sm:grid-cols-2">
            {PERKS.map(({ icon: Icon, title, text }) => (
              <StaggerItem key={title} className="h-full">
                <div className="flex h-full items-start gap-4 rounded-2xl border border-[#ECE8E1] bg-white p-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1F7FE] text-[#1F5FA8]">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <h2 className="font-sans text-base font-bold text-[#111111]">{title}</h2>
                    <p className="mt-1 text-sm text-[#4D4942]">{text}</p>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </Stagger>

          {/* Walkthrough */}
          <section className="rounded-3xl border border-[#ECE8E1] bg-[#FBFAF7] p-6 sm:p-10">
            <p className="text-xs font-semibold tracking-wider text-[#6E6A63] uppercase">How it works</p>
            <h2 className="mt-2 font-sans text-2xl font-extrabold tracking-tight text-[#111111] sm:text-3xl">From registration to getting paid</h2>
            <div className="mt-8">
              <Walkthrough />
            </div>
          </section>

          {/* Seller app preview, for small screens */}
          <section className="rounded-3xl border border-[#ECE8E1] bg-white p-6 sm:p-10">
            <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">Your seller app</h2>
            <p className="mt-2 text-sm text-[#4D4942]">Tap the tabs to look around. This is an example.</p>
            <div className="mt-6">
              <SellerAppPreview />
            </div>
          </section>

          {/* Calculator and rules */}
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">See what you keep</h2>
              <EarningsCalculator />
            </div>
            <div className="rounded-3xl border border-[#ECE8E1] bg-white p-6 sm:p-8">
              <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">The rules, plainly</h2>
              <ul className="mt-5 space-y-3 text-sm text-[#4D4942]">
                {RULES.map((rule) => (
                  <li key={rule} className="flex gap-3">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Prepare */}
          <section className="rounded-3xl bg-[#F6F4FD] p-6 sm:p-10">
            <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">What to have ready</h2>
            <p className="mt-2 text-sm text-[#4D4942]">Registration takes a few minutes if you have these:</p>
            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {PREPARE.map((item) => (
                <li key={item} className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm text-[#111111]">
                  <Store className="h-4 w-4 shrink-0 text-[#4A3AA7]" aria-hidden /> {item}
                </li>
              ))}
            </ul>
          </section>

          {/* Register */}
          <section ref={formRef} id="register" className="scroll-mt-6 space-y-4 rounded-3xl border border-[#ECE8E1] bg-white p-6 sm:p-10">
            {!joining ? (
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">Ready to sell?</h2>
                  <p className="mt-1 text-sm text-[#4D4942]">Registration is free. Our team reviews each application.</p>
                </div>
                <button
                  type="button"
                  onClick={startRegister}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#111111] px-7 text-sm font-bold text-white transition hover:bg-[#2A2A2A]"
                >
                  Register my shop free <ArrowRight className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ) : (
              <BusinessAuthCard businessType="seller" as="h2" initialView="join" />
            )}
          </section>

          <p className="text-center text-xs text-[#6E6A63]">
            Questions? WhatsApp {STORE_INFO.whatsappDisplay} or call {STORE_INFO.phoneDisplay}.
          </p>
        </DashMotion>
      </div>
    </main>
  );
}
