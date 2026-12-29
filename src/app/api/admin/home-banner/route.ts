import { revalidatePath, updateTag } from "next/cache";
import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { homeBannerSchema } from "@/lib/home-banner/schema";
import { BANNER_CACHE_TAG, readBannerImages, saveBannerImages } from "@/lib/home-banner/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  try {
    return NextResponse.json({ images: await readBannerImages() });
  } catch (error) {
    console.error("[home-banner]", error);
    return NextResponse.json({ error: "Could not load the pictures. Try again." }, { status: 500 });
  }
}

/** Saves the banner pictures and refreshes the landing page, so the next visitor sees them. */
export async function PUT(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = homeBannerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the pictures." }, { status: 400 });
  }
  try {
    await saveBannerImages(parsed.data.images);
    updateTag(BANNER_CACHE_TAG);
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[home-banner]", error);
    return NextResponse.json({ error: "Could not save the pictures. Try again." }, { status: 500 });
  }
}
