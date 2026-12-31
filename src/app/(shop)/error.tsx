"use client";

import { ErrorScreen } from "@/components/layout/ErrorScreen";

/** The shop navigation and footer stay in place around this. */
export default function Error(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen {...props} />;
}
