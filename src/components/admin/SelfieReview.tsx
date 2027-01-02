"use client";

import { useEffect, useState } from "react";
import { getClientAuth } from "@/lib/firebase/client";
import { SELFIE_CHALLENGE_LABELS, type SelfieRecord } from "@/lib/business/selfie-schema";

/** An applicant's live selfie frames, through short-lived signed links. The admin's by default; sellers pass their own. */
export function SelfieReview({ selfie, endpoint = "/api/admin/selfie-urls" }: { selfie?: SelfieRecord; endpoint?: string }) {
  const [urls, setUrls] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selfie) return;
    let active = true;
    (async () => {
      const user = getClientAuth().currentUser;
      if (!user) throw new Error("Please log in first.");
      const token = await user.getIdToken();
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ publicIds: selfie.frames }),
      });
      const data = (await response.json().catch(() => ({}))) as { urls?: string[]; error?: string };
      if (!response.ok || !data.urls) throw new Error(data.error ?? "Could not load the selfie.");
      if (active) setUrls(data.urls);
    })().catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : "Could not load the selfie.");
    });
    return () => {
      active = false;
    };
  }, [selfie, endpoint]);

  if (!selfie) return <p className="text-sm text-red-700">No live selfie on file.</p>;
  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!urls) return <p className="text-sm text-[#6E6A63]">Loading selfie…</p>;

  const labels = ["Starting face", ...selfie.challenges.map((c) => SELFIE_CHALLENGE_LABELS[c])];
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-[#111111]">Live selfie</p>
      <div className="grid grid-cols-3 gap-2">
        {urls.map((url, i) => (
          <figure key={url} className="space-y-1">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed, private admin-only link */}
            <img src={url} alt={labels[i] ?? "Selfie frame"} className="aspect-[3/4] w-full rounded-lg object-cover" />
            <figcaption className="text-xs text-[#6E6A63]">{labels[i]}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
