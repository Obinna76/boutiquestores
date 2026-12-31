"use client";

import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { MessagePanel, primaryButton } from "@/components/partner/workspace";

export function BusinessNotFoundPanel() {
  return (
    <MessagePanel icon={FileQuestion} title="Page not found" text="This business page has moved or does not exist.">
      <Link href="/business" className={primaryButton}>
        Business home
      </Link>
    </MessagePanel>
  );
}
