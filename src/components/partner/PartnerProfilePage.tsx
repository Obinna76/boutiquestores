"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Lock, UserRound } from "lucide-react";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { useAccountStore } from "@/lib/store/account-store";
import { fetchMyRider, updateMyRider } from "@/lib/riders/client";
import { fetchMySeller, updateMyDiscount, updateMySeller } from "@/lib/sellers/client";
import { fetchMyOfficer, updateMyOfficer } from "@/lib/officers/client";
import { RIDER_VEHICLES } from "@/lib/riders/schema";
import { stateName } from "@/lib/constants/nigeria-states";
import type { CollectionOfficer, PayoutBankAccount, Rider, Seller } from "@/types/store";
import { PayoutAccountCard, PayoutAccountPrompt } from "@/components/partner/PayoutAccountCard";
import { PayoutHistory } from "@/components/partner/PayoutHistory";
import { DiscountSettingsCard } from "@/components/partner/DiscountSettingsCard";
import { StatusBadge, inputClass, labelClass } from "@/components/partner/ui";
import { Card, LoadProblem, MessagePanel, PageHead, Toast, WorkspaceSkeleton, primaryButton } from "@/components/partner/workspace";
import { followerTotal } from "@/lib/sellers/follower-total";
import { FollowersCard } from "@/components/sellers/FollowersCard";
import { ShopLinkShare } from "@/components/sellers/ShopLinkShare";
import { ShopPhotoCard } from "@/components/sellers/ShopPhotoCard";

export type PartnerRole = "rider" | "seller" | "collection";

type WorkerRecord = Rider | Seller | CollectionOfficer;

interface FieldDef {
  key: string;
  label: string;
  type?: "text" | "select";
  options?: string[];
  placeholder?: string;
  wide?: boolean;
}

interface Described {
  name: string;
  status: string;
  email: string;
  values: Record<string, string>;
  fields: FieldDef[];
  locked: { label: string; value: string | undefined }[];
  lockNote: string;
}

function describe(role: PartnerRole, record: WorkerRecord): Described {
  if (role === "rider") {
    const r = record as Rider;
    return {
      name: r.name,
      status: r.status ?? "approved",
      email: r.email,
      values: {
        phone: r.phone ?? "",
        whatsappNumber: r.whatsappNumber ?? r.phone ?? "",
        vehicleType: r.vehicleType ?? "",
        plateNumber: r.plateNumber ?? "",
      },
      fields: [
        { key: "phone", label: "Phone number", placeholder: "08012345678" },
        { key: "whatsappNumber", label: "WhatsApp number", placeholder: "08012345678" },
        { key: "vehicleType", label: "Vehicle", type: "select", options: [...RIDER_VEHICLES] },
        { key: "plateNumber", label: "Plate number (optional)" },
      ],
      locked: [
        { label: "Full name", value: r.name || "Set from your payout account" },
        { label: "Delivery state", value: r.state ? stateName(r.state) : undefined },
      ],
      lockNote: "Your delivery state is set by the store. Contact the store to change it.",
    };
  }
  if (role === "seller") {
    const s = record as Seller;
    return {
      name: s.businessName,
      status: s.status,
      email: s.email,
      values: {
        businessName: s.businessName ?? "",
        businessAddress: s.businessAddress ?? "",
        phone: s.phone ?? "",
        whatsappNumber: s.whatsappNumber ?? "",
      },
      fields: [
        { key: "businessName", label: "Business name", wide: true },
        { key: "businessAddress", label: "Business address", wide: true },
        { key: "phone", label: "Phone number", placeholder: "08012345678" },
        { key: "whatsappNumber", label: "WhatsApp number", placeholder: "08012345678" },
      ],
      locked: [
        { label: "Delivery state", value: s.state ? stateName(s.state) : undefined },
      ],
      lockNote: "Your business state is set by the store. Contact the store to change it.",
    };
  }
  const o = record as CollectionOfficer;
  return {
    name: o.name,
    status: o.status,
    email: o.email,
    values: { name: o.name ?? "", phone: o.phone ?? "", whatsappNumber: o.whatsappNumber ?? "" },
    fields: [
      { key: "name", label: "Full name", wide: true },
      { key: "phone", label: "Phone number", placeholder: "08012345678" },
      { key: "whatsappNumber", label: "WhatsApp number", placeholder: "08012345678" },
    ],
    locked: [{ label: "Collection centre", value: stateName(o.state) }],
    lockNote: "Your collection centre is assigned by the store. Contact the store to change it.",
  };
}

async function loadRecord(role: PartnerRole): Promise<WorkerRecord | null> {
  if (role === "rider") return fetchMyRider();
  if (role === "seller") return fetchMySeller();
  return fetchMyOfficer();
}

