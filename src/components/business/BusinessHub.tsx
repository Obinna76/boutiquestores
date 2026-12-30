"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Bike, Check, ShieldCheck, ShoppingBag, Store, Truck, Wallet, Warehouse, type LucideIcon } from "lucide-react";

const EASE = [0.22, 1, 0.36, 1] as const;

/** How the three businesses work together, in the order a sale moves. */
const FLOW: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Store, title: "Seller posts", text: "Post photos, sizes and prices. We check each product before it goes live." },
  { icon: ShieldCheck, title: "Buyer pays securely", text: "Buyers pay us through a verified, secured payment page. You don't chase money." },
  { icon: Warehouse, title: "Collection centre", text: "Your goods go to the collection centre in your state, where they are checked in." },
  { icon: Truck, title: "Rider delivers", text: "Riders in each state collect and deliver the order to the buyer." },
  { icon: Wallet, title: "You get paid", text: "Your sales, less our commission, go to your bank account." },
];

const CHOICES: {
  href: string;
  icon: LucideIcon;
  title: string;
  lead: string;
  text: string;
  points: string[];
  accent: string;
  iconBg: string;
  iconColor: string;
}[] = [
  {
    href: "/sell",
    icon: ShoppingBag,
    title: "Seller",
    lead: "Post and sell. Nothing else.",
    text: "Register your business, post your products and share your own shop link. We take the payments and the delivery.",
    points: ["No shop or website needed", "Your own shop link to share", "Commission only on sales"],
    accent: "from-[#0B3D2E] to-[#145540]",
    iconBg: "bg-[#E7F5EE]",
    iconColor: "text-[#0B3D2E]",
  },
  {
    href: "/ride",
    icon: Bike,
    title: "Rider",
    lead: "All you need is a bike.",
    text: "Accept deliveries in your state and get paid to your bank after each delivery is complete.",
    points: ["Work when you are free to ride", "Deliveries shown in the app", "Paid after each delivery"],
    accent: "from-[#4A3AA7] to-[#6A5BC4]",
    iconBg: "bg-[#F1EEFC]",
    iconColor: "text-[#4A3AA7]",
  },
  {
    href: "/collect",
    icon: Warehouse,
    title: "Collection officer",
    lead: "Keep your state's parcels moving.",
    text: "Run your state's collection centre: check goods in and hand them to riders.",
    points: ["One centre for your state", "Check goods in", "Hand buckets to riders"],
    accent: "from-[#1F5FA8] to-[#2A78D6]",
    iconBg: "bg-[#EAF3FD]",
    iconColor: "text-[#1F5FA8]",
  },
];

/** Entrance for a group of cards: each card rises and fades in after the one before it. */
const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

const card = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

