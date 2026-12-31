import type { Metadata } from "next";
import { STORE_INFO } from "@/lib/constants/store";
import { TrackOrderClient } from "@/components/tracking/TrackOrderClient";

export const metadata: Metadata = {
  title: "Track Order",
  description: `Track your ${STORE_INFO.name} order and delivery in real time.`,
};

export default function TrackOrderPage() {
  return <TrackOrderClient />;
}