async function saveRecord(role: PartnerRole, values: Record<string, string>): Promise<WorkerRecord> {
  if (role === "rider") {
    return updateMyRider({
      phone: values.phone,
      whatsappNumber: values.whatsappNumber,
      vehicleType: values.vehicleType as "bike" | "car" | "van" | "bus",
      plateNumber: values.plateNumber,
    });
  }
  if (role === "seller") {
    return updateMySeller({
      businessName: values.businessName,
      businessAddress: values.businessAddress,
      phone: values.phone,
      whatsappNumber: values.whatsappNumber,
    });
  }
  return updateMyOfficer({ name: values.name, phone: values.phone, whatsappNumber: values.whatsappNumber });
}

/** A worker's own profile: what they can change on the left, payouts and store-managed details on the right. */
export function PartnerProfilePage({ role }: { role: PartnerRole }) {
  const status = useAccountStore((s) => s.status);
  const [record, setRecord] = useState<WorkerRecord | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const closeToast = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    loadRecord(role)
      .then((r) => {
        if (!active) return;
        setRecord(r);
        if (r) setValues(describe(role, r).values);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load your profile.");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [role, status]);

  if (status === "signed_out") {
    return <BusinessAuthCard businessType={role === "collection" ? "collection officer" : role} />;
  }

  if (!loaded) return <WorkspaceSkeleton label="Loading your profile" />;
  if (!record && error) return <LoadProblem message={error} />;

  if (!record) {
    return (
      <MessagePanel icon={UserRound} title="No profile yet" text="Apply first. Your profile appears here afterwards.">
        <Link href={role === "rider" ? "/ride" : role === "seller" ? "/sell/dashboard" : "/collect"} className={primaryButton}>
          Go to application
        </Link>
      </MessagePanel>
    );
  }

  const described = describe(role, record);
  const original = described.values;

  function onBankSaved(bank: PayoutBankAccount) {
    setRecord((prev) => (prev ? ({ ...prev, bank } as WorkerRecord) : prev));
  }
  const changed = Object.keys(original).some((k) => (values[k] ?? "") !== (original[k] ?? ""));

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await saveRecord(role, values);
      setRecord(saved);
      setValues(describe(role, saved).values);
      setNotice("Your profile is saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your profile.");
    } finally {
      setBusy(false);
    }
  }

  const seller = role === "seller" ? (record as Seller) : null;
  const payee = role === "collection" ? null : (record as Rider | Seller);

  return (
    <div className="space-y-6">
      <PageHead title={described.name || "Your profile"} subtitle={described.email} action={<StatusBadge status={described.status} />} />
      {payee && <PayoutAccountPrompt bank={payee.bank} onSaved={onBankSaved} />}
      <Toast error={error} notice={notice} onClose={closeToast} />

      <div className="grid items-start gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <form onSubmit={handleSave}>
            <Card title="Your details">
              <div className="grid gap-4 sm:grid-cols-2">
                {described.fields.map((field) => (
                  <label key={field.key} className={`${labelClass} ${field.wide ? "sm:col-span-2" : ""}`}>
                    {field.label}
                    {field.type === "select" ? (
                      <select className={inputClass} value={values[field.key] ?? ""} onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}>
                        <option value="">Choose…</option>
                        {(field.options ?? []).map((o) => (
                          <option key={o} value={o}>
                            {o.charAt(0).toUpperCase() + o.slice(1)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className={inputClass}
                        type={field.placeholder ? "tel" : "text"}
                        value={values[field.key] ?? ""}
                        placeholder={field.placeholder}
                        onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
                      />
                    )}
                  </label>
                ))}
              </div>
              <button type="submit" disabled={busy || !changed} className={`${primaryButton} mt-5 w-full sm:w-auto`}>
                {busy ? "Saving…" : "Save changes"}
              </button>
            </Card>
          </form>

          {seller && (
            <DiscountSettingsCard
              saved={seller.discount}
              subject="your products"
              saveDiscount={async (input) => {
                const updated = await updateMyDiscount(input);
                setRecord(updated);
                return updated.discount ?? { enabled: input.enabled, percent: input.percent, tagColor: input.tagColor };
              }}
            />
          )}
          {payee && <PayoutAccountCard bank={payee.bank} onSaved={onBankSaved} />}
        </div>

        <div className="space-y-4 lg:col-span-2">
          {seller && <FollowersCard count={followerTotal(seller)} />}
          {payee && <PayoutHistory />}
          {seller && <ShopPhotoCard seller={seller} onChange={setRecord} />}
          {seller?.status === "approved" && <ShopLinkShare />}
          <Card title="Set by the store">
            <dl className="space-y-3 text-sm">
              {[{ label: "Email", value: described.email }, ...described.locked]
                .filter((row) => !!row.value)
                .map((row) => (
                  <div key={row.label} className="flex justify-between gap-4">
                    <dt className="shrink-0 text-[#6E6A63]">{row.label}</dt>
                    <dd className="min-w-0 truncate text-right font-medium">{row.value}</dd>
                  </div>
                ))}
            </dl>
            <p className="mt-4 flex items-start gap-2 text-sm text-[#5D5952]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {described.lockNote}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
