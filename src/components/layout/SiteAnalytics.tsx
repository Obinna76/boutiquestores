"use client";

import { Analytics, type BeforeSend } from "@vercel/analytics/next";
import { analyticsUrl } from "@/lib/analytics/redact-url";

const beforeSend: BeforeSend = (event) => {
  const url = analyticsUrl(event.url);
  return url ? { ...event, url } : null;
};

/** Counts visitors and page views in Vercel Web Analytics, without order codes or other private details. Not used in admin. */
export function SiteAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
