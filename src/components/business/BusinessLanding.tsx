"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, MessageCircle } from "lucide-react";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { frostedIconButton } from "@/components/partner/duty";
import { DashMotion, FadeSection, Stagger, StaggerItem } from "@/components/ui/motion";
import { STORE_INFO } from "@/lib/constants/store";
import { COLLECT_LANDING, RIDE_LANDING } from "@/components/business/landing-content";
import { StepWalkthrough } from "@/components/business/landing/StepWalkthrough";

const LANDINGS = { rider: RIDE_LANDING, "collection officer": COLLECT_LANDING };

/** Landing page for a business type that is not free to start from scratch: rider or collection officer. */
export function BusinessLanding({ type }: { type: keyof typeof LANDINGS }) {
  const content = LANDINGS[type];
  const [form, setForm] = useState<"join" | "login" | null>(null);
  const [introOpen, setIntroOpen] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  function open(next: "join" | "login") {
    setForm(next);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  return (
    <main className="bg-surface">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
        <DashMotion>
          <FadeSection>
            <section className="relative grid items-center gap-8 overflow-hidden rounded-3xl bg-[#0B3D2E] px-6 pt-72 pb-8 text-white sm:px-12 sm:pt-80 sm:pb-12 lg:grid-cols-2 lg:pt-12">
              <div className="relative z-10">
                <p className="inline-flex rounded-full bg-lime px-3 py-1 text-xs font-bold text-[#0B3D2E]">{content.eyebrow}</p>
                <h1 className="mt-5 font-sans text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl">{content.title}</h1>
                {/* Below lg the intro folds under this button so it covers less of the photo; on desktop it always shows. */}
                <button
                  type="button"
                  onClick={() => setIntroOpen((v) => !v)}
                  aria-expanded={introOpen}
                  aria-controls="landing-intro"
                  aria-label="More about this work"
                  className={`${frostedIconButton} mt-4 lg:hidden`}
                >
                  <ChevronDown className={`h-5 w-5 transition-transform ${introOpen ? "rotate-180" : ""}`} aria-hidden />
                </button>
                <p id="landing-intro" className={`mt-4 max-w-md text-base text-white/85 lg:block ${introOpen ? "block" : "hidden"}`}>
                  {content.intro}
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => open("join")}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-lime px-7 text-sm font-bold text-[#0B3D2E] transition hover:bg-white"
                  >
                    Register as a {content.businessType} <ArrowRight className="h-4 w-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => open("login")}
                    className="inline-flex h-12 items-center justify-center rounded-full border border-white/40 px-7 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    Log in
                  </button>
                </div>
              </div>
              {/* Below lg the photo is the card's background, faded to green behind the text; on desktop it sits beside it. */}
              <div className="absolute inset-0 overflow-hidden lg:relative lg:inset-auto lg:aspect-[4/3] lg:w-full lg:rounded-2xl lg:bg-white/10">
                <Image src={content.image} alt={content.imageAlt} fill sizes="(min-width: 1024px) 560px, 1080px" className={`object-cover ${content.imageClass}`} />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B3D2E] from-35% via-[#0B3D2E]/80 via-60% to-transparent to-85% lg:hidden" aria-hidden />
              </div>
            </section>
          </FadeSection>

          <Stagger className="grid gap-3 sm:grid-cols-2">
            {content.perks.map(({ icon: Icon, title, text }) => (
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

          <section className="rounded-3xl border border-[#ECE8E1] bg-[#FBFAF7] p-6 sm:p-10">
            <p className="text-xs font-semibold tracking-wider text-[#6E6A63] uppercase">How it works</p>
            <h2 className="mt-2 font-sans text-2xl font-extrabold tracking-tight text-[#111111] sm:text-3xl">{content.stepsTitle}</h2>
            <div className="mt-8">
              <StepWalkthrough steps={content.steps} />
            </div>
          </section>

          <section className="rounded-3xl border border-[#ECE8E1] bg-white p-6 sm:p-10">
            <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">{content.appTitle}</h2>
            <p className="mt-2 text-sm text-[#4D4942]">Tap the tabs to look around. This is an example.</p>
            <div className="mt-6">{content.appPreview}</div>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">{content.extraTitle}</h2>
              {content.extra}
            </div>
            <div className="rounded-3xl border border-[#ECE8E1] bg-white p-6 sm:p-8">
              <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">The rules, plainly</h2>
              <ul className="mt-5 space-y-3 text-sm text-[#4D4942]">
                {content.rules.map((rule) => (
                  <li key={rule} className="flex gap-3">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden /> <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="rounded-3xl bg-[#F6F4FD] p-6 sm:p-10">
            <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">What to have ready</h2>
            <p className="mt-2 text-sm text-[#4D4942]">Registration takes a few minutes if you have these:</p>
            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {content.prepare.map((item) => (
                <li key={item} className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 text-sm text-[#111111]">
                  <Check className="h-4 w-4 shrink-0 text-[#4A3AA7]" aria-hidden /> {item}
                </li>
              ))}
            </ul>
          </section>

          <section ref={formRef} className="scroll-mt-6 space-y-4 rounded-3xl border border-[#ECE8E1] bg-white p-6 sm:p-10">
            {form ? (
              <BusinessAuthCard businessType={content.businessType} as="h2" initialView={form} />
            ) : (
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">Ready to start?</h2>
                  <p className="mt-1 text-sm text-[#4D4942]">Our team reviews each application before you start.</p>
                </div>
                <button
                  type="button"
                  onClick={() => open("join")}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#111111] px-7 text-sm font-bold text-white transition hover:bg-[#2A2A2A]"
                >
                  Register as a {content.businessType} <ArrowRight className="h-4 w-4" aria-hidden />
                </button>
              </div>
            )}
          </section>

          <p className="flex flex-wrap items-center justify-center gap-4 text-center text-xs text-[#6E6A63]">
            <a
              href={`https://wa.me/${STORE_INFO.whatsappNumber}?text=${encodeURIComponent(content.whatsappMessage)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#111111] hover:underline"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden /> Ask on WhatsApp
            </a>
            <span>·</span>
            <Link href="/business" className="font-semibold text-[#111111] hover:underline">
              All business types
            </Link>
          </p>
        </DashMotion>
      </div>
    </main>
  );
}
