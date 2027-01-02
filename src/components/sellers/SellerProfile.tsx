"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ChevronRight, ImageIcon, Landmark, Link2, ReceiptText, Shirt, ShieldCheck, Store, Tag } from "lucide-react";
import { runWithFeedback } from "@/lib/store/feedback-store";
import { DiscountSettingsCard } from "@/components/partner/DiscountSettingsCard";
import { PayoutAccountCard } from "@/components/partner/PayoutAccountCard";
import { PayoutHistory } from "@/components/partner/PayoutHistory";
import { StatusBadge } from "@/components/partner/ui";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { menuFocus, MenuGroup, MenuRow, MenuRowBody } from "@/components/partner/ProfileMenu";
import { Card, primaryButton, secondaryButton } from "@/components/partner/workspace";
import { ShopLinkShare } from "@/components/sellers/ShopLinkShare";
import { ShopPhotoCard } from "@/components/sellers/ShopPhotoCard";
import { SellRangeFields, type SellRange } from "@/components/sellers/SellRangeFields";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import { updateMyDiscount, updateMySellRange } from "@/lib/sellers/client";
import { sellerRangeSchema } from "@/lib/sellers/schema";
import { ITEM_GROUPS } from "@/lib/constants/product-items";
import { AUDIENCE_LABEL } from "@/lib/utils/audience";
import { isStoreSeller } from "@/lib/sellers/store-seller";
import { followerTotal } from "@/lib/sellers/follower-total";
import { parseProfileSection, PROFILE_SECTIONS } from "@/lib/sellers/profile-sections";
import { DEFAULT_TAG_COLOR } from "@/lib/utils/discount";
import type { PayoutBankAccount, Seller } from "@/types/store";

const HOME = "/sell/settings";

interface Props {
  seller: Seller;
  onChange: (seller: Seller) => void;
  /** The form for the seller's own details. */
  detailsForm: ReactNode;
  /** The details only the store can change. */
  storeCard: ReactNode;
}

/** The seller's settings: a menu, where each button opens its own page. The open page is kept in ?section=. */
export function SellerProfile({ seller, onChange, detailsForm, storeCard }: Props) {
  const requested = useSearchParams().get("section");
  const section = parseProfileSection(requested);

  if (!section) return <Menu seller={seller} onChange={onChange} />;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* The top bar shows the page name and the back button. */}
      <h1 className="sr-only">{PROFILE_SECTIONS[section]}</h1>
      {section === "details" && detailsForm}
      {section === "sells" && <SellRangeCard seller={seller} onChange={onChange} />}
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
      {section === "bank" && !isStoreSeller(seller.id) && <PayoutAccountCard bank={seller.bank} onSaved={(bank: PayoutBankAccount) => onChange({ ...seller, bank })} />}
      {section === "payouts" && !isStoreSeller(seller.id) && <PayoutHistory />}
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

      <MenuGroup title="Your shop">
        <MenuRow href={`${HOME}?section=details`} title={PROFILE_SECTIONS.details} icon={Store} summary={seller.businessAddress || "Name, address and phone numbers"} />
        <MenuRow href={`${HOME}?section=photo`} title={PROFILE_SECTIONS.photo} icon={ImageIcon} summary={seller.shopBanner === "photo" ? "Banner: your shop photo" : "Banner: default design"} />
        <MenuRow
          href={`${HOME}?section=sells`}
          title={PROFILE_SECTIONS.sells}
          icon={Shirt}
          summary={sellSummary(seller)}
          warn={!seller.sells?.length}
        />
        {approved && <MenuRow href={`${HOME}?section=link`} title={PROFILE_SECTIONS.link} icon={Link2} summary="Copy or share your shop" />}
      </MenuGroup>

      <MenuGroup title="Sales and money">
        <DiscountRow seller={seller} onChange={onChange} />
        {/* The store already holds the buyers' money, so its shop has no payouts. */}
        {!isStoreSeller(seller.id) && (
          <>
            <MenuRow
              href={`${HOME}?section=bank`}
              title={PROFILE_SECTIONS.bank}
              icon={Landmark}
              summary={bank?.accountNumber ? `${bank.bankName} · ••••${bank.accountNumber.slice(-4)}` : "Not added yet"}
              warn={!bank?.accountNumber}
            />
            <MenuRow href={`${HOME}?section=payouts`} title={PROFILE_SECTIONS.payouts} icon={ReceiptText} summary="Money paid to you" />
          </>
        )}
      </MenuGroup>

      <MenuGroup title="Account">
        <MenuRow href={`${HOME}?section=account`} title={PROFILE_SECTIONS.account} icon={ShieldCheck} summary="Details set by the store" />
      </MenuGroup>

    </div>
  );
}