export function BusinessHub() {
  const reduce = useReducedMotion();

  return (
    <div className="space-y-8">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE }}
        className="relative grid items-center gap-8 overflow-hidden rounded-[32px] bg-[#0B3D2E] p-6 text-white sm:p-12 lg:grid-cols-2"
      >
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-lime/20 blur-3xl" />
        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full bg-lime px-3 py-1 text-xs font-bold text-[#0B3D2E]">9ja Boutique Stores Business</p>
          <h1 className="mt-5 font-sans text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-6xl">Business made easy.</h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-white/85 sm:text-lg">
            No shop or website needed. Just post and sell. Your duty is to post; we handle the rest.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="#choose" className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-lime px-7 text-sm font-bold text-[#0B3D2E] transition hover:bg-white">
              Choose your business <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
            <a href="#how" className="inline-flex h-12 items-center justify-center rounded-full border border-white/40 px-7 text-sm font-semibold text-white transition hover:bg-white/10">
              See how it works
            </a>
          </div>
        </div>
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.1, ease: EASE }}
          className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl bg-white/10 shadow-2xl ring-1 ring-white/15"
        >
          <Image
            src="/images/business_landing.png"
            alt="Business people working together with 9ja Boutique Stores"
            fill
            sizes="(max-width: 1024px) 100vw, 560px"
            priority
            className="object-cover"
          />
        </motion.div>
      </motion.section>

      {/* Flow */}
      <section id="how" className="scroll-mt-6 rounded-[32px] border border-[#ECE8E1] bg-white p-6 sm:p-10">
        <p className="text-xs font-semibold tracking-[0.18em] text-[#6E6A63] uppercase">How we work together</p>
        <h2 className="mt-2 font-sans text-2xl font-extrabold tracking-tight text-[#111111] sm:text-3xl">One sale, three businesses, one flow</h2>
        <motion.ol
          variants={container}
          initial={reduce ? "show" : "hidden"}
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          className="relative mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          {FLOW.map(({ icon: Icon, title, text }, index) => (
            <motion.li
              key={title}
              variants={card}
              whileHover={reduce ? undefined : { y: -4 }}
              transition={{ type: "spring", stiffness: 300, damping: 22 }}
              className="group rounded-2xl border border-transparent bg-[#FBFAF7] p-5 transition-colors hover:border-[#E6E1D8] hover:bg-white hover:shadow-lg hover:shadow-black/5"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B3D2E] text-lime transition group-hover:scale-105">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <p className="mt-4 text-[11px] font-bold tracking-wider text-[#6E6A63] uppercase">Step {index + 1}</p>
              <p className="mt-1 font-sans text-sm font-bold text-[#111111]">{title}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4D4942]">{text}</p>
            </motion.li>
          ))}
        </motion.ol>
      </section>

      {/* Choices */}
      <section id="choose" className="scroll-mt-6 space-y-5">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-[#6E6A63] uppercase">Get started</p>
          <h2 className="mt-2 font-sans text-2xl font-extrabold tracking-tight text-[#111111] sm:text-3xl">Choose your business</h2>
          <p className="mt-1 text-sm text-[#4D4942]">Each one has its own page with how to register and what to prepare.</p>
        </div>

        <motion.div
          variants={container}
          initial={reduce ? "show" : "hidden"}
          whileInView="show"
          viewport={{ once: true, margin: "-60px" }}
          className="grid gap-5 md:grid-cols-3"
        >
          {CHOICES.map(({ href, icon: Icon, title, lead, text, points, accent, iconBg, iconColor }) => (
            <motion.div key={href} variants={card} className="h-full">
              <motion.div
                whileHover={reduce ? undefined : { y: -6 }}
                whileTap={reduce ? undefined : { scale: 0.985 }}
                transition={{ type: "spring", stiffness: 320, damping: 22 }}
                className="h-full"
              >
                <Link
                  href={href}
                  className="group flex h-full flex-col overflow-hidden rounded-[28px] border border-[#ECE8E1] bg-white shadow-sm transition-shadow hover:shadow-xl hover:shadow-black/10"
                >
                  <div className={`relative h-2 w-full bg-gradient-to-r ${accent}`} />
                  <div className="flex flex-1 flex-col p-6 sm:p-7">
                    <span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${iconBg} ${iconColor} transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3`}>
                      <Icon className="h-7 w-7" aria-hidden />
                    </span>
                    <p className="mt-6 font-sans text-xl font-extrabold text-[#111111]">{title}</p>
                    <p className={`mt-1 text-sm font-semibold ${iconColor}`}>{lead}</p>
                    <p className="mt-3 text-sm leading-relaxed text-[#4D4942]">{text}</p>
                    <ul className="mt-5 space-y-2.5">
                      {points.map((point) => (
                        <li key={point} className="flex items-start gap-2.5 text-sm text-[#2B2925]">
                          <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${iconBg}`}>
                            <Check className={`h-3 w-3 ${iconColor}`} aria-hidden />
                          </span>
                          {point}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-auto inline-flex items-center gap-2 pt-7 text-sm font-semibold text-[#111111]">
                      Open {title.toLowerCase()} page
                      <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                    </p>
                  </div>
                </Link>
              </motion.div>
            </motion.div>
          ))}
        </motion.div>
      </section>
    </div>
  );
}
