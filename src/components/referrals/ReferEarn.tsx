"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Gift,
  Hourglass,
  MessageCircle,
  PackageCheck,
  Share2,
  ShoppingBag,
  Trophy,
  Truck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { runWithFeedback } from "@/lib/store/feedback-store";
import { DashCard, DashStat } from "@/components/ui/dashboard-cards";
import { DashLoading, Stagger, StaggerItem } from "@/components/ui/motion";
import { claimReferralCode, clearReferralCode, fetchMyReferrals, referralLink, referralMessage } from "@/lib/referrals/client";
import {
  REFERRAL_STEPS,
  REWARD_WAIT_DAYS,
  type FriendProgress,
  type MyReferrals,
  type WalletEntry,
} from "@/lib/referrals/model";
import { formatNaira } from "@/lib/utils/currency";

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

/** The Refer & Earn tab of the customer's profile. */
export function ReferEarn() {
  const [data, setData] = useState<MyReferrals | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchMyReferrals()
      .then((result) => {
        if (!active) return;
        setData(result);
        setError(null);
      })
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load your referrals."));
    return () => {
      active = false;
    };
  }, [attempt]);

  if (error && !data) {
    return (
      <div role="alert" className="rounded-2xl bg-red-50 p-5 text-sm text-red-700">
        <p>{error}</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-3 h-10 rounded-full bg-brand px-5 text-xs font-semibold text-white">
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <DashLoading label="Loading your referrals" rows={4} />;

  const rewarded = data.friends.filter((f) => f.step === 4).length;

  return (
    <div className="space-y-5">
      <ShareCard data={data} />

      <Stagger className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StaggerItem className="h-full">
          <DashStat label="Wallet" value={data.balanceKobo} format={formatNaira} hint="Use it at checkout" icon={Wallet} tone="green" />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Total earned" value={data.earnedKobo} format={formatNaira} hint={`From ${rewarded} ${rewarded === 1 ? "friend" : "friends"}`} icon={Trophy} tone="violet" />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="On the way to you" value={data.pendingKobo} format={formatNaira} hint="If every friend completes an order" icon={Hourglass} tone="amber" />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Friends joined" value={data.friends.length} hint="With your code" icon={Users} tone="blue" />
        </StaggerItem>
      </Stagger>

      <DashCard title="People I referred" count={data.friends.length}>
        {data.friends.length === 0 ? (
          <div className="rounded-2xl bg-[#F6F4FD] px-5 py-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4A3AA7] text-white">
              <UserPlus className="h-6 w-6" aria-hidden />
            </span>
            <p className="mt-3 font-sans text-base font-bold text-[#111111]">No friends yet</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-[#4D4942]">Share your link above. When someone joins with it, you can follow their progress here.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {data.friends.map((friend, index) => (
              <FriendRow key={friend.key} friend={friend} index={index} minOrderKobo={data.settings.minOrderKobo} />
            ))}
          </ul>
        )}
      </DashCard>

      <ReferredBy data={data} onClaimed={() => setAttempt((n) => n + 1)} />

      <DashCard title="Wallet history">
        {data.entries.length === 0 ? (
          <p className="rounded-xl bg-[#FAF8F5] px-4 py-6 text-center text-sm text-[#6E6A63]">Your rewards and spending will show here.</p>
        ) : (
          <ul className="divide-y divide-[#ECE8E1]">
            {data.entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </DashCard>
    </div>
  );
}

function ShareCard({ data }: { data: MyReferrals }) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [failed, setFailed] = useState(false);
  const link = referralLink(data.code);
  const reward = formatNaira(data.settings.rewardKobo);
  const message = referralMessage(data.code);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  async function copy(what: "code" | "link") {
    setFailed(false);
    try {
      await navigator.clipboard.writeText(what === "code" ? data.code : link);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setFailed(true);
    }
  }

  const steps = [
    { icon: Share2, text: "Share your link", tone: "bg-[#2A78D6] text-white" },
    { icon: ShoppingBag, text: `Your friend joins and buys items worth ${formatNaira(data.settings.minOrderKobo)} or more`, tone: "bg-[#F5B52E] text-[#3D2A00]" },
    { icon: Gift, text: `They receive it, and you get ${reward}`, tone: "bg-[#D9480F] text-white" },
  ];

  return (
    <section className="overflow-hidden rounded-3xl border border-[#DCD7F3] bg-white">
      <div className="relative overflow-hidden bg-[#4A3AA7] p-5 text-white sm:p-7">
        <svg aria-hidden viewBox="0 0 300 300" className="pointer-events-none absolute -top-32 -right-24 h-72 w-72 motion-safe:animate-drift">
          <circle cx="150" cy="150" r="140" fill="#5B4AC0" />
          <circle cx="150" cy="150" r="96" fill="#D9480F" />
          <circle cx="150" cy="150" r="60" fill="#F5B52E" />
          <circle cx="150" cy="150" r="28" fill="#D4F53C" />
        </svg>
        <div className="relative">
          <h2 className="max-w-[14rem] font-sans text-2xl leading-tight font-extrabold sm:max-w-md sm:text-3xl">Earn {reward} for every friend who shops</h2>
          {!data.settings.enabled && (
            <p role="status" className="mt-4 rounded-xl bg-[#FFF9EA] px-4 py-3 text-sm font-medium text-[#6B4300]">
              New referrals are paused right now. Friends who already joined still count.
            </p>
          )}
          <div className="mt-6 grid gap-3 md:grid-cols-[auto_minmax(0,1fr)]">
            <CopyBox label="Your code" value={data.code} mono copied={copied === "code"} onCopy={() => void copy("code")} />
            <CopyBox label="Your link" value={link.replace(/^https?:\/\//, "")} copied={copied === "link"} onCopy={() => void copy("link")} />
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Share on WhatsApp"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-lime px-5 text-sm font-bold text-brand transition hover:bg-white sm:flex-none"
            >
              <MessageCircle className="h-4 w-4" aria-hidden />
              WhatsApp
            </a>
            {canShare && (
              <button
                type="button"
                onClick={() => void navigator.share({ title: "9ja Boutique Stores", text: message }).catch(() => undefined)}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#3A2D86] transition hover:bg-lime sm:flex-none"
              >
                <Share2 className="h-4 w-4" aria-hidden />
                Share
              </button>
            )}
          </div>
          {failed && <p role="alert" className="mt-3 text-sm">Could not copy. Press and hold the text to copy it.</p>}
        </div>
      </div>
      <ol className="grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
        {steps.map(({ icon: Icon, text, tone }) => (
          <li key={text} className="flex items-center gap-3 text-sm font-medium text-[#111111]">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            {text}
          </li>
        ))}
      </ol>
      <p className="border-t border-[#ECE8E1] px-5 py-3 text-xs leading-relaxed text-[#5D5952] sm:px-6">
        Your friend must be new and signed in when they order. Delivery fees do not count. The reward is paid when they tap Received, or {REWARD_WAIT_DAYS} days after delivery. Wallet money can be spent in the store but not withdrawn.
      </p>
    </section>
  );
}

function CopyBox({ label, value, mono = false, copied, onCopy }: { label: string; value: string; mono?: boolean; copied: boolean; onCopy: () => void }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-white py-2 pr-2 pl-4 text-[#111111]">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-[#6E6A63]">{label}</p>
        <p className={`truncate ${mono ? "font-mono text-lg font-bold tracking-wider" : "text-sm font-semibold"}`}>{value}</p>
      </div>
      <button
        type="button"
        onClick={onCopy}
        aria-label={copied ? `${label} copied` : `Copy ${label.toLowerCase()}`}
        className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#3A2D86] px-3.5 text-xs font-semibold text-white transition hover:bg-[#2C2168]"
      >
        {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

const STEP_STYLE = [
  { icon: UserPlus, on: "bg-[#2A78D6] text-white", line: "bg-[#2A78D6]" },
  { icon: ShoppingBag, on: "bg-[#4A3AA7] text-white", line: "bg-[#4A3AA7]" },
  { icon: Truck, on: "bg-[#F5B52E] text-[#3D2A00]", line: "bg-[#F5B52E]" },
  { icon: PackageCheck, on: "bg-[#D9480F] text-white", line: "bg-[#D9480F]" },
  { icon: Gift, on: "bg-[#0F7A56] text-white", line: "bg-[#0F7A56]" },
];
const AVATARS = ["bg-[#DDEBFB] text-[#184F90]", "bg-[#E6E1F8] text-[#3A2D86]", "bg-[#FBE7B5] text-[#6B4300]", "bg-[#FFE1D3] text-[#9A3412]", "bg-[#D9F2E7] text-[#0B5A40]"];

function friendMessage(friend: FriendProgress, minOrderKobo: number): string {
  switch (friend.note) {
    case "below_minimum":
      return `Their order was below ${formatNaira(minOrderKobo)}, so it does not count. A bigger order still can.`;
    case "cancelled":
      return "Their order was cancelled. Their next one can still count.";
    case "waiting_confirmation":
      return `Delivered. You are paid when they tap Received, or ${REWARD_WAIT_DAYS} days after delivery.`;
    case "under_review":
      return "We are checking this order before paying your reward.";
    case "blocked":
      return "This referral does not qualify for a reward.";
    default:
      return [
        "Joined. Waiting for their first order.",
        "Ordered and paid. The shop is preparing it.",
        "Their order is on the way to them.",
        "Delivered.",
        friend.rewardedAt ? `Paid into your wallet on ${formatDate(friend.rewardedAt)}.` : "Paid into your wallet.",
      ][friend.step];
  }
}

function FriendRow({ friend, index, minOrderKobo }: { friend: FriendProgress; index: number; minOrderKobo: number }) {
  const done = friend.step === 4;
  const blocked = friend.note === "blocked";
  return (
    <li className={`rounded-2xl border p-4 sm:p-5 ${done ? "border-[#CBE9DD] bg-[#EFFAF5]" : "border-[#ECE8E1] bg-white"}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold ${AVATARS[index % AVATARS.length]}`}>
          {friend.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-sans text-sm font-bold text-[#111111]">{friend.name}</p>
          <p className="text-xs text-[#6E6A63]">Joined {formatDate(friend.joinedAt)}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
            done ? "bg-[#0F7A56] text-white" : blocked ? "bg-rose-100 text-rose-800" : "bg-[#FFF3D1] text-[#6B4300]"
          }`}
        >
          {done ? `+${formatNaira(friend.rewardKobo)}` : blocked ? "Not eligible" : `${formatNaira(friend.rewardKobo)} pending`}
        </span>
      </div>

      <ol className="mt-4 flex items-start" aria-label={`Progress for ${friend.name}`}>
        {REFERRAL_STEPS.map((label, i) => {
          const reached = i <= friend.step;
          const { icon: Icon, on } = STEP_STYLE[i];
          return (
            <li key={label} aria-current={i === friend.step ? "step" : undefined} className="relative flex flex-1 flex-col items-center gap-1.5 text-center">
              {i > 0 && (
                <span aria-hidden className={`absolute top-[17px] right-[calc(50%+22px)] left-[calc(-50%+22px)] h-1 rounded-full ${reached ? STEP_STYLE[i].line : "bg-[#E7E3DB]"}`} />
              )}
              <span className={`flex h-9 w-9 items-center justify-center rounded-full ${reached ? on : "bg-[#F4F1EC] text-[#8A857C]"}`}>
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <span className={`px-0.5 text-[11px] leading-tight sm:text-xs ${reached ? "font-semibold text-[#111111]" : "text-[#6E6A63]"}`}>
                {label}
                <span className="sr-only">{reached ? " (done)" : " (not yet)"}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 flex items-start gap-2 text-sm text-[#4D4942]">
        <Clock className={`mt-0.5 h-4 w-4 shrink-0 ${done ? "hidden" : ""}`} aria-hidden />
        {friendMessage(friend, minOrderKobo)}
      </p>
    </li>
  );
}

function ReferredBy({ data, onClaimed }: { data: MyReferrals; onClaimed: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    await runWithFeedback({ processing: "Saving…", success: "Saved", message: "Your referral code is added." }, async () => {
      await claimReferralCode(code);
      clearReferralCode();
      onClaimed();
    });
    setBusy(false);
  }

  return (
    <section className="rounded-2xl border border-[#D3E3F7] bg-[#F1F7FE] p-4 sm:p-5">
      <h3 className="font-sans text-sm font-bold text-[#111111] sm:text-base">Who referred me</h3>
      {data.referredBy ? (
        <div className="mt-3 flex items-center gap-3">
          <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2A78D6] text-base font-bold text-white">
            {data.referredBy.name.charAt(0).toUpperCase()}
          </span>
          <div>
            <p className="text-sm font-bold text-[#111111]">{data.referredBy.name}</p>
            <p className="text-xs text-[#4D4942]">You joined with their code on {formatDate(data.referredBy.joinedAt)}</p>
          </div>
        </div>
      ) : data.canClaim ? (
        <form onSubmit={submit} className="mt-2">
          <label htmlFor="referral-code" className="text-sm text-[#4D4942]">Did a friend invite you? Add their code before your first order.</label>
          <div className="mt-3 flex gap-2">
            <input
              id="referral-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. ADA7K2M"
              autoCapitalize="characters"
              autoComplete="off"
              className="h-11 min-w-0 flex-1 rounded-xl border border-[#B9D2EF] bg-white px-4 font-mono text-base tracking-wider text-[#111111] placeholder:text-[#7D7870] focus:border-[#2A78D6] focus:ring-2 focus:ring-[#2A78D6]/20 focus:outline-none sm:max-w-xs sm:text-sm"
            />
            <button type="submit" disabled={busy || !code.trim()} className="h-11 shrink-0 rounded-xl bg-[#184F90] px-5 text-sm font-semibold text-white transition hover:bg-[#123E72] disabled:opacity-50">
              {busy ? "Saving…" : "Add code"}
            </button>
          </div>
          {error && <p role="alert" className="mt-2 text-sm font-medium text-rose-700">{error}</p>}
        </form>
      ) : (
        <p className="mt-2 text-sm text-[#4D4942]">You joined without a referral code.</p>
      )}
    </section>
  );
}

const ENTRY_LABEL: Record<WalletEntry["type"], string> = {
  reward: "bg-[#D9F2E7] text-[#0B5A40]",
  return: "bg-[#DDEBFB] text-[#184F90]",
  spend: "bg-[#E6E1F8] text-[#3A2D86]",
  reversal: "bg-rose-100 text-rose-800",
};

function EntryRow({ entry }: { entry: WalletEntry }) {
  const added = entry.amountKobo > 0;
  const Icon = entry.type === "reward" ? Gift : added ? ArrowDownLeft : ArrowUpRight;
  return (
    <li className="flex items-center gap-3 py-3">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ENTRY_LABEL[entry.type]}`}>
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[#111111]">{entry.note}</p>
        <p className="text-xs break-words text-[#6E6A63]">
          {formatDate(entry.createdAt)}
          {entry.orderCode ? ` · ${entry.orderCode}` : ""}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className={`text-sm font-bold ${added ? "text-[#0B5A40]" : "text-[#111111]"}`}>
          {added ? "+" : "−"}
          {formatNaira(Math.abs(entry.amountKobo))}
        </p>
        <p className="text-xs text-[#6E6A63]">Balance {formatNaira(entry.balanceAfterKobo)}</p>
      </div>
    </li>
  );
}
