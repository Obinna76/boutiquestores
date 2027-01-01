/**
 * Corrects a mistyped email on an account. The password, products, orders and payouts stay the same.
 *   npm run fix:email -- <wrong email> <right email>            shows what would change and changes nothing
 *   npm run fix:email -- <wrong email> <right email> --apply    makes the change
 *   Add --admin when the account is an admin account. Without it, admin accounts are refused.
 */
import { loadEnvConfig } from "@next/env";
import { getAdminAuth, getAdminDb } from "../src/lib/firebase/admin";
import { OFFICERS_COLLECTION } from "../src/lib/officers/officers";
import { RIDERS_COLLECTION } from "../src/lib/riders/riders";
import { SELLERS_COLLECTION } from "../src/lib/sellers/sellers";
import { newEmailProblem } from "../src/lib/validation/email-domain";

async function main() {
  loadEnvConfig(process.cwd(), true);
  const [from, to] = process.argv.slice(2, 4).map((value) => value.trim().toLowerCase());
  const flags = process.argv.slice(4);
  const apply = flags.includes("--apply");
  if (!from || !to) throw new Error("Usage: npm run fix:email -- <wrong email> <right email> [--admin] [--apply]");
  const problem = await newEmailProblem(to);
  if (problem) throw new Error(problem);

  const auth = getAdminAuth();
  const db = getAdminDb();
  if (!auth || !db) throw new Error("Firebase is not configured.");
  console.log(`Database: ${process.env.FIREBASE_PROJECT_ID}`);

  const user = await auth.getUserByEmail(from);
  const taken = await auth.getUserByEmail(to).catch((error: { code?: string }) => {
    if (error.code === "auth/user-not-found") return null;
    throw error;
  });
  if (user.customClaims?.admin === true && !flags.includes("--admin")) throw new Error("This is an admin account. Not changed. Add --admin if you mean to change it.");
  console.log(`Account ${user.uid}, type ${user.customClaims?.accountType ?? "customer"}, signs in with ${user.providerData.map((p) => p.providerId).join(", ")}`);
  console.log(`  sign-in email: ${user.email} -> ${to}`);

  const refs = ["users", SELLERS_COLLECTION, RIDERS_COLLECTION, OFFICERS_COLLECTION].map((name) => db.collection(name).doc(user.uid));
  const docs = (await db.getAll(...refs)).filter((doc) => doc.exists);
  const wrong = docs.filter((doc) => String(doc.get("email") ?? "").trim().toLowerCase() === from);
  for (const doc of docs) {
    const label = [doc.get("businessName"), doc.get("status")].filter(Boolean).join(", ");
    console.log(`  ${doc.ref.parent.id}${label ? ` (${label})` : ""}: ${doc.get("email") || "no email"}${wrong.includes(doc) ? ` -> ${to}` : ", left alone"}`);
  }
  if (taken) throw new Error(`Another account (${taken.uid}, type ${taken.customClaims?.accountType ?? "customer"}) already uses ${to}. Not changed.`);
  if (!apply) {
    console.log("Nothing was changed. Add --apply to make the change.");
    return;
  }

  await auth.updateUser(user.uid, { email: to, emailVerified: false });
  try {
    const batch = db.batch();
    const updatedAt = new Date().toISOString();
    wrong.forEach((doc) => batch.update(doc.ref, { email: to, updatedAt }));
    await batch.commit();
  } catch (error) {
    // Put the sign-in email back, so the account and its records always match.
    await auth.updateUser(user.uid, { email: from, emailVerified: user.emailVerified });
    throw error;
  }
  console.log("Done. The person signs in with the new email and their usual password.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
