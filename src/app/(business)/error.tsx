"use client";

import { ErrorScreen } from "@/components/layout/ErrorScreen";

/** Keeps business users in the business area. */
export default function Error(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen {...props} homeHref="/business" />;
}
