"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { signInWithCustomToken, signOut } from "firebase/auth";
import { Store } from "lucide-react";
import { MessagePanel, WorkspaceSkeleton, primaryButton } from "@/components/partner/workspace";
import { getClientAuth } from "@/lib/firebase/client";
import { STORE_SELLER_ID } from "@/lib/sellers/store-seller";

const DASHBOARD = "/sell/dashboard";

/** Kept outside the page, because the workspace frame starts over when the account changes. */
let entering: Promise<void> | null = null;

async function enter(token: string): Promise<void> {
  const auth = getClientAuth();
  const { user } = await signInWithCustomToken(auth, token);
  if (user.uid !== STORE_SELLER_ID) {
    await signOut(auth);
    throw new Error("This link is not for the store's shop.");
  }
}

/** Where the admin's "My shop" button lands: signs in to the store's seller account with the token after "#". */
export function StoreSellerEntry() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (token) {
      // Removed at once, so it is not left in the address bar or the history.
      window.history.replaceState(null, "", window.location.pathname);
      entering = enter(token);
    }
    if (!entering) {
      router.replace(DASHBOARD);
      return;
    }
    entering.then(() => router.replace(DASHBOARD)).catch(() => setFailed(true));
  }, [router]);

  if (!failed) return <WorkspaceSkeleton label="Opening your shop" />;
  return (
    <MessagePanel icon={Store} title="Could not open the shop" text="The sign-in link has expired. Go back to admin and tap My shop again.">
      <Link href={DASHBOARD} className={primaryButton}>
        Go to the seller page
      </Link>
    </MessagePanel>
  );
}
