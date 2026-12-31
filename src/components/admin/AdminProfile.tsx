"use client";

import { adminPath } from "@/lib/utils/admin-path";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Banknote, Clock, Mail, Phone, Trash2, UserX } from "lucide-react";
import { SelfieReview } from "@/components/admin/SelfieReview";
import {
  Card,
  Empty,
  LoadProblem,
  Pill,
  WorkspaceSkeleton,
  formatWhen,
  primaryButton,
  secondaryButton,
  type PillTone,
} from "@/components/partner/workspace";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { WhatsAppIcon } from "@/components/ui/WhatsAppLink";
import { fetchAdminPayouts } from "@/lib/payouts/client";
import type { Payout, PayoutStatus } from "@/lib/payouts/types";
import { formatNaira } from "@/lib/utils/currency";
import { buildWhatsAppUrl, normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import type { PayoutBankAccount, Seller, SellerStatus } from "@/types/store";

/** Shared parts of the seller, rider and collection officer profiles in the admin. */

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export const dangerButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-red-200 bg-white px-5 text-sm font-semibold whitespace-nowrap text-red-700 transition hover:bg-red-50 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700";

const STATUS: Record<SellerStatus, { label: string; tone: PillTone }> = {
  pending: { label: "Pending", tone: "todo" },
  approved: { label: "Approved", tone: "done" },
  rejected: { label: "Rejected", tone: "bad" },
  suspended: { label: "Suspended", tone: "neutral" },
};

export function AccountStatusPill({ status }: { status: SellerStatus }) {
  return <Pill tone={STATUS[status].tone}>{STATUS[status].label}</Pill>;
}

/** e.g. "12 Mar 2026", or undefined when there is no usable date. */
export function formatDate(iso: string | undefined): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? (words[words.length - 1][0] ?? "") : "")).toUpperCase() || "?";
}

/** Finds one person in an admin list. There is no single-record address on the server. */
export function useAdminRecord<T extends { id: string }>(load: () => Promise<T[]>, id: string) {
  const [record, setRecord] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    load()
      .then((list) => active && setRecord(list.find((item) => item.id === id) ?? null))
      .catch((err: unknown) => active && setLoadError(err instanceof Error ? err.message : "Could not load this profile."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [load, id]);

  return { record, setRecord, loading, loadError };
}

/** Runs one profile action at a time and keeps its result message for the toast. */
export function useProfileAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const closeMessage = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  /** Returns true when the action worked. */
  async function run(key: string, action: () => Promise<void>, done?: string): Promise<boolean> {
    setBusy(key);
    closeMessage();
    try {
      await action();
      if (done) setNotice(done);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not work. Try again.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  return { busy, error, notice, closeMessage, run };
}

/** What to show before there is a profile: loading, a load problem, or not found. */
export function ProfileFallback({ loading, loadError, back, what }: { loading: boolean; loadError: string | null; back: { href: string; label: string }; what: string }) {
  if (loading) return <WorkspaceSkeleton label={`Loading ${what}`} />;
  return (
    <div className="space-y-4">
      <BackLink {...back} />
      {loadError ? (
        <LoadProblem message={loadError} />
      ) : (
        <Card>
          <Empty icon={UserX} title="Profile not found" text={`This ${what} may have been deleted.`} />
        </Card>
      )}
    </div>
  );
}

function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={`-ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-[#4D4942] hover:text-brand ${FOCUS}`}>
      <ArrowLeft className="h-4 w-4" aria-hidden />
      {label}
    </Link>
  );
}

