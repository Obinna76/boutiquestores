/**
 * Creates the store's own seller account and gives it the store's products. Safe to run again.
 *   npm run create:store -- <email for new-order emails>            shows what would change and changes nothing
 *   npm run create:store -- <email for new-order emails> --apply    makes the change
 *   --state=enugu    where the store's shop is based. Lagos (head office) when left out.
 *   --move-states    also move products from other states to the shop's state.
 * The account gets no password: the admin enters it with the "My shop" button in admin.
 * Run it only after the code that knows about this account is live.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { HEAD_OFFICE_STATE_ID, isNigerianStateId, stateName } from "../src/lib/constants/nigeria-states";
import { STORE_INFO } from "../src/lib/constants/store";
import { STORE_SETTINGS_COLLECTION, STORE_SETTINGS_DOC_ID } from "../src/lib/constants/store-status";
import { getAdminAuth, getAdminDb } from "../src/lib/firebase/admin";
import { ACCOUNT_TYPE_CLAIM, ACCOUNT_TYPE_PARTNER } from "../src/lib/partner/account-type";
import { SELLERS_COLLECTION } from "../src/lib/sellers/sellers";
import { STORE_SELLER_ID, STORE_SELLER_NAME } from "../src/lib/sellers/store-seller";
import type { Product, Seller } from "../src/types/store";

async function main() {
  loadEnvConfig(process.cwd(), true);
  const email = process.argv[2]?.trim().toLowerCase();
  const apply = process.argv.includes("--apply");
  if (!email?.includes("@")) throw new Error("Usage: npm run create:store -- <email for new-order emails> [--apply]");

  const auth = getAdminAuth();
  const db = getAdminDb();
  if (!auth || !db) throw new Error("Firebase is not configured.");
  console.log(`Database: ${process.env.FIREBASE_PROJECT_ID}`);

  const ref = db.collection(SELLERS_COLLECTION).doc(STORE_SELLER_ID);
  const existing = (await ref.get()).data() as Omit<Seller, "id"> | undefined;
  const all = await db.collection("products").get();
  const own = all.docs.filter((doc) => !doc.get("sellerId"));
  const asked = process.argv.find((arg) => arg.startsWith("--state="))?.slice("--state=".length);
  if (asked && !isNigerianStateId(asked)) throw new Error(`"${asked}" is not a state.`);
  const state = existing?.state ?? asked ?? HEAD_OFFICE_STATE_ID;

  console.log(`${STORE_SELLER_NAME}: ${existing ? "already has a seller account" : `will be created in ${stateName(state)}, new-order emails to ${email}`}`);
  console.log(`${own.length} products will move to it:`);
  for (const doc of own) {
    const p = doc.data() as Product;
    console.log(`  ${p.name} | ${p.state ? stateName(p.state) : "no state"} | ${p.isPublished ? "shown" : "hidden"}`);
  }

  // The state decides delivery fees and which centre handles the goods, so it is never changed without asking.
  const elsewhere = own.filter((doc) => doc.get("state") && doc.get("state") !== state);
  if (elsewhere.length > 0 && !process.argv.includes("--move-states")) {
    console.log(`\n${elsewhere.length} of these are not in ${stateName(state)}. Add --move-states to move them there too.`);
    if (apply) throw new Error("Nothing was changed.");
  }

  const photo = own.find((doc) => doc.get("isPublished") && doc.get("images")?.[0])?.get("images")[0] ?? own.find((doc) => doc.get("images")?.[0])?.get("images")[0];
  if (!existing && !photo) throw new Error("No product photo to use as the shop photo. Add a product first.");
  if (!apply) {
    console.log("\nNothing was changed. Add --apply to make the change.");
    return;
  }

  const user = await auth.getUser(STORE_SELLER_ID).catch((error: { code?: string }) => {
    if (error.code === "auth/user-not-found") return null;
    throw error;
  });
  if (!user) await auth.createUser({ uid: STORE_SELLER_ID, displayName: STORE_SELLER_NAME });
  await auth.setCustomUserClaims(STORE_SELLER_ID, { [ACCOUNT_TYPE_CLAIM]: ACCOUNT_TYPE_PARTNER });

  const now = new Date().toISOString();
  if (!existing) {
    const discount = (await db.collection(STORE_SETTINGS_COLLECTION).doc(STORE_SETTINGS_DOC_ID).get()).get("discount") as Seller["discount"];
    const phone = STORE_INFO.phoneHref.replace("tel:+234", "0");
    const seller: Omit<Seller, "id"> = {
      email,
      businessName: STORE_SELLER_NAME,
      businessAddress: state === "enugu" ? "Ogbete Main Market, Enugu" : STORE_INFO.address.full,
      state,
      phone,
      whatsappNumber: STORE_INFO.whatsappNumber,
      shopFrontImage: { ...photo, alt: `${STORE_SELLER_NAME} shop front` },
      status: "approved",
      commissionPercent: 0,
      ...(discount ? { discount } : {}),
      createdAt: now,
      updatedAt: now,
    };
    await ref.create(seller);
  }

  if (own.length > 0) {
    const folder = path.join(homedir(), "ogobestboutique-backups");
    mkdirSync(folder, { recursive: true });
    const backup = path.join(folder, `store-products-${now.replace(/[:.]/g, "-")}.json`);
    writeFileSync(backup, JSON.stringify(own.map((doc) => ({ docId: doc.id, ...doc.data() })), null, 2));
    console.log(`\nOriginal products saved to ${backup}`);
    for (let i = 0; i < own.length; i += 450) {
      const batch = db.batch();
      own.slice(i, i + 450).forEach((doc) => batch.update(doc.ref, { sellerId: STORE_SELLER_ID, reviewStatus: "approved", state, updatedAt: now }));
      await batch.commit();
    }
  }
  console.log("Done. Open it with the My shop button in admin.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
