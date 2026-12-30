"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { Hourglass } from "lucide-react";
import { PartnerHeader } from "@/components/partner/ui";
import { LoadProblem, MessagePanel, WorkspaceSkeleton, secondaryButton } from "@/components/partner/workspace";
import { OfficerApplyForm } from "@/components/collection/OfficerApplyForm";
import { fetchMyOfficer } from "@/lib/officers/client";
import { stateName } from "@/lib/constants/nigeria-states";
import type { CollectionOfficer } from "@/types/store";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";

type Gate = "error" | "checking" | "signed_out" | "officer" | "applicant";

/** /collect: apply to run a state's centre, see the status, or go to your centre. */
export function OfficerPortal() {
  const router = useRouter();
  const [gate, setGate] = useState<Gate>(() => (isFirebaseClientConfigured() ? "checking" : "signed_out"));
  const [officer, setOfficer] = useState<CollectionOfficer | null>(null);

  useEffect(() => {
    if (!isFirebaseClientConfigured()) return;
    return onAuthStateChanged(getClientAuth(), async (user) => {
      if (!user) {
        setGate("signed_out");
        return;
      }
      try {
        const result = await user.getIdTokenResult(true);
        const record = await fetchMyOfficer();
        setOfficer(record);
        if (result.claims.collectionOfficer === true && record?.status === "approved") {
          router.replace(`/collect/${record.state}`);
          setGate("officer");
          return;
        }
        setGate("applicant");
      } catch {
        setGate("error");
      }
    });
  }, [router]);

  if (gate === "checking" || gate === "officer") {
    return <WorkspaceSkeleton label="Opening your collection centre" />;
  }
  if (gate === "error") return <LoadProblem message="We could not check your officer account. Check your connection." />;

  if (gate === "signed_out") {
    return (
      <div className="space-y-6">
        <PartnerHeader eyebrow="Collection officer" title="Run your state's collection centre" subtitle="Log in to open your centre, or join to apply." />
        <BusinessAuthCard as="h2" businessType="collection officer" />
      </div>
    );
  }

  if (!officer) {
    return (
      <div className="space-y-6">
        <PartnerHeader eyebrow="Collection officer" title="Apply to run a collection centre" subtitle="The admin reviews every application. Once approved you can confirm goods and hand buckets to the bus company for your state." />
        <OfficerApplyForm onSubmitted={setOfficer} />
      </div>
    );
  }

  const centre = `${stateName(officer.state)} collection centre.`;
  const [title, text] =
    officer.status === "pending"
      ? ["Application under review", `${centre} We will tell you when you are approved.`]
      : officer.status === "approved"
        ? ["You are approved", "Sign out and sign back in to open your centre."]
        : ["Application not approved", "Contact the store for more information."];

  return (
    <MessagePanel icon={Hourglass} title={title} text={text}>
      <button type="button" onClick={() => isFirebaseClientConfigured() && signOut(getClientAuth())} className={secondaryButton}>
        Sign out
      </button>
    </MessagePanel>
  );
}
