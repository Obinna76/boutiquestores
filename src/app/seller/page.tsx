import { redirect } from "next/navigation";

/** The seller workspace moved to /sell/dashboard. Old links still work. */
export default function LegacySellerPage() {
  redirect("/sell/dashboard");
}
