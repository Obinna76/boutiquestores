import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Bike,
  Clock,
  CreditCard,
  LifeBuoy,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  Scale,
  Store,
  type LucideIcon,
} from "lucide-react";
import { CATEGORIES, STORE_INFO } from "@/lib/constants/store";
import { shopCategoryHref } from "@/lib/utils/audience";
import { buildWhatsAppUrl } from "@/lib/utils/whatsapp";

const DESCRIPTION =
  "9ja Boutique Stores is a Nigerian fashion marketplace. Compare styles and prices from different boutiques, pay safely, and get your order delivered to any state.";

export const metadata: Metadata = {
  title: "About Us",
  description: DESCRIPTION,
  alternates: { canonical: "/about" },
  openGraph: {
    type: "website",
    title: `About ${STORE_INFO.name}`,
    description: DESCRIPTION,
    images: ["/images/share/home-1200x630.jpg"],
  },
};

interface Point {
  icon: LucideIcon;
  title: string;
  text: string;
  link?: { label: string; href: string };
}

const PROMISES: Point[] = [
  {
    icon: BadgeCheck,
    title: "Prices checked first",
    text: "We review every seller's product and its price before it goes live.",
  },
  {
    icon: Scale,
    title: "Easy to compare",
    text: "See styles from different boutiques side by side before you buy.",
  },
  {
    icon: CreditCard,
    title: "Secure payment",
    text: "Payments are processed by Paystack. We never see or store your card details.",
  },
  {
    icon: LifeBuoy,
    title: "Help when something is wrong",
    text: "If an item is wrong, faulty or damaged, tell us within three days of delivery.",
    link: { label: "Returns & Refunds", href: "/returns" },
  },
];

const PEOPLE: Point[] = [
  {
    icon: Store,
    title: "Sellers",
    text: "Boutiques reach customers in every state, and are paid after each completed order.",
  },
  {
    icon: Bike,
    title: "Riders",
    text: "Riders earn by collecting orders and delivering them to customers.",
  },
  {
    icon: PackageCheck,
    title: "Collection officers",
    text: "Officers receive sellers' items at our collection centres and check them in.",
  },
];

const eyebrowClass = "text-[11px] font-semibold tracking-[0.22em] text-ink-muted uppercase";
const headingClass = "mt-2 font-sans text-2xl font-extrabold tracking-tight text-ink sm:text-3xl";
const bodyClass = "text-sm leading-7 text-[#4D4942] sm:text-base sm:leading-8";
const sectionClass = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-10";

function PointCard({ icon: Icon, title, text, link }: Point) {
  return (
    <li className="rounded-2xl border border-[#ECE8E1] bg-surface p-6">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-lime">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <h3 className="mt-4 font-sans text-base font-bold text-ink">{title}</h3>
      <p className="mt-1.5 text-sm leading-6 text-[#5D5952]">{text}</p>
      {link && (
        <Link href={link.href} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ink underline underline-offset-4">
          {link.label}
        </Link>
      )}
    </li>
  );
}