export function ProfileHeader({
  back,
  name,
  status,
  verified = false,
  meta,
  cover,
  phone,
  whatsApp,
  email,
}: {
  back: { href: string; label: string };
  name: string;
  status: SellerStatus;
  verified?: boolean;
  /** Short facts under the name. Empty ones are left out. */
  meta: Array<string | undefined>;
  cover?: { url: string; alt: string };
  phone?: string;
  whatsApp?: string;
  email: string;
}) {
  const waNumber = normalizeNigerianWhatsApp(whatsApp ?? "");
  const contact = `${secondaryButton} max-sm:px-2!`;
  return (
    <div>
      <BackLink {...back} />
      <section className="mt-2 overflow-hidden rounded-2xl border border-[#E9E5DC] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
        <div className={`relative bg-brand ${cover ? "h-36 sm:h-52" : "h-20 sm:h-24"}`}>
          {cover && <Image src={cover.url} alt={cover.alt} fill priority sizes="(min-width: 1024px) 1100px, 100vw" className="object-cover object-[50%_30%]" />}
        </div>
        <div className="px-4 pb-5 sm:px-6">
          <span
            aria-hidden
            className="relative -mt-10 flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-[#DDF3E9] font-sans text-2xl font-extrabold text-[#0B5A40]"
          >
            {initials(name)}
          </span>
          <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <h1 className="min-w-0 font-sans text-2xl font-extrabold tracking-tight break-words text-[#111111]">{name}</h1>
                {verified && <VerifiedBadge size={20} />}
                <AccountStatusPill status={status} />
              </div>
              <p className="mt-1 text-sm text-[#5D5952]">{meta.filter(Boolean).join(" · ")}</p>
            </div>
            <div className="flex shrink-0 gap-2 *:flex-1 lg:*:flex-none">
              {phone && (
                <a href={`tel:${phone}`} className={contact}>
                  <Phone className="h-4 w-4" aria-hidden />
                  Call
                </a>
              )}
              {waNumber && (
                <a href={buildWhatsAppUrl(`Hello ${name}, this is 9ja Boutique Stores.`, waNumber)} target="_blank" rel="noopener noreferrer" className={contact}>
                  <WhatsAppIcon className="h-4 w-4 text-[#128C4B]" />
                  WhatsApp
                </a>
              )}
              <a href={`mailto:${email}`} className={contact}>
                <Mail className="h-4 w-4" aria-hidden />
                Email
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Shown while an application is waiting for the admin's answer. */
export function DecisionCard({ text, busy, onApprove, onReject }: { text: string; busy: string | null; onApprove: () => void; onReject: () => void }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-[#F0D9A8] bg-[#FFF9EB] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex min-w-0 items-start gap-3">
        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#B26A00]" aria-hidden />
        <div>
          <h2 className="font-sans text-base font-bold text-[#111111]">This application is waiting for you</h2>
          <p className="mt-0.5 text-sm text-[#5D5952]">{text}</p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2 *:flex-1">
        <button type="button" onClick={onReject} disabled={busy !== null} className={dangerButton}>
          {busy === "rejected" ? "Saving…" : "Reject"}
        </button>
        <button type="button" onClick={onApprove} disabled={busy !== null} className={primaryButton}>
          {busy === "approved" ? "Saving…" : "Approve"}
        </button>
      </div>
    </section>
  );
}

export function DetailList({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-x-6 gap-y-4">{children}</dl>;
}

export function Detail({ label, value, wide = false }: { label: string; value: string | undefined; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
      <dt className="text-[13px] text-[#6E6A63]">{label}</dt>
      <dd className={`mt-0.5 text-sm font-semibold break-words ${value ? "text-[#111111]" : "text-[#8A857C]"}`}>{value || "Not set"}</dd>
    </div>
  );
}

export function BankCard({ bank }: { bank: PayoutBankAccount | undefined }) {
  return (
    <Card title="Payout account">
      {bank?.accountNumber ? (
        <DetailList>
          <Detail label="Bank" value={bank.bankName} />
          <Detail label="Account number" value={bank.accountNumber} />
          <Detail label="Account name" value={bank.accountName} wide />
        </DetailList>
      ) : (
        <p className="text-sm text-[#6E6A63]">No bank account added yet.</p>
      )}
    </Card>
  );
}

export function IdentityCard({ selfie }: { selfie: Seller["selfie"] }) {
  return (
    <Card title="Identity check">
      <SelfieReview selfie={selfie} />
    </Card>
  );
}

/** Account changes, with delete kept apart at the bottom. */
export function AccountCard({ children, deleteText, deleting, disabled, onDelete }: { children?: ReactNode; deleteText: string; deleting: boolean; disabled: boolean; onDelete: () => void }) {
  return (
    <Card title="Account">
      {children && <div className="mb-4 space-y-3 border-b border-[#F0EDE7] pb-4">{children}</div>}
      <p className="text-sm text-[#5D5952]">{deleteText}</p>
      <button type="button" onClick={onDelete} disabled={disabled} className={`${dangerButton} mt-3 w-full`}>
        <Trash2 className="h-4 w-4" aria-hidden />
        {deleting ? "Deleting…" : "Delete account"}
      </button>
    </Card>
  );
}

/** One person's payouts. `payouts` is null until loaded. */
export function usePayeePayouts(payeeId: string) {
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [payoutError, setPayoutError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminPayouts()
      .then((list) => active && setPayouts(list.filter((p) => p.payeeId === payeeId)))
      .catch((err: unknown) => active && setPayoutError(err instanceof Error ? err.message : "Could not load payouts."));
    return () => {
      active = false;
    };
  }, [payeeId]);

  const total = (paid: boolean) =>
    payouts ? formatNaira(payouts.filter((p) => (p.status === "paid") === paid).reduce((sum, p) => sum + p.amountKobo, 0)) : "—";
  return { payouts, payoutError, paidOut: total(true), stillToPay: total(false) };
}

const PAYOUT: Record<PayoutStatus, { label: string; tone: PillTone }> = {
  queued: { label: "Queued", tone: "neutral" },
  held: { label: "On hold", tone: "todo" },
  no_bank: { label: "Waiting for account", tone: "todo" },
  processing: { label: "Processing", tone: "moving" },
  paid: { label: "Paid", tone: "done" },
  failed: { label: "Failed", tone: "bad" },
};

export function PayoutsCard({ payouts, error }: { payouts: Payout[] | null; error: string | null }) {
  return (
    <Card title="Payouts" count={payouts?.length} link={{ href: adminPath("?tab=payouts"), label: "All payouts" }}>
      {error ? (
        <p role="alert" className="text-sm text-red-700">{error}</p>
      ) : !payouts ? (
        <p role="status" className="text-sm text-[#6E6A63]">Loading payouts…</p>
      ) : payouts.length === 0 ? (
        <Empty icon={Banknote} title="No payouts yet" text="Money sent for completed orders will show here." />
      ) : (
        <ul className="divide-y divide-[#F0EDE7]">
          {payouts.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111111]">{p.orderCode}</p>
                <p className="text-xs text-[#6E6A63]">{formatWhen(p.paidAt ?? p.createdAt)}</p>
                {p.reason && p.status !== "paid" && <p className="mt-0.5 text-xs text-[#8A5200]">{p.reason}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                <Pill tone={PAYOUT[p.status].tone}>{PAYOUT[p.status].label}</Pill>
                <span className="text-sm font-bold text-[#111111] tabular-nums sm:w-28 sm:text-right">{formatNaira(p.amountKobo)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** A titled list of people. Each row opens that person's profile. */
export function PeopleGroup({ title, count, empty, children }: { title: string; count: number; empty: string; children: ReactNode }) {
  return (
    <Card title={title} count={count}>
      {count > 0 ? <ul className="-mx-2 divide-y divide-[#F0EDE7]">{children}</ul> : <p className="py-3 text-center text-sm text-[#6E6A63]">{empty}</p>}
    </Card>
  );
}

export function PersonRow({ href, name, line, detail, status }: { href: string; name: string; line: string; detail: string; status: SellerStatus }) {
  return (
    <li>
      <Link
        href={href}
        className="group flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[#FAF8F5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
      >
        <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#DDF3E9] font-sans text-sm font-extrabold text-[#0B5A40]">
          {initials(name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-[#111111]">{name}</span>
          <span className="mt-0.5 block truncate text-sm text-[#5D5952]">{line}</span>
          <span className="mt-0.5 block truncate text-xs text-[#6E6A63]">{detail}</span>
        </span>
        <AccountStatusPill status={status} />
        <span className="hidden text-sm font-semibold text-[#0F6A4B] group-hover:underline sm:block">View profile</span>
      </Link>
    </li>
  );
}
