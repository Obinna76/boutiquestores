"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Landmark, ReceiptText, ShieldCheck, UserRound } from "lucide-react";
import { PayoutAccountCard } from "@/components/partner/PayoutAccountCard";
import { PayoutHistory } from "@/components/partner/PayoutHistory";
import { MenuGroup, MenuRow } from "@/components/partner/ProfileMenu";
import { StatusBadge } from "@/components/partner/ui";
import { badgeIcon } from "@/components/partner/badge-icon";
import { ShopBadge } from "@/components/sellers/ShopBadge";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { parseProfileSection, profileSectionTitle, type ProfileSection } from "@/lib/sellers/profile-sections";
import type { CollectionOfficer, PayoutBankAccount, Rider } from "@/types/store";

interface Props {
  role: "rider" | "collection";
  record: Rider | CollectionOfficer;
  onBankSaved: (bank: PayoutBankAccount) => void;
  /** The form for the person's own details. */
  detailsForm: ReactNode;
  /** The details only the store can change. */
  storeCard: ReactNode;
}

/** A rider's or collection officer's profile: a menu, where each button opens its own page. */
export function WorkerProfile({ role, record, onBankSaved, detailsForm, storeCard }: Props) {
  const requested = parseProfileSection(useSearchParams().get("section"));
  // Officers are not paid through the app, and neither role has a shop to show.
  const allowed: ProfileSection[] = role === "rider" ? ["details", "bank", "payouts", "account"] : ["details", "account"];
  const section = requested && allowed.includes(requested) ? requested : undefined;
  const rider = role === "rider" ? (record as Rider) : null;

  if (section) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        {/* The top bar shows the page name and the back button. */}
        <h1 className="sr-only">{profileSectionTitle(section, role)}</h1>
        {section === "details" && detailsForm}
        {section === "bank" && rider && <PayoutAccountCard bank={rider.bank} onSaved={onBankSaved} />}
        {section === "payouts" && <PayoutHistory />}
        {section === "account" && storeCard}
      </div>
    );
  }

  const href = (key: ProfileSection) => `/${role === "rider" ? "ride" : "collect"}/settings?section=${key}`;
  const status = record.status ?? "approved";
  const name = record.name || "Your profile";
  const details = rider
    ? [rider.vehicleType && rider.vehicleType.charAt(0).toUpperCase() + rider.vehicleType.slice(1), rider.plateNumber, rider.whatsappNumber ?? rider.phone]
    : [record.phone, (record as CollectionOfficer).whatsappNumber];
  const bank = rider?.bank;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="flex items-center gap-4 rounded-3xl bg-brand p-5 text-white">
        <ShopBadge name={name} icon={badgeIcon(role, rider?.vehicleType)} small className="ring-2 ring-lime" />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-1.5 font-sans text-xl font-extrabold tracking-tight">
            <span className="min-w-0 break-words">{name}</span>
            {status === "approved" && <VerifiedBadge size={18} />}
          </h1>
          <p className="truncate text-sm text-white/70">{record.email}</p>
          <p className="text-sm text-white/70">{rider ? "Delivery rider" : "Collection officer"}</p>
          {status !== "approved" && (
            <span className="mt-2 inline-block rounded-full bg-white">
              <StatusBadge status={status} />
            </span>
          )}
        </div>
      </header>

      <MenuGroup title="Your work">
        <MenuRow href={href("details")} title={profileSectionTitle("details", role)} icon={UserRound} summary={[...new Set(details.filter(Boolean))].join(" · ") || "Name and phone numbers"} />
      </MenuGroup>

      {rider && (
        <MenuGroup title="Money">
          <MenuRow
            href={href("bank")}
            title={profileSectionTitle("bank", role)}
            icon={Landmark}
            summary={bank?.accountNumber ? `${bank.bankName} · ••••${bank.accountNumber.slice(-4)}` : "Not added yet"}
            warn={!bank?.accountNumber}
          />
          <MenuRow href={href("payouts")} title={profileSectionTitle("payouts", role)} icon={ReceiptText} summary="Money paid to you" />
        </MenuGroup>
      )}

      <MenuGroup title="Account">
        <MenuRow href={href("account")} title={profileSectionTitle("account", role)} icon={ShieldCheck} summary="Details set by the store" />
      </MenuGroup>
    </div>
  );
}
