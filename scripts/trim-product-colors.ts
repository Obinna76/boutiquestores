/**
 * Cuts products with too many colours down to the first ones. Run with:
 *   npm run trim:colors                       lists what would be removed and changes nothing
 *   npm run trim:colors -- --apply <file>     saves the originals to <file>, then removes the extra colours
 */
import { writeFileSync } from "node:fs";
import { loadEnvConfig } from "@next/env";
import { getAdminDb } from "../src/lib/firebase/admin";
import { MAX_PRODUCT_COLORS, countColors, keepFirstColors } from "../src/lib/products/color-limit";
import type { ProductVariant } from "../src/types/store";

const colorsOf = (variants: ProductVariant[]) => [...new Set(variants.map((v) => v.color))];

async function main() {
  loadEnvConfig(process.cwd(), true);
  const apply = process.argv[2] === "--apply";
  const backup = process.argv[3];
  if (apply && !backup) throw new Error("Give a file for the backup: npm run trim:colors -- --apply <file>");
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  console.log(`Database: ${process.env.FIREBASE_PROJECT_ID}`);

  const all = await db.collection("products").get();
  const over = all.docs.filter((doc) => {
    const variants = doc.data().variants as ProductVariant[] | undefined;
    return Array.isArray(variants) && countColors(variants.map((v) => v.color)) > MAX_PRODUCT_COLORS;
  });
  console.log(`${all.size} products, ${over.length} with more than ${MAX_PRODUCT_COLORS} colours.`);

  for (const doc of over) {
    const data = doc.data();
    const variants = data.variants as ProductVariant[];
    const kept = keepFirstColors(variants);
    const removed = variants.filter((v) => !kept.includes(v));
    console.log(`\n${data.name} [${doc.id}] ${data.sellerId ? `seller ${data.sellerId}` : "own store"}, ${data.isPublished ? "in the shop" : "hidden"}`);
    console.log(`  keep:   ${colorsOf(kept).join(", ")} (${kept.reduce((sum, v) => sum + v.stock, 0)} in stock)`);
    for (const color of colorsOf(removed)) {
      const rows = removed.filter((v) => v.color === color);
      console.log(`  remove: ${color} (${rows.map((v) => `${v.size}: ${v.stock}`).join(", ")})`);
    }
  }
  if (!apply || over.length === 0) return;

  // "wx" refuses to replace an earlier backup.
  writeFileSync(backup, JSON.stringify(over.map((doc) => ({ id: doc.id, ...doc.data() })), null, 2), { flag: "wx" });
  console.log(`\nOriginals saved to ${backup}`);
  for (const doc of over) {
    await db.runTransaction(async (tx) => {
      // Read again, so a sale made since the list was printed is kept.
      const current = (await tx.get(doc.ref)).data();
      if (!current) return;
      tx.update(doc.ref, { variants: keepFirstColors(current.variants as ProductVariant[]), updatedAt: new Date().toISOString() });
    });
    console.log(`Updated ${doc.id}`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
