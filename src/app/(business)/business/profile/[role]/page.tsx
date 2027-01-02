import { notFound, redirect } from "next/navigation";

/** Profiles moved into each workspace. Old links keep working. */
const PROFILE_PATHS: Record<string, string> = {
  rider: "/ride/settings",
  seller: "/sell/settings",
  collection: "/collect/settings",
};

export default async function PartnerProfileRoute({ params }: { params: Promise<{ role: string }> }) {
  const { role } = await params;
  if (!Object.hasOwn(PROFILE_PATHS, role)) notFound();
  redirect(PROFILE_PATHS[role]);
}
