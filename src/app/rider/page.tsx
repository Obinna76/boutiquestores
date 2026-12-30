import { redirect } from "next/navigation";

/** The rider workspace moved to /ride. Old links still work. */
export default function LegacyRiderPage() {
  redirect("/ride");
}
