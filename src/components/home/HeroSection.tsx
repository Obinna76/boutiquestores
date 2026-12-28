import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Truck } from "lucide-react";

/** Compact green welcome banner: what the shop sells, one main action, and a lookbook photo. */
export function HeroSection() {
  return (
    <section className="relative isolate overflow-hidden rounded-3xl bg-brand text-white">
      <svg
        aria-hidden
        viewBox="0 0 300 300"
        className="pointer-events-none absolute -bottom-40 -left-32 -z-10 h-96 w-96 motion-safe:animate-drift"
      >
        <circle cx="150" cy="150" r="140" fill="#145540" />
        <circle cx="150" cy="150" r="92" fill="#1B6B51" />
      </svg>

      <div className="flex min-h-[300px] items-stretch sm:min-h-[360px] lg:min-h-[420px]">
        <div className="flex w-[60%] flex-col items-start justify-center py-8 pr-3 pl-5 sm:w-[54%] sm:py-10 sm:pl-10 lg:pl-14">
          <p className="inline-flex items-center gap-2 text-xs font-semibold text-lime sm:text-sm">
            <Truck className="h-4 w-4 shrink-0" aria-hidden />
            Delivery to every state
          </p>
          <h1 className="mt-3 font-sans text-[28px] leading-[1.08] font-extrabold tracking-tight text-balance sm:text-4xl lg:text-[56px]">
            Look good, wherever you are in Nigeria
          </h1>
          <p className="mt-4 hidden max-w-md text-base text-white/80 sm:block lg:text-lg">
            Clothes, shoes, bags and accessories for women and men, from boutiques you can shop in one place.
          </p>
          <div className="mt-5 flex flex-wrap gap-3 sm:mt-7">
            <Link
              href="/shop"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-lime px-6 text-sm font-bold text-brand transition hover:bg-white sm:px-7"
            >
              Shop now
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
            <Link
              href="#new-arrivals"
              className="hidden h-12 items-center justify-center rounded-full border border-white/50 px-7 text-sm font-semibold text-white transition hover:border-white hover:bg-white/10 sm:inline-flex"
            >
              See new arrivals
            </Link>
          </div>
        </div>

        <div className="relative flex-1">
          <div aria-hidden className="absolute inset-y-0 right-0 -left-2 rounded-r-3xl rounded-l-[80px] bg-lime sm:-left-3 sm:rounded-l-[180px]" />
          <div className="absolute inset-0 overflow-hidden rounded-r-3xl rounded-l-[80px] sm:rounded-l-[180px]">
            <Image
              src="/images/hero-editorial.jpg"
              alt="A man in a dark blazer and cream hoodie beside a woman in a beige trench coat"
              fill
              priority
              sizes="(max-width: 1280px) 46vw, 560px"
              className="object-cover object-[78%_30%] sm:object-[center_20%]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
