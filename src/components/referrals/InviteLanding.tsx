"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowRight, Gift, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { DashMotion, FadeSection, Stagger, StaggerItem } from "@/components/ui/motion";
import { saveReferralCode } from "@/lib/referrals/client";
import { useAccountStore } from "@/lib/store/account-store";

const POINTS = [
  { icon: ShoppingBag, title: "Boutiques in one place", text: "Clothes, shoes, bags and accessories from sellers across Nigeria.", card: "bg-[#F6F4FD] border-[#DCD7F3]", chip: "bg-[#4A3AA7] text-white" },
  { icon: ShieldCheck, title: "Pay safely", text: "Card, bank transfer or USSD on Paystack's secure page.", card: "bg-[#FFF9EA] border-[#F5E0AE]", chip: "bg-[#F5B52E] text-[#3D2A00]" },
  { icon: Truck, title: "Track your delivery", text: "Follow every order from the shop to your door.", card: "bg-[#F1F7FE] border-[#D3E3F7]", chip: "bg-[#2A78D6] text-white" },
];

/** What a friend sees when they open a referral link. Opening it saves the code for sign-up. */
export function InviteLanding({ code, firstName }: { code: string; firstName: string }) {
  const status = useAccountStore((s) => s.status);
  const openAuth = useAccountStore((s) => s.openAuth);

  useEffect(() => saveReferralCode(code), [code]);

  return (
    <main className="bg-surface">
      <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 sm:py-10">
        <DashMotion>
          <FadeSection>
            <section className="relative overflow-hidden rounded-3xl bg-brand px-6 py-10 text-white sm:px-12 sm:py-16">
              <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -right-28 -bottom-40 h-96 w-96 motion-safe:animate-drift sm:-right-10">
                <circle cx="200" cy="200" r="190" fill="#145540" />
                <circle cx="200" cy="200" r="135" fill="#4A3AA7" />
                <circle cx="200" cy="200" r="88" fill="#F5B52E" />
                <circle cx="200" cy="200" r="44" fill="#D4F53C" />
              </svg>
              <div className="relative max-w-xl">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime text-brand">
                  <Gift className="h-7 w-7" aria-hidden />
                </span>
                <h1 className="mt-6 font-sans text-3xl leading-tight font-extrabold tracking-tight break-words sm:text-5xl">
                  {firstName} invited you to 9ja Boutique Stores
                </h1>
                <p className="mt-4 max-w-md text-base text-white/85">
                  Create your free account and find something you love from boutiques across Nigeria.
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  {status !== "signed_in" && (
                    <button
                      type="button"
                      onClick={() => openAuth("signup")}
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-lime px-7 text-sm font-bold text-brand transition hover:bg-white"
                    >
                      Create my account
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                  <Link
                    href="/shop"
                    className="inline-flex h-12 items-center justify-center rounded-full bg-white px-7 text-sm font-semibold text-brand transition hover:bg-lime"
                  >
                    Look around the shop
                  </Link>
                </div>
                <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-black/25 px-4 py-2 text-sm">
                  Referral code <strong className="font-mono tracking-wider text-lime">{code}</strong>
                </p>
              </div>
            </section>
          </FadeSection>

          <Stagger className="mt-4 grid gap-3 sm:mt-5 sm:grid-cols-3">
            {POINTS.map(({ icon: Icon, title, text, card, chip }) => (
              <StaggerItem key={title} className="h-full">
                <div className={`flex h-full items-start gap-4 rounded-2xl border p-5 sm:flex-col ${card}`}>
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${chip}`}>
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
        </DashMotion>
      </div>
    </main>
  );
}
