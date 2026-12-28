"use client";

import { adminRequest } from "@/lib/promotions/client";

export async function fetchBannerImages(): Promise<string[]> {
  return (await adminRequest<{ images: string[] }>("/api/admin/home-banner")).images;
}

export async function updateBannerImages(images: string[]): Promise<void> {
  await adminRequest("/api/admin/home-banner", { method: "PUT", body: { images } });
}
