"use client";

import { adminPath } from "@/lib/utils/admin-path";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Building2, Clock, PackageCheck, Truck } from "lucide-react";
import {
  AccountCard,
  DecisionCard,
  Detail,
  DetailList,
  IdentityCard,
  ProfileFallback,
  ProfileHeader,
  formatDate,
  useAdminRecord,
  useProfileAction,
} from "@/components/admin/AdminProfile";
import { refreshApplicationCounts } from "@/components/admin/admin-counts";
import { Card, Metric, Toast, secondaryButton } from "@/components/partner/workspace";
import { buildAwaitingByState, buildOutstandingByState } from "@/lib/collection/awaiting";
import { isWaitingForBucket } from "@/lib/collection/schedule";
import { stateName } from "@/lib/constants/nigeria-states";
import { deleteOfficerAdmin, fetchAdminOfficers, setOfficerStatusAdmin } from "@/lib/officers/client";
import { fetchAdminSellers } from "@/lib/sellers/client";
import { useAdminStore } from "@/lib/store/admin-store";
import type { Seller } from "@/types/store";

const BACK = { href: adminPath("?tab=officers"), label: "Collection officers" };

export function AdminOfficerDetail({ officerId }: { officerId: string }) {
  const router = useRouter();
  const { record: officer, setRecord: setOfficer, loading, loadError } = useAdminRecord(fetchAdminOfficers, officerId);
  const { busy, error, notice, closeMessage, run } = useProfileAction();

  // A centre's packages are found through the state of the seller who brings them.
  const [sellers, setSellers] = useState<Seller[] | null>(null);
  useEffect(() => {
    let active = true;
    fetchAdminSellers()
      .then((list) => active && setSellers(list))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const orders = useAdminStore((s) => s.orders);
  const ordersLoaded = useAdminStore((s) => s.ordersLoaded);
  const stateId = officer?.state;
  const centre = useMemo(() => {
    if (!sellers || !ordersLoaded || !stateId) return null;
    const here = new Set(sellers.filter((s) => s.state === stateId).map((s) => s.id));
    return {
      expected: buildOutstandingByState(orders, sellers).get(stateId)?.length ?? 0,
      toConfirm: buildAwaitingByState(orders, sellers).get(stateId)?.length ?? 0,
      toSend: orders.reduce(
        (sum, o) => sum + (o.sellerIds ?? []).filter((id) => here.has(id) && isWaitingForBucket(o, id) && !o.handovers?.[id]).length,
        0,
      ),
    };
  }, [orders, ordersLoaded, sellers, stateId]);

  if (!officer) return <ProfileFallback loading={loading} loadError={loadError} back={BACK} what="officer" />;

  const { name } = officer;
  const state = stateName(officer.state) || officer.state;

  const decide = (next: "approved" | "rejected") =>
    run(
      next,
      async () => {
        await setOfficerStatusAdmin(officerId, next);
        setOfficer((current) => current && { ...current, status: next });
        refreshApplicationCounts();
      },
      next === "approved" ? `Officer approved. They can run the ${state} centre now.` : "Application rejected.",
    );

  async function remove() {
    if (!window.confirm(`Delete ${name}? Their officer access is removed. This cannot be undone.`)) return;
    if (await run("delete", () => deleteOfficerAdmin(officerId))) {
      refreshApplicationCounts();
      router.replace(BACK.href);
    }
  }

  return (
    <div className="space-y-5">
      <ProfileHeader
        back={BACK}
        name={name}
        status={officer.status}
        meta={["Collection officer", `${state} centre`, formatDate(officer.createdAt) && `Applied ${formatDate(officer.createdAt)}`]}
        phone={officer.phone ?? officer.whatsappNumber}
        whatsApp={officer.whatsappNumber}
        email={officer.email}
      />

      {officer.status === "pending" && (
        <DecisionCard
          text={`Check their identity, then decide. Approving lets them run the ${state} centre.`}
          busy={busy}
          onApprove={() => decide("approved")}
          onReject={() => decide("rejected")}
        />
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card title="Officer details">
            <DetailList>
              <Detail label="Full name" value={name} />
              <Detail label="Centre" value={state} />
              <Detail label="Phone" value={officer.phone} />
              <Detail label="WhatsApp" value={officer.whatsappNumber} />
              <Detail label="Email" value={officer.email} wide />
              <Detail label="Applied" value={formatDate(officer.createdAt)} />
            </DetailList>
          </Card>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-sans text-base font-bold text-[#111111]">{state} centre now</h2>
                <p className="text-sm text-[#6E6A63]">Everything at this centre, not only this officer&apos;s work.</p>
              </div>
              <Link href={adminPath(`/collection/${encodeURIComponent(officer.state)}`)} className={secondaryButton}>
                <Building2 className="h-4 w-4" aria-hidden />
                Open centre
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Metric label="Still expected" value={centre?.expected ?? "—"} hint="Sellers to bring in" icon={Clock} />
              <Metric label="To confirm" value={centre?.toConfirm ?? "—"} hint="Brought to the centre" icon={PackageCheck} attention={!!centre?.toConfirm} />
              <div className="col-span-2 sm:col-span-1">
                <Metric label="To send out" value={centre?.toSend ?? "—"} hint="Waiting for delivery day" icon={Truck} />
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <IdentityCard selfie={officer.selfie} />
          <AccountCard
            deleteText="Deleting removes this officer and their access to the centre. This cannot be undone."
            deleting={busy === "delete"}
            disabled={busy !== null}
            onDelete={remove}
          />
        </div>
      </div>

      <Toast error={error} notice={notice} onClose={closeMessage} />
    </div>
  );
}
