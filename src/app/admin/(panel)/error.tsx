"use client";

import { adminPath } from "@/lib/utils/admin-path";
import { ErrorScreen } from "@/components/layout/ErrorScreen";

/** The admin frame stays in place around this. */
export default function Error(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen {...props} homeHref={adminPath()} />;
}
