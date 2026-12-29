import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { InviteLanding } from "@/components/referrals/InviteLanding";
import { STORE_INFO } from "@/lib/constants/store";
import { parseReferralCode } from "@/lib/referrals/model";
import { findCodeOwner } from "@/lib/referrals/referrals";

// A code can be created at any time, so a "not found" answer must never be cached.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ code: string }> };

const findInvite = cache(async (segment: string) => {
  const code = parseReferralCode(segment);
  const owner = code ? await findCodeOwner(code) : null;
  return code && owner ? { code, firstName: owner.firstName } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const invite = await findInvite((await params).code);
  if (!invite) return { title: "Page not found" };
  const title = `${invite.firstName} invited you to ${STORE_INFO.name}`;
  const description = "Clothes, shoes, bags and accessories from boutiques across Nigeria, delivered to you.";
  return {
    title: { absolute: title },
    description,
    robots: { index: false },
    openGraph: { type: "website", title, description, images: ["/images/referral-share-1200x630.png"] },
    twitter: { card: "summary_large_image", title, description, images: ["/images/referral-share-1200x630.png"] },
  };
}

/** A customer's referral link, such as /ADA7K2M. Any other unknown address is a normal 404. */
export default async function InvitePage({ params }: Props) {
  const invite = await findInvite((await params).code);
  if (!invite) notFound();
  return <InviteLanding code={invite.code} firstName={invite.firstName} />;
}
