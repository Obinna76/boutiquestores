"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { fetchMyShopSlug } from "@/lib/sellers/client";
import { Card, primaryButton, secondaryButton } from "@/components/partner/workspace";
import { Skeleton } from "@/components/ui/motion";
import { WhatsAppIcon } from "@/components/ui/WhatsAppLink";

/**
 * The seller's public shop link with copy and WhatsApp share actions.
 * Shows the link only once the shop is live; the link is built from the page's own origin.
 */
export function ShopLinkShare() {
  const [slug, setSlug] = useState<string | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchMyShopSlug()
      .then((value) => active && setSlug(value))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);

  return (
    <Card title="Your shop link">
      {failed ? (
        <p className="text-sm text-[#6E6A63]">Your link did not load. Refresh the page to try again.</p>
      ) : slug === undefined ? (
        <Skeleton className="h-24 w-full" />
      ) : slug === null ? (
        <p className="text-sm text-[#6E6A63]">Your link appears here once your shop is approved and live.</p>
      ) : (
        <ShareBody link={`${window.location.origin}/${slug}`} />
      )}
    </Card>
  );
}

function ShareBody({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const message = `Shop with me on 9ja Boutique Stores: ${link}`;

  async function copyLink() {
    setFailed(false);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="space-y-3">
      <a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 items-center gap-2 rounded-xl bg-[#F7F5F2] px-3 text-sm font-medium text-[#111111] hover:bg-[#EFFAF5] focus-visible:outline-2 focus-visible:outline-brand"
      >
        <span className="min-w-0 flex-1 truncate">{link.replace(/^https?:\/\//, "")}</span>
        <ExternalLink className="h-4 w-4 shrink-0 text-[#6E6A63]" aria-hidden />
        <span className="sr-only">Open your shop in a new tab</span>
      </a>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => void copyLink()} className={`${secondaryButton} px-3`}>
          {copied ? <Check className="h-4 w-4 text-[#0F7A56]" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className={`${primaryButton} px-3`}>
          <WhatsAppIcon className="h-4 w-4" />
          WhatsApp
        </a>
      </div>
      {failed && (
        <p role="alert" className="text-sm text-rose-800">
          Could not copy. Press and hold the link to copy it.
        </p>
      )}
    </div>
  );
}
