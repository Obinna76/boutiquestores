"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Banknote, Clock, Pencil, UserRound } from "lucide-react";
import { BankCard, Detail, DetailList, IdentityCard, ProfileHeader, formatDate } from "@/components/admin/AdminProfile";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { SignOutButton } from "@/components/partner/SignOutButton";
import { Card, LoadProblem, MessagePanel, Metric, WorkspaceSkeleton, secondaryButton } from "@/components/partner/workspace";
import { stateName } from "@/lib/constants/nigeria-states";
import { fetchMyOfficer } from "@/lib/officers/client";
import { fetchMyPayouts } from "@/lib/payouts/client";
import { fetchMyRider } from "@/lib/riders/client";
import { useAccountStore } from "@/lib/store/account-store";
import { formatNaira } from "@/lib/utils/currency";
import type { CollectionOfficer, Rider } from "@/types/store";

const VEHICLE = { bike: "Bike", car: "Car", van: "Van", bus: "Bus" } as const;

/** A rider's or collection officer's profile page: everything the store holds about them, and sign out. */
export function WorkerAccount({ role }: { role: "rider" | "collection" }) {
  const status = useAccountStore((s) => s.status);
  const [record, setRecord] = useState<Rider | CollectionOfficer | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    (role === "rider" ? fetchMyRider() : fetchMyOfficer())
      .then((r) => active && setRecord(r))
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load your details."))
      .finally(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, [role, status]);

  if (status === "signed_out") return <BusinessAuthCard businessType={role === "rider" ? "rider" : "collection officer"} />;
  if (!loaded) return <WorkspaceSkeleton label="Loading your profile" />;

  if (!record) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        {error ? <LoadProblem message={error} /> : <MessagePanel icon={UserRound} title="No profile yet" text="Your profile appears here after you apply." />}
        <SignOutButton />
      </div>
    );
  }

  const rider = role === "rider" ? (record as Rider) : null;
  const officer = role === "collection" ? (record as CollectionOfficer) : null;
  // Riders saved before applications existed have no status and count as approved.
  const account = record.status ?? "approved";
  const state = stateName(record.state) || record.state;
  const vehicle = rider?.vehicleType && VEHICLE[rider.vehicleType];
  const base = role === "rider" ? "/ride" : "/collect";

  return (
    <div className="space-y-4">
      <ProfileHeader
        name={record.name || "Name not set yet"}
        status={account}
        verified={account === "approved"}
        meta={[rider ? "Rider" : "Collection officer", state, vehicle, formatDate(record.createdAt) && `Joined ${formatDate(record.createdAt)}`]}
      />
      <Link href={`${base}/settings`} className={`${secondaryButton} w-full`}>
        <Pencil className="h-4 w-4" aria-hidden />
        Edit details
      </Link>

      {rider && account === "approved" && <Totals />}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card title={rider ? "Rider details" : "Officer details"} fold>
            <DetailList>
              <Detail label="Full name" value={record.name} />
              <Detail label="Phone" value={record.phone} />
              <Detail label="WhatsApp" value={record.whatsappNumber} />
              <Detail label="Email" value={record.email} wide />
              <Detail label={officer ? "Collection centre" : "State"} value={state} />
              {rider && <Detail label="Vehicle" value={vehicle} />}
              {rider && <Detail label="Plate number" value={rider.plateNumber} />}
            </DetailList>
          </Card>
          {rider && <BankCard bank={rider.bank} />}
        </div>
        <IdentityCard selfie={record.selfie} endpoint={role === "rider" ? "/api/riders/selfie" : "/api/collection-officers/selfie"} />
      </div>

      <SignOutButton />
    </div>
  );
}

/** What the rider has been paid and is still owed. A dash shows while loading or when it did not load. */
function Totals() {
  const [money, setMoney] = useState<{ paid: number; waiting: number } | null>(null);

  useEffect(() => {
    let active = true;
    fetchMyPayouts()
      .then((list) => {
        const total = (paid: boolean) => list.filter((p) => (p.status === "paid") === paid).reduce((sum, p) => sum + p.amountKobo, 0);
        if (active) setMoney({ paid: total(true), waiting: total(false) });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="grid grid-cols-2 gap-3">
      <Metric label="Paid out" value={money ? formatNaira(money.paid) : "—"} hint="See payouts" icon={Banknote} href="/ride/settings?section=payouts" />
      <Metric label="Still to pay" value={money ? formatNaira(money.waiting) : "—"} hint="Not sent yet" icon={Clock} href="/ride/settings?section=payouts" />
    </div>
  );
}
