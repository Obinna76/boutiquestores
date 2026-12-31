"use client";

import { useEffect } from "react";
import { useAccountStore } from "@/lib/store/account-store";

/**
 * Keeps the signed-in account loaded. Used by the shop and business areas; admin has its own check.
 * `refuseAdmins`: admin has its own address, so an admin account is signed out here.
 */
export function AccountInit({ refuseAdmins }: { refuseAdmins: boolean }) {
  useEffect(() => useAccountStore.getState().init({ refuseAdmins }), [refuseAdmins]);
  return null;
}