/** For example "Footwear, Bags · Men". */
function sellSummary(seller: Seller): string {
  if (!seller.sells?.length) return "Not set yet";
  const kinds = ITEM_GROUPS.filter((g) => seller.sells?.includes(g.id)).map((g) => g.label);
  const audiences = (seller.sellsFor ?? []).map((a) => AUDIENCE_LABEL[a]);
  return [kinds.join(", "), audiences.join(", ")].filter(Boolean).join(" · ");
}

/** The answers given at registration, which shorten the product form. */
function SellRangeCard({ seller, onChange }: { seller: Seller; onChange: (seller: Seller) => void }) {
  const [range, setRange] = useState<SellRange>({ sells: seller.sells ?? [], sellsFor: seller.sellsFor ?? [] });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function save() {
    const check = sellerRangeSchema.safeParse(range);
    if (!check.success) {
      setProblem(check.error.issues[0]?.message ?? "Tick your choices.");
      return;
    }
    setBusy(true);
    setProblem(null);
    await runWithFeedback({ processing: "Saving…", success: "Saved", message: "Adding a product now asks only about these." }, async () =>
      onChange(await updateMySellRange(check.data)),
    );
    setBusy(false);
  }

  return (
    <Card title="What you sell">
      <p className="mb-4 text-sm text-[#5D5952]">Adding a product only asks about what you tick here.</p>
      <SellRangeFields
        value={range}
        onChange={(next) => {
          setRange(next);
          setProblem(null);
        }}
      />
      <button type="button" onClick={() => void save()} disabled={busy} className={`${primaryButton} mt-5 w-full sm:w-auto`}>
        {busy ? "Saving…" : "Save changes"}
      </button>
      {problem && (
        <p role="alert" className="mt-2 text-sm font-semibold text-red-700">
          {problem}
        </p>
      )}
    </Card>
  );
}

/** Discounts can be switched on and off here; tapping the rest of the row opens the percent and colour. */
function DiscountRow({ seller, onChange }: { seller: Seller; onChange: (seller: Seller) => void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const enabled = seller.discount?.enabled ?? false;
  const percent = seller.discount?.percent ?? 20;

  async function save(next: boolean, applyToAll?: boolean) {
    setAsking(false);
    setBusy(true);
    await runWithFeedback({ processing: "Saving…", success: "Saved", message: next ? "Discounts are on." : "Discounts are off." }, async () =>
      onChange(await updateMyDiscount({ enabled: next, percent, tagColor: seller.discount?.tagColor ?? DEFAULT_TAG_COLOR, applyToAll })),
    );
    setBusy(false);
  }

  return (
    <li>
      <div className="flex items-center pr-4">
        <SectionLink href={`${HOME}?section=discount`} className={`flex min-h-18 min-w-0 flex-1 items-center gap-3 px-4 py-3 transition hover:bg-[#F6FAF8] ${menuFocus}`}>
          <MenuRowBody title={PROFILE_SECTIONS.discount} icon={Tag} summary={busy ? "Saving…" : enabled ? `On · ${percent}% off` : "Off"} />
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
    </li>
  );
}
