"use client";

import { LogOut } from "lucide-react";
import { logOut } from "@/lib/firebase/account";

/** The sign out button at the foot of a partner's profile page. */
export function SignOutButton() {
  return (
    <button
      type="button"
      onClick={() => void logOut()}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-rose-50 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
    >
      <LogOut className="h-4 w-4" aria-hidden />
      Sign out
    </button>
  );
}
