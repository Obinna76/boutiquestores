import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { InviteLanding } from "@/components/referrals/InviteLanding";
import { SellerShopPage, shopMetadata } from "@/components/sellers/ShopPage";
import { STORE_INFO } from "@/lib/constants/store";
import { parseReferralCode } from "@/lib/referrals/model";
import { findCodeOwner } from "@/lib/referrals/referrals";
import { listApprovedShops } from "@/lib/sellers/shops";

// Shops change as sellers join, and a referral code can be created at any time, so nothing here is cached statically.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ name: string }> };

/** The approved shop with this link name, or undefined. */
const findShop = cache(async (name: string) => (await listApprovedShops()).find((shop) => shop.slug === name));

const findInvite = cache(async (segment: string) => {
  const code = parseReferralCode(segment);
  const owner = code ? await findCodeOwner(code) : null;
  return code && owner ? { code, firstName: owner.firstName } : null;
});

/**
 * One address for two things: a seller's shop, such as /ada-boutique, or a customer's referral link, such as /ADA7K2M.
 * A shop name is checked first. Any other unknown address is a normal 404.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await params;
  const shop = await findShop(name);
  if (shop) return shopMetadata(shop);
  const invite = await findInvite(name);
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

export default async function NamePage({ params }: Props) {
  const { name } = await params;
  const shop = await findShop(name);
  if (shop) return <SellerShopPage shop={shop} />;
  const invite = await findInvite(name);
  if (!invite) notFound();
  return <InviteLanding code={invite.code} firstName={invite.firstName} />;
}
