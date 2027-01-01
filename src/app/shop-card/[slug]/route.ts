import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/constants/site";
import { drawShopCard } from "@/lib/sellers/share-card-image";
import { listApprovedShops } from "@/lib/sellers/shops";

/** The link preview image for one shop. The name comes from our records, never from the address, so cards cannot be faked. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = (await listApprovedShops()).find((item) => item.slug === slug);
  if (!shop) return new NextResponse("Not found", { status: 404 });
  try {
    const image = await drawShopCard(shop.name);
    return new NextResponse(new Uint8Array(image), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600, s-maxage=604800" },
    });
  } catch (error) {
    console.error("Could not draw the shop card", error);
    return NextResponse.redirect(`${SITE_URL}/images/share/home-1200x630.jpg`, { status: 307, headers: { "Cache-Control": "no-store" } });
  }
}
