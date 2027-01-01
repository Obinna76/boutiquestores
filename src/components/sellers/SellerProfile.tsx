"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight, ImageIcon, Landmark, Link2, ReceiptText, ShieldCheck, Store, Tag, type LucideIcon } from "lucide-react";
import { DiscountSettingsCard } from "@/components/partner/DiscountSettingsCard";
import { PayoutAccountCard } from "@/components/partner/PayoutAccountCard";
import { PayoutHistory } from "@/components/partner/PayoutHistory";
import { StatusBadge } from "@/components/partner/ui";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { primaryButton, secondaryButton } from "@/components/partner/workspace";
import { ShopLinkShare } from "@/components/sellers/ShopLinkShare";
import { ShopPhotoCard } from "@/components/sellers/ShopPhotoCard";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import { updateMyDiscount } from "@/lib/sellers/client";
import { followerTotal } from "@/lib/sellers/follower-total";
import { DEFAULT_TAG_COLOR } from "@/lib/utils/discount";
import type { PayoutBankAccount, Seller } from "@/types/store";

const HOME = "/sell/profile";
const SECTIONS = ["details", "photo", "link", "discount", "bank", "payouts", "account"] as const;
type Section = (typeof SECTIONS)[number];

const TITLES: Record<Section, string> = {
  details: "Business details",
  photo: "Shop photo and banner",
  link: "Shop link",
  discount: "Discounts",
  bank: "Payout account",
  payouts: "Payout history",
  account: "Account information",
};

const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand";

interface Props {
  seller: Seller;
  onChange: (seller: Seller) => void;
  /** The form for the seller's own details. */
  detailsForm: ReactNode;
  /** The details only the store can change. */
  storeCard: ReactNode;
}

/** The seller's profile: a menu, where each button opens its own page. The open page is kept in ?section=. */
export function SellerProfile({ seller, onChange, detailsForm, storeCard }: Props) {
  const requested = useSearchParams().get("section");
  const section = SECTIONS.find((s) => s === requested);

  if (!section) return <Menu seller={seller} onChange={onChange} />;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <SectionLink href={HOME} className={`-ml-1 inline-flex h-10 items-center gap-2 rounded-full px-1 text-sm font-semibold text-[#0F6A4B] hover:text-brand ${FOCUS}`}>
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Profile
      </SectionLink>
      <h1 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111]">{TITLES[section]}</h1>
      {section === "details" && detailsForm}
      {section === "photo" && <ShopPhotoCard seller={seller} onChange={onChange} />}
      {section === "link" && <ShopLinkShare />}
      {section === "discount" && (
        <DiscountSettingsCard
          saved={seller.discount}
          subject="your products"
          saveDiscount={async (input) => {
            const updated = await updateMyDiscount(input);
            onChange(updated);
            return updated.discount ?? { enabled: input.enabled, percent: input.percent, tagColor: input.tagColor };
          }}
        />
      )}
      {section === "bank" && <PayoutAccountCard bank={seller.bank} onSaved={(bank: PayoutBankAccount) => onChange({ ...seller, bank })} />}
      {section === "payouts" && <PayoutHistory />}
      {section === "account" && storeCard}
    </div>
  );
}