export default function AboutPage() {
  const partnerUrl = buildWhatsAppUrl(
    "Hello 9ja Boutique Stores! I'd like to talk about a partnership.\n\nMy name or organisation:\nWhere we work:\nHow we'd like to work together:",
  );

  return (
    <main className="bg-surface">
      <section className="border-b border-[#ECE8E1] bg-[#F7F5F2]">
        <div className={`${sectionClass} grid items-center gap-8 py-10 sm:py-14 lg:grid-cols-12 lg:gap-12`}>
          <div className="lg:col-span-7">
            <p className={eyebrowClass}>About {STORE_INFO.name}</p>
            <h1 className="mt-3 font-sans text-4xl font-extrabold tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Nigeria&apos;s boutiques, in one place.
            </h1>
            <p className={`mt-5 max-w-xl ${bodyClass}`}>
              {STORE_INFO.name} is a Nigerian fashion marketplace. We bring boutiques together so you can compare styles
              and prices, pay safely, and get your order delivered to any state.
            </p>
            <Link
              href="/shop"
              className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              Shop now
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-[#ECE8E1] lg:col-span-5 lg:aspect-square">
            <Image
              src="/images/hero-editorial.jpg"
              alt="A man in a dark blazer and cream hoodie beside a woman in a beige trench coat"
              fill
              preload
              sizes="(max-width: 1024px) 100vw, 480px"
              className="object-cover object-[center_20%]"
            />
          </div>
        </div>
      </section>

      <section className={`${sectionClass} grid gap-10 py-12 sm:py-16 lg:grid-cols-12 lg:gap-12`}>
        <div className="lg:col-span-7">
          <p className={eyebrowClass}>Our story</p>
          <h2 className={headingClass}>We started small, in the market.</h2>
          <div className={`mt-5 max-w-2xl space-y-4 ${bodyClass}`}>
            <p>
              We started as a small business, known as Ogobest Boutique. Working in the market every day, we saw the same
              problems again and again.
            </p>
            <p>
              Buyers paid more than an item was worth because they had no easy way to compare. Good sellers struggled to
              reach customers outside their own area.
            </p>
            <p className="font-semibold text-ink">We built {STORE_INFO.name} to fix both.</p>
          </div>
        </div>
        <div className="self-start rounded-3xl bg-lime p-7 sm:p-9 lg:col-span-5">
          <h2 className="text-[11px] font-bold tracking-[0.22em] text-brand uppercase">Our mission</h2>
          <p className="mt-3 font-sans text-xl leading-snug font-extrabold text-brand sm:text-2xl">
            To bring boutiques from every part of Nigeria into one trusted marketplace, where buyers pay a fair price and
            sellers grow.
          </p>
        </div>
      </section>

      <section className="border-y border-[#ECE8E1] bg-[#F7F5F2] py-12 sm:py-16">
        <div className={sectionClass}>
          <p className={eyebrowClass}>For buyers</p>
          <h2 className={headingClass}>Our promise to you</h2>
          <ul className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PROMISES.map((point) => (
              <PointCard key={point.title} {...point} />
            ))}
          </ul>
        </div>
      </section>

      <section className={`${sectionClass} py-12 sm:py-16`}>
        <p className={eyebrowClass}>Who we work with</p>
        <h2 className={headingClass}>The people behind every order</h2>
        <ul className="mt-7 grid gap-4 md:grid-cols-3">
          {PEOPLE.map((point) => (
            <PointCard key={point.title} {...point} />
          ))}
        </ul>
        <div className="mt-10 border-t border-[#ECE8E1] pt-8">
          <h3 className="font-sans text-base font-bold text-ink">What you can shop</h3>
          <ul className="mt-4 flex flex-wrap gap-2.5">
            {CATEGORIES.map((category) => (
              <li key={category.slug}>
                <Link
                  href={shopCategoryHref(category.slug)}
                  className="inline-flex h-11 items-center rounded-full border border-border-subtle bg-surface px-5 text-sm font-semibold text-ink transition hover:border-ink"
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="partners" className={`${sectionClass} pb-12 sm:pb-16`}>
        <div className="grid gap-8 rounded-3xl bg-brand p-7 text-white sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-14">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-semibold tracking-[0.22em] text-lime uppercase">Partnership</p>
            <h2 className="mt-2 font-sans text-3xl font-extrabold tracking-tight sm:text-4xl">A note to our partners</h2>
          </div>
          <div className="lg:col-span-7">
            <div className="space-y-4 text-sm leading-7 text-white/90 sm:text-base sm:leading-8">
              <p>
                We are building this with people who believe Nigerian fashion deserves a fair and trusted market.
              </p>
              <p>
                If you run a boutique, a delivery business, a collection point, a brand or an organisation that shares this
                goal, we would like to hear from you. Tell us who you are, where you work and how you would like to work
                together.
              </p>
              <p className="font-semibold text-white">The {STORE_INFO.name} team</p>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={partnerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-lime px-6 text-sm font-bold text-brand transition hover:bg-white"
              >
                <MessageCircle className="h-4 w-4" aria-hidden />
                Message us on WhatsApp
              </a>
              <a
                href={STORE_INFO.phoneHref}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/40 px-6 text-sm font-semibold text-white transition hover:border-white"
              >
                <Phone className="h-4 w-4" aria-hidden />
                Call us
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-[#ECE8E1] bg-[#F7F5F2] py-12 sm:py-14">
        <div className={`${sectionClass} flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between`}>
          <div>
            <p className={eyebrowClass}>Find us</p>
            <h2 className={headingClass}>Shop with us in person</h2>
            <ul className="mt-5 space-y-3 text-sm text-[#4D4942]">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink" aria-hidden />
                <span><strong className="text-ink">Head office:</strong> Alaba Market, Lagos</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink" aria-hidden />
                <span><strong className="text-ink">Branch:</strong> Ogbete Main Market, Enugu</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-ink" aria-hidden />
                <span>{STORE_INFO.hours.summary}</span>
              </li>
            </ul>
          </div>
          <Link
            href="/visit-us"
            className="inline-flex h-12 items-center gap-2 self-start rounded-full border border-ink px-6 text-sm font-semibold text-ink transition hover:bg-ink hover:text-white lg:self-auto"
          >
            Visit us
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  );
}
