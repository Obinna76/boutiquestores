"use client";

import { adminPath } from "@/lib/utils/admin-path";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Banknote, Bike, CheckCircle2, Clock } from "lucide-react";
import { AdminOrderList } from "@/components/admin/AdminOrderList";
import {
  AccountCard,
  BankCard,
  DecisionCard,
  Detail,
  DetailList,
  IdentityCard,
  PayoutsCard,
  ProfileFallback,
  ProfileHeader,
  formatDate,
  useAdminRecord,
  usePayeePayouts,
  useProfileAction,
} from "@/components/admin/AdminProfile";
import { refreshApplicationCounts } from "@/components/admin/admin-counts";
import { PillTabs } from "@/components/partner/ui";
import { Card, Empty, Metric, Toast } from "@/components/partner/workspace";
import { stateName } from "@/lib/constants/nigeria-states";
import { deleteRiderAdmin, fetchAdminRiders, setRiderStatusAdmin } from "@/lib/riders/client";
import { useAdminStore } from "@/lib/store/admin-store";
import { receivedAt } from "@/lib/tracking/received-at";
import type { Order } from "@/types/store";

const BACK = { href: adminPath("?tab=riders"), label: "Riders" };
const VEHICLE = { bike: "Bike", car: "Car", van: "Van", bus: "Bus" } as const;

type Tab = "overview" | "deliveries" | "payouts";

/** True when the rider accepted a package in this order, from a shop or from a collection centre. */
function carriedBy(order: Order, riderId: string): boolean {
  return [...Object.values(order.shopPickups ?? {}), ...Object.values(order.handovers ?? {})].some((leg) => leg.riderId === riderId);
}

export function AdminRiderDetail({ riderId }: { riderId: string }) {
  const router = useRouter();
  const { record: rider, setRecord: setRider, loading, loadError } = useAdminRecord(fetchAdminRiders, riderId);
  const { busy, error, notice, closeMessage, run } = useProfileAction();
  const { payouts, payoutError, paidOut, stillToPay } = usePayeePayouts(riderId);
  const [tab, setTab] = useState<Tab>("overview");

  const allOrders = useAdminStore((s) => s.orders);
  const ordersLoaded = useAdminStore((s) => s.ordersLoaded);
  const orders = useMemo(() => allOrders.filter((o) => carriedBy(o, riderId)), [allOrders, riderId]);
  const delivered = orders.filter((o) => receivedAt(o) !== null).length;
  const open = orders.filter((o) => receivedAt(o) === null && o.trackingStatus !== "cancelled").length;

  if (!rider) return <ProfileFallback loading={loading} loadError={loadError} back={BACK} what="rider" />;

  const status = rider.status ?? "approved";
  const name = rider.name || "Name not set yet";
  const vehicle = rider.vehicleType && VEHICLE[rider.vehicleType];
  const state = stateName(rider.state) || rider.state;

  const decide = (next: "approved" | "rejected") =>
    run(
      next,
      async () => {
        await setRiderStatusAdmin(riderId, next);
        setRider((current) => current && { ...current, status: next });
        refreshApplicationCounts();
      },
      next === "approved" ? "Rider approved. They can deliver now." : "Application rejected.",
    );

  async function remove() {
    if (!window.confirm(`Delete ${rider?.name || "this rider"}? Their rider access is removed. This cannot be undone.`)) return;
    if (await run("delete", () => deleteRiderAdmin(riderId))) {
      refreshApplicationCounts();
      router.replace(BACK.href);
    }
  }

  return (
    <div className="space-y-5">
      <ProfileHeader
        back={BACK}
        name={name}
        status={status}
        meta={["Rider", state, vehicle, formatDate(rider.createdAt) && `Applied ${formatDate(rider.createdAt)}`]}
        phone={rider.phone ?? rider.whatsappNumber}
        whatsApp={rider.whatsappNumber ?? rider.phone}
        email={rider.email}
      />

      {status === "pending" && (
        <DecisionCard
          text="Check their identity and vehicle, then decide. Approving lets them carry orders."
          busy={busy}
          onApprove={() => decide("approved")}
          onReject={() => decide("rejected")}
        />
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric label="Accepted" value={ordersLoaded ? orders.length : "—"} hint="Orders they took on" icon={Bike} />
        <Metric label="Delivered" value={ordersLoaded ? delivered : "—"} hint="Reached the buyer" icon={CheckCircle2} />
        <Metric label="In progress" value={ordersLoaded ? open : "—"} hint="Not delivered yet" icon={Clock} />
        <Metric label="Paid out" value={paidOut} hint={payouts ? `${stillToPay} still to pay` : "Sent to their bank"} icon={Banknote} />
      </div>

      <PillTabs<Tab>
        label="Rider profile sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "deliveries", label: "Deliveries", count: ordersLoaded ? orders.length : undefined },
          { id: "payouts", label: "Payouts", count: payouts?.length },
        ]}
      />

      {tab === "overview" && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            <Card title="Rider details">
              <DetailList>
                <Detail label="Full name" value={rider.name} />
                <Detail label="State" value={state} />
                <Detail label="Phone" value={rider.phone} />
                <Detail label="WhatsApp" value={rider.whatsappNumber} />
                <Detail label="Email" value={rider.email} wide />
                <Detail label="Vehicle" value={vehicle} />
                <Detail label="Plate number" value={rider.plateNumber} />
                <Detail label="Applied" value={formatDate(rider.createdAt)} />
              </DetailList>
            </Card>
            <BankCard bank={rider.bank} />
          </div>
          <div className="space-y-5">
            <IdentityCard selfie={rider.selfie} />
            <AccountCard
              deleteText="Deleting removes this rider and their rider access. This cannot be undone."
              deleting={busy === "delete"}
              disabled={busy !== null}
              onDelete={remove}
            />
          </div>
        </div>
      )}

      {tab === "deliveries" && (
        <Card title="Deliveries" count={ordersLoaded ? orders.length : undefined}>
          {!ordersLoaded ? (
            <p role="status" className="text-sm text-[#6E6A63]">Loading deliveries…</p>
          ) : orders.length === 0 ? (
            <Empty icon={Bike} title="No deliveries yet" text="Orders this rider accepts will show here." />
          ) : (
            <AdminOrderList orders={orders} />
          )}
        </Card>
      )}

      {tab === "payouts" && <PayoutsCard payouts={payouts} error={payoutError} />}

      <Toast error={error} notice={notice} onClose={closeMessage} />
    </div>
  );
}