function Menu({ seller, onChange }: { seller: Seller; onChange: (seller: Seller) => void }) {
  const approved = seller.status === "approved";
  const followers = followerTotal(seller);
  const bank = seller.bank;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="overflow-hidden rounded-3xl bg-brand text-white">
        <div className="flex items-center gap-4 p-5">
          <span className="relative h-18 w-18 shrink-0 overflow-hidden rounded-full bg-white/10 ring-2 ring-lime">
            {seller.shopFrontImage?.url && (
              <Image src={optimizedImageUrl(seller.shopFrontImage.url, 200)} alt="" fill sizes="72px" className="object-cover" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-sans text-xl font-extrabold tracking-tight break-words">{seller.businessName}</h1>
            <p className="truncate text-sm text-white/70">{seller.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white">
                <StatusBadge status={seller.status} />
              </span>
              <span className="text-sm">
                <strong className="font-bold tabular-nums">{followers.toLocaleString("en-NG")}</strong>{" "}
                <span className="text-white/70">{followers === 1 ? "follower" : "followers"}</span>
              </span>
            </div>
          </div>
        </div>
      </header>

      <Group title="Your shop">
        <Row section="details" icon={Store} summary={seller.businessAddress || "Name, address and phone numbers"} />
        <Row section="photo" icon={ImageIcon} summary={seller.shopBanner === "photo" ? "Banner: your shop photo" : "Banner: default design"} />
        {approved && <Row section="link" icon={Link2} summary="Copy or share your shop" />}
      </Group>

      <Group title="Sales and money">
        <DiscountRow seller={seller} onChange={onChange} />
        <Row
          section="bank"
          icon={Landmark}
          summary={bank?.accountNumber ? `${bank.bankName} · ••••${bank.accountNumber.slice(-4)}` : "Not added yet"}
          warn={!bank?.accountNumber}
        />
        <Row section="payouts" icon={ReceiptText} summary="Money paid to you" />
      </Group>

      <Group title="Account">
        <Row section="account" icon={ShieldCheck} summary="Details set by the store" />
      </Group>

    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="px-1 text-xs font-bold tracking-wider text-[#6E6A63] uppercase">{title}</h2>
      <ul className="mt-2 divide-y divide-[#F0EDE7] overflow-hidden rounded-2xl border border-[#E9E5DC] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
        {children}
      </ul>
    </section>
  );
}

/** The icon, name and current setting shown on a menu button. */
function RowBody({ section, icon: Icon, summary, warn = false }: { section: Section; icon: LucideIcon; summary: string; warn?: boolean }) {
  return (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EFF6F2] text-[#0F7A56]">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-[#111111]">{TITLES[section]}</span>
        <span className={`block truncate text-sm ${warn ? "font-semibold text-[#8A5200]" : "text-[#6E6A63]"}`}>{summary}</span>
      </span>
    </>
  );
}

function Row(props: { section: Section; icon: LucideIcon; summary: string; warn?: boolean }) {
  return (
    <li>
      <SectionLink href={`${HOME}?section=${props.section}`} className={`flex min-h-18 items-center gap-3 px-4 py-3 transition hover:bg-[#F6FAF8] ${FOCUS}`}>
        <RowBody {...props} />
        <ChevronRight className="h-5 w-5 shrink-0 text-[#9E9990]" aria-hidden />
      </SectionLink>
    </li>
  );
}

/** Discounts can be switched on and off here; tapping the rest of the row opens the percent and colour. */
function DiscountRow({ seller, onChange }: { seller: Seller; onChange: (seller: Seller) => void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enabled = seller.discount?.enabled ?? false;
  const percent = seller.discount?.percent ?? 20;

  async function save(next: boolean, applyToAll?: boolean) {
    setAsking(false);
    setBusy(true);
    setError(null);
    try {
      onChange(await updateMyDiscount({ enabled: next, percent, tagColor: seller.discount?.tagColor ?? DEFAULT_TAG_COLOR, applyToAll }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your discount.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li>
      <div className="flex items-center pr-4">
        <SectionLink href={`${HOME}?section=discount`} className={`flex min-h-18 min-w-0 flex-1 items-center gap-3 px-4 py-3 transition hover:bg-[#F6FAF8] ${FOCUS}`}>
          <RowBody section="discount" icon={Tag} summary={busy ? "Saving…" : enabled ? `On · ${percent}% off` : "Off"} />
          <ChevronRight className="h-5 w-5 shrink-0 text-[#9E9990]" aria-hidden />
        </SectionLink>
        <button
          type="button"
          role="switch"
          aria-checked={enabled || asking}
          aria-label="Turn discounts on or off"
          disabled={busy}
          onClick={() => {
            if (enabled) void save(false);
            else setAsking((open) => !open);
          }}
          className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${enabled || asking ? "bg-[#0F7A56]" : "bg-[#DED9D0]"}`}
        >
          <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${enabled || asking ? "left-[22px]" : "left-0.5"}`} />
        </button>
      </div>

      {asking && (
        <div className="mx-4 mb-4 rounded-xl border border-[#9FD4BF] bg-[#EFFAF5] p-4">
          <p className="text-sm font-semibold text-[#111111]">Which products should get {percent}% off?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void save(true, true)} className={primaryButton}>
              All my products
            </button>
            <button type="button" onClick={() => void save(true, false)} className={secondaryButton}>
              Only new ones
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="px-4 pb-3 text-sm text-rose-800">
          {error}
        </p>
      )}
    </li>
  );
}
