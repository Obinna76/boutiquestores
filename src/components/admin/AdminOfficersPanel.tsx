"use client";

import { adminPath } from "@/lib/utils/admin-path";
import { ClipboardCheck, Clock, XCircle } from "lucide-react";
import { PageHead } from "@/components/partner/workspace";
import { DashStat } from "@/components/ui/dashboard-cards";
import { DashLoading, Stagger, StaggerItem } from "@/components/ui/motion";
import { PeopleGroup, PersonRow } from "@/components/admin/AdminProfile";
import { useEffect, useMemo, useState } from "react";
import { fetchAdminOfficers } from "@/lib/officers/client";
import { stateName } from "@/lib/constants/nigeria-states";
import type { CollectionOfficer } from "@/types/store";

/** Admin: collection officer applications waiting for approval, and the officers already approved. */
export function AdminOfficersPanel() {
  const [officers, setOfficers] = useState<CollectionOfficer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load once on mount.
  useEffect(() => {
    let active = true;
    fetchAdminOfficers()
      .then((list) => {
        if (active) setOfficers(list);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load collection officers.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const pending = useMemo(() => officers.filter((o) => o.status === "pending"), [officers]);
  const approved = useMemo(() => officers.filter((o) => o.status === "approved"), [officers]);
  const rejected = useMemo(() => officers.filter((o) => o.status === "rejected"), [officers]);

  return (
    <div className="space-y-6">
      <PageHead title="Collection officers" subtitle={<>Approve people to run one state&apos;s collection centre. An approved officer can only see and act on their own state.</>} />
      <Stagger className="grid grid-cols-3 gap-3">
        <StaggerItem className="h-full">
          <DashStat label="Pending" value={loading ? "—" : pending.length} hint="Waiting for you" icon={Clock} tone="attention" compact />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Approved" value={loading ? "—" : approved.length} hint="Can run their centre" icon={ClipboardCheck} tone="plain" compact />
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
      {loading && <DashLoading label="Loading collection officers" />}

      {!loading && !error && (
        <>
          <PeopleGroup title="Pending" count={pending.length} empty="No applications waiting.">
            {pending.map(row)}
          </PeopleGroup>
          <PeopleGroup title="Approved" count={approved.length} empty="No approved collection officers yet.">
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

function row(officer: CollectionOfficer) {
  return (
    <PersonRow
      key={officer.id}
      href={adminPath(`/officers/${encodeURIComponent(officer.id)}`)}
      name={officer.name}
      line={`${stateName(officer.state) || officer.state} collection centre`}
      detail={[officer.whatsappNumber, officer.email].filter(Boolean).join(" · ")}
      status={officer.status}
    />
  );
}
