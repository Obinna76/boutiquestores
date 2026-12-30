import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PartnerCard, PartnerHeader } from "@/components/partner/ui";
import { HubRedirect } from "@/components/partner/HubRedirect";

const BUSINESS_DESCRIPTION = "Workspaces for 9ja Boutique Stores riders, sellers and collection officers.";

export const metadata: Metadata = {
  title: "9ja Boutique Stores Business",
  description: BUSINESS_DESCRIPTION,
  openGraph: {
    title: "9ja Boutique Stores Business",
    description: BUSINESS_DESCRIPTION,
    url: "/business",
    images: [{ url: "/images/business_landing.png", width: 755, height: 508, type: "image/png", alt: "9ja Boutique Stores Business" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "9ja Boutique Stores Business",
    description: BUSINESS_DESCRIPTION,
    images: ["/images/business_landing.png"],
  },
};

const WORKSPACES = [
  { href: "/ride", title: "Rider", text: "Accept deliveries in your state and mark them delivered." },
  { href: "/sell/dashboard", title: "Seller", text: "Manage your products and pack your orders." },
  { href: "/collect", title: "Collection officer", text: "Run your state's collection centre." },
];

export default function PartnerHubPage() {
  return (
    <div className="space-y-6">
      <HubRedirect />
      <PartnerHeader eyebrow="9ja Boutique Stores Business" title="Choose your workspace" subtitle="Pick your business type to log in or join." />
      <div className="relative aspect-[16/7] w-full overflow-hidden rounded-3xl bg-[#0B3D2E]">
        <Image src="/images/business_landing.png" alt="Business people working together with 9ja Boutique Stores" fill sizes="(max-width: 1024px) 100vw, 1024px" priority className="object-cover" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {WORKSPACES.map((w) => (
          <Link key={w.href} href={w.href} className="group">
            <PartnerCard className="h-full transition group-hover:border-[#111111]">
              <p className="font-sans text-base font-bold">{w.title}</p>
              <p className="mt-1 text-xs text-[#6E6A63]">{w.text}</p>
              <p className="mt-4 text-xs font-semibold text-[#111111]">Open →</p>
            </PartnerCard>
          </Link>
        ))}
      </div>
    </div>
  );
}
