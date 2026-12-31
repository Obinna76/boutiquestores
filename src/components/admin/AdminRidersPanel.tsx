"use client";

import { adminPath } from "@/lib/utils/admin-path";
import { Bike, Clock, XCircle } from "lucide-react";
import { PageHead } from "@/components/partner/workspace";
import { DashStat } from "@/components/ui/dashboard-cards";
import { DashLoading, Stagger, StaggerItem } from "@/components/ui/motion";
import { PeopleGroup, PersonRow } from "@/components/admin/AdminProfile";
import { useEffect, useMemo, useState } from "react";
import { fetchAdminRiders } from "@/lib/riders/client";
import { stateName } from "@/lib/constants/nigeria-states";
import type { Rider } from "@/types/store";

/** Admin: rider applications waiting for approval, and the riders already approved. */
export function AdminRidersPanel() {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load once on mount. Reading the list is a network call, not a synchronous state change.
  useEffect(() => {
    let active = true;
    fetchAdminRiders()
      .then((list) => {
        if (active) setRiders(list);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load riders.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const pending = useMemo(() => riders.filter((r) => r.status === "pending"), [riders]);
  const approved = useMemo(() => riders.filter((r) => (r.status ?? "approved") === "approved"), [riders]);
  const rejected = useMemo(() => riders.filter((r) => r.status === "rejected"), [riders]);

  return (
    <div className="space-y-6">
      <PageHead title="Riders" subtitle="Approve applications from people who want to deliver orders. Only approved riders can be handed a bucket." />
      <Stagger className="grid grid-cols-3 gap-3">
        <StaggerItem className="h-full">
          <DashStat label="Pending" value={loading ? "—" : pending.length} hint="Waiting for you" icon={Clock} tone="attention" compact />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Approved" value={loading ? "—" : approved.length} hint="Can deliver orders" icon={Bike} tone="plain" compact />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Rejected" value={loading ? "—" : rejected.length} hint="Not accepted" icon={XCircle} tone="plain" compact />
        </StaggerItem>
      </Stagger>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {loading && <DashLoading label="Loading riders" />}

      {!loading && !error && (
        <>
          <PeopleGroup title="Pending" count={pending.length} empty="No applications waiting.">
            {pending.map(row)}
          </PeopleGroup>
          <PeopleGroup title="Approved" count={approved.length} empty="No approved riders yet.">
            {approved.map(row)}
          </PeopleGroup>
          {rejected.length > 0 && (
            <PeopleGroup title="Rejected" count={rejected.length} empty="">
              {rejected.map(row)}
            </PeopleGroup>
          )}
        </>
      )}
    </div>
  );
}

function row(rider: Rider) {
  const vehicle = [rider.vehicleType && rider.vehicleType[0].toUpperCase() + rider.vehicleType.slice(1), rider.plateNumber];
  return (
    <PersonRow
      key={rider.id}
      href={adminPath(`/riders/${encodeURIComponent(rider.id)}`)}
      name={rider.name || "Name not set yet"}
      line={[stateName(rider.state) || rider.state, ...vehicle].filter(Boolean).join(" · ") || "No vehicle details"}
      detail={[rider.whatsappNumber ?? rider.phone, rider.email].filter(Boolean).join(" · ")}
      status={rider.status ?? "approved"}
    />
  );
}
