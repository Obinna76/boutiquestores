"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, ArrowRight, Gift, ShieldAlert, Users, Wallet } from "lucide-react";
import { PageHead } from "@/components/partner/workspace";
import { DashCard, DashEmpty, DashStat } from "@/components/ui/dashboard-cards";
import { DashLoading } from "@/components/ui/motion";
import { adminRequest } from "@/lib/promotions/client";
import type { Referral, ReferralSettings, ReferralStatus } from "@/lib/referrals/model";
import { formatNaira } from "@/lib/utils/currency";

interface Overview {
  settings: ReferralSettings;
  referrals: Referral[];
  outstandingKobo: number;
}

const STATUS: Record<ReferralStatus, { label: string; className: string }> = {
  pending: { label: "In progress", className: "bg-[#DDEBFB] text-[#184F90]" },
  held: { label: "Needs review", className: "bg-amber-100 text-amber-900" },
  rewarded: { label: "Rewarded", className: "bg-emerald-100 text-emerald-800" },
  blocked: { label: "Blocked", className: "bg-rose-100 text-rose-800" },
};

const PAGE = 50;
const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-sm text-[#111111] focus:border-[#0F7A56] focus:bg-white focus:ring-2 focus:ring-[#0F7A56]/20 focus:outline-none";

/** Admin: who referred whom, rewards waiting for review, and the program's settings. */
export function AdminReferralsPanel() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ReferralStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    adminRequest<Overview>("/api/admin/referrals")
      .then((result) => active && setData(result))
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load referrals."));
    return () => {
      active = false;
    };
  }, []);

  async function decide(id: string, action: "approve" | "block") {
    setBusyId(id);
    setError(null);
    try {
      await adminRequest(`/api/admin/referrals/${encodeURIComponent(id)}`, { method: "POST", body: { action } });
      setData(await adminRequest<Overview>("/api/admin/referrals"));
      setConfirmId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this referral.");
    } finally {
      setBusyId(null);
    }
  }

  const alert = error && (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
      {error}
    </p>
  );
  const head = <PageHead title="Referrals" subtitle="Friends who joined through a code, the rewards they earned, and the program's settings." />;
  if (!data) {
    return (
      <div className="space-y-6">
        {head}
        {alert || <DashLoading label="Loading referrals" />}
      </div>
    );
  }

  const count = (status: ReferralStatus) => data.referrals.filter((r) => r.status === status).length;
  const paidKobo = data.referrals.filter((r) => r.status === "rewarded").reduce((sum, r) => sum + r.rewardKobo, 0);
  const query = search.trim().toLowerCase();
  const rows = data.referrals.filter(
    (r) =>
      (filter === "all" || r.status === filter) &&
      (!query || [r.referrerName, r.referredName, r.code, r.orderCode ?? ""].some((v) => v.toLowerCase().includes(query))),
  );

  return (
    <div className="space-y-5">
      {head}
      {alert}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <DashStat label="Friends joined" value={data.referrals.length} hint="Through a referral code" icon={Users} tone="plain" selected={filter === "all"} onClick={() => setFilter("all")} />
        <DashStat label="Rewards paid" value={paidKobo} format={formatNaira} hint={`${count("rewarded")} rewarded`} icon={Gift} tone="plain" selected={filter === "rewarded"} onClick={() => setFilter("rewarded")} />
        <DashStat label="Needs review" value={count("held")} hint="Suspicious, not paid yet" icon={ShieldAlert} tone="attention" selected={filter === "held"} onClick={() => setFilter("held")} />
        <DashStat label="Unspent wallets" value={data.outstandingKobo} format={formatNaira} hint="Customers can still spend this" icon={Wallet} tone="plain" />
      </div>

      <SettingsForm settings={data.settings} onSaved={(settings) => setData({ ...data, settings })} />

      <DashCard title="All referrals" count={rows.length}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {(["all", "pending", "held", "rewarded", "blocked"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`inline-flex items-center justify-center h-10 rounded-full px-4 text-sm font-semibold transition ${filter === key ? "bg-brand text-white" : "bg-white text-[#111111] ring-1 ring-[#DED9D0] ring-inset hover:ring-brand"}`}
            >
              {key === "all" ? "All" : STATUS[key].label}
            </button>
          ))}
          <input
            type="search"
            aria-label="Search referrals"
            placeholder="Search name, code or order"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-full rounded-full border border-[#DED9D0] bg-white px-4 text-sm text-[#111111] focus:border-[#0F7A56] focus:outline-none sm:ml-auto sm:w-64"
          />
        </div>

        {rows.length === 0 ? (
          <DashEmpty text={data.referrals.length === 0 ? "No one has joined with a referral code yet." : "No referrals match."} />
        ) : (
          <ul className="space-y-3">
            {rows.slice(0, shown).map((r) => (
              <li key={r.id} className={`rounded-2xl border p-4 ${r.status === "held" ? "border-[#F5E0AE] bg-[#FFF9EA]" : "border-[#E9E5DC]"}`}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#111111]">
                      {r.referrerName || "No name"}
                      <ArrowRight className="h-4 w-4 text-[#0F7A56]" aria-label="referred" />
                      {r.referredName || "No name"}
                    </p>
                    <p className="mt-1 text-sm text-[#6E6A63]">
                      <span className="tabular-nums">{r.code}</span> · {new Date(r.createdAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}
                      {r.orderCode ? ` · ${r.orderCode}` : ""}
                      {r.reversedAt ? " · reward taken back" : ""}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-[#111111]">{formatNaira(r.rewardKobo)}</span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[r.status].className}`}>{STATUS[r.status].label}</span>
                  <div className="flex gap-2">
                    {r.status === "held" && (
                      <button type="button" disabled={busyId === r.id} onClick={() => void decide(r.id, "approve")} className="inline-flex items-center justify-center h-10 rounded-full bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                        Pay reward
                      </button>
                    )}
                    {r.status !== "blocked" && confirmId !== r.id && (
                      <button type="button" onClick={() => setConfirmId(r.id)} className="inline-flex items-center justify-center h-10 rounded-full border border-red-200 px-4 text-sm font-semibold text-red-700 hover:bg-red-50">
                        Block
                      </button>
                    )}
                  </div>
                </div>

                {r.flags && r.flags.length > 0 && (
                  <ul className="mt-3 space-y-1 text-sm text-[#6B4300]">
                    {r.flags.map((flag) => (
                      <li key={flag} className="flex items-center gap-2">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {flag}
                      </li>
                    ))}
                  </ul>
                )}

                {confirmId === r.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-900">
                    <p className="flex-1 basis-60">
                      {r.status === "rewarded"
                        ? `Take ${formatNaira(r.rewardKobo)} back from ${r.referrerName || "this customer"}'s wallet? This cannot be undone.`
                        : "Block this referral? No reward will ever be paid for it. This cannot be undone."}
                    </p>
                    <button type="button" disabled={busyId === r.id} onClick={() => void decide(r.id, "block")} className="h-9 rounded-full bg-rose-700 px-4 font-semibold text-white disabled:opacity-60">
                      {r.status === "rewarded" ? "Take it back" : "Block referral"}
                    </button>
                    <button type="button" onClick={() => setConfirmId(null)} className="h-9 rounded-full bg-white px-4 font-semibold text-[#111111]">
                      Keep it
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {rows.length > shown && (
          <button type="button" onClick={() => setShown(shown + PAGE)} className="inline-flex items-center justify-center mt-4 h-10 w-full rounded-full bg-[#F4F1EC] text-sm font-semibold text-[#111111] hover:bg-[#E7E3DB]">
            Show more
          </button>
        )}
      </DashCard>
    </div>
  );
}

function SettingsForm({ settings, onSaved }: { settings: ReferralSettings; onSaved: (settings: ReferralSettings) => void }) {
  const [enabled, setEnabled] = useState(settings.enabled);
  const [reward, setReward] = useState(String(settings.rewardKobo / 100));
  const [minimum, setMinimum] = useState(String(settings.minOrderKobo / 100));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    const next = { enabled, rewardKobo: Math.round(Number(reward) * 100), minOrderKobo: Math.round(Number(minimum) * 100) };
    if (!reward.trim() || !minimum.trim() || !Number.isFinite(next.rewardKobo) || !Number.isFinite(next.minOrderKobo)) {
      setMessage({ ok: false, text: "Enter both amounts in naira." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await adminRequest("/api/admin/referrals", { method: "PUT", body: next });
      onSaved(next);
      setMessage({ ok: true, text: "Saved." });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "Could not save." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <DashCard title="Program settings">
      <form onSubmit={save}>
        <label className="flex items-center gap-3 text-sm font-semibold text-[#111111]">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-5 w-5 accent-[#0F7A56]" />
          Accept new referrals
        </label>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[#111111]">
            Reward (₦)
            <input className={inputClass} inputMode="numeric" value={reward} onChange={(e) => setReward(e.target.value.replace(/[^\d.]/g, ""))} />
          </label>
          <label className="text-sm font-semibold text-[#111111]">
            Minimum order, without delivery (₦)
            <input className={inputClass} inputMode="numeric" value={minimum} onChange={(e) => setMinimum(e.target.value.replace(/[^\d.]/g, ""))} />
          </label>
        </div>
        <p className="mt-3 text-sm text-[#5D5952]">Changes apply to friends who join from now on. People who already joined keep the terms they joined with.</p>
        <div className="mt-4 flex items-center gap-3">
          <button type="submit" disabled={busy} className="h-11 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
            {busy ? "Saving…" : "Save settings"}
          </button>
          {message && <p role={message.ok ? "status" : "alert"} className={`text-sm font-medium ${message.ok ? "text-emerald-800" : "text-red-700"}`}>{message.text}</p>}
        </div>
      </form>
    </DashCard>
  );
}
