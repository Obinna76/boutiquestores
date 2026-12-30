"use client";

import { ErrorScreen } from "@/components/layout/ErrorScreen";

/** A crash outside the shop, business and admin areas, or in one of their layouts. */
export default function Error(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen {...props} />;
}
