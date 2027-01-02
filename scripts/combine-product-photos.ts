/**
 * Leaves each product that has several photos with one picture. Plain photos are joined. Photos listed as already
 * mixed (`--mixed <file>`, JSON of { productId: [photo positions, from 0] }) are not joined: each gets its own
 * product, a hidden copy to check before showing. Run with:
 *   npm run combine:photos                          lists the products and changes nothing
 *   npm run combine:photos -- --preview <folder>    also saves the combined pictures to <folder>, to look at
 *   npm run combine:photos -- --apply <folder>      backs up to <folder>, then changes the products
 * Add `--mixed <file>` to any of these.
 *
 * The old photos are not deleted here. The weekly clean-up removes pictures nothing has used for 15 days.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";
import { getAdminDb } from "../src/lib/firebase/admin";
import { COLLAGE_HEIGHT, COLLAGE_QUALITY, COLLAGE_WIDTH, collageTiles, groupPhotos } from "../src/lib/products/collage";
import type { ProductImage, ProductVariant } from "../src/types/store";

async function download(url: string): Promise<Buffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not download ${url} (${response.status}).`);
  return Buffer.from(await response.arrayBuffer());
}

/** The same picture the product form makes. */
async function combine(photos: Buffer[]): Promise<Buffer> {
  const tiles = collageTiles(photos.length);
  const layers = await Promise.all(
    photos.map(async (photo, index) => {
      const { x, y, width, height } = tiles[index];
      const input = await sharp(photo).rotate().resize(width, height, { fit: "cover", position: "centre" }).toBuffer();
      return { input, left: x, top: y };
    }),
  );
  return sharp({ create: { width: COLLAGE_WIDTH, height: COLLAGE_HEIGHT, channels: 3, background: "#FFFFFF" } })
    .composite(layers)
    .jpeg({ quality: Math.round(COLLAGE_QUALITY * 100) })
    .toBuffer();
}

/** A mixed photo, put whole on a white 4:5 background. Null when it is already that shape. */
async function fitOnWhite(photo: Buffer): Promise<Buffer | null> {
  const upright = await sharp(photo).rotate().toBuffer({ resolveWithObject: true });
  const wanted = COLLAGE_WIDTH / COLLAGE_HEIGHT;
  if (Math.abs(upright.info.width / upright.info.height - wanted) < wanted * 0.05) return null;
  return sharp(upright.data)
    .resize(COLLAGE_WIDTH, COLLAGE_HEIGHT, { fit: "contain", background: "#FFFFFF" })
    .flatten({ background: "#FFFFFF" })
    .jpeg({ quality: Math.round(COLLAGE_QUALITY * 100) })
    .toBuffer();
}

/** Kept in the same Cloudinary folder, which the product rules and the clean-up expect. */
async function upload(picture: Buffer, like: ProductImage, alt: string): Promise<ProductImage> {
  const uploaded = await cloudinary.uploader.upload(`data:image/jpeg;base64,${picture.toString("base64")}`, {
    folder: like.publicId.split("/").slice(0, -1).join("/"),
  });
  return { publicId: uploaded.public_id, url: uploaded.secure_url, alt, width: uploaded.width, height: uploaded.height };
}

const withoutPhotoChoice = (variants: ProductVariant[]) =>
  variants.map((variant) => {
    const copy = { ...variant };
    delete copy.imageIndex;
    return copy;
  });

async function main() {
  loadEnvConfig(process.cwd(), true);
  const args = process.argv.slice(2);
  const at = args.indexOf("--mixed");
  let mixedList: Record<string, number[]> = {};
  if (at !== -1) {
    mixedList = JSON.parse(readFileSync(args[at + 1], "utf8")) as Record<string, number[]>;
    args.splice(at, 2);
  }
  const [flag, folder] = args;
  const apply = flag === "--apply";
  const preview = flag === "--preview";
  if (flag && !apply && !preview) throw new Error(`Unknown option ${flag}.`);
  if ((apply || preview) && !folder) throw new Error(`Give a folder: npm run combine:photos -- ${flag} <folder>`);
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  cloudinary.config({
    cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  console.log(`Database: ${process.env.FIREBASE_PROJECT_ID}`);

  const all = await db.collection("products").get();
  const several = all.docs.filter((doc) => ((doc.data().images as ProductImage[] | undefined)?.length ?? 0) > 1);
  const cloud = (image: ProductImage) => image.url.includes("res.cloudinary.com");
  const ready = several.filter((doc) => {
    const images = doc.data().images as ProductImage[];
    return images.length <= 6 && images.every(cloud);
  });
  /** The photos of each product it becomes: the first stays on the product, the rest are new ones. */
  const itemsOf = (id: string, images: ProductImage[]) => {
    const mixed = images.map((_, i) => mixedList[id]?.includes(i) ?? false);
    const groups = groupPhotos(mixed);
    // Plain photos stay on the original product.
    const plain = groups.findIndex((group) => !mixed[group[0]]);
    if (plain > 0) groups.unshift(...groups.splice(plain, 1));
    return groups.map((group) => ({ group, mixed: mixed[group[0]] }));
  };
  const photos = ready.reduce((sum, doc) => sum + (doc.data().images as ProductImage[]).length, 0);
  const items = ready.reduce((sum, doc) => sum + itemsOf(doc.id, doc.data().images as ProductImage[]).length, 0);
  console.log(`${all.size} products, ${ready.length} to change: ${photos} photos become ${items} products (${items - ready.length} new, hidden).`);
  for (const doc of several) {
    const images = doc.data().images as ProductImage[];
    const plan = ready.includes(doc)
      ? itemsOf(doc.id, images).map((item) => `[${item.group.map((i) => i + 1).join("+")}${item.mixed ? " mixed" : ""}]`).join(" ")
      : "SKIP";
    console.log(`  ${images.length} photos -> ${plan}  ${doc.data().name} [${doc.id}]`);
  }
  const cleanup = (await db.collection("imageCleanup").doc("state").get()).data();
  console.log(`Automatic deleting of unused pictures is ${cleanup?.deleting === true ? "ON" : "OFF"}.`);
  if ((!apply && !preview) || ready.length === 0) return;

  mkdirSync(folder, { recursive: true });
  if (apply) {
    const records = path.join(folder, `products-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
    writeFileSync(records, JSON.stringify(ready.map((doc) => ({ id: doc.id, ...doc.data() })), null, 2), { flag: "wx" });
    console.log(`\nProduct records saved to ${records}`);
  }

  for (const doc of ready) {
    const data = doc.data();
    const images = data.images as ProductImage[];
    const originals = await Promise.all(images.map((image) => download(image.url)));
    const plan = itemsOf(doc.id, images);
    const made = await Promise.all(
      plan.map(async ({ group, mixed }) => {
        if (group.length > 1) return combine(group.map((i) => originals[i]));
        return mixed ? fitOnWhite(originals[group[0]]) : null;
      }),
    );
    if (preview) {
      made.forEach((picture, n) => writeFileSync(path.join(folder, `${doc.id}-item${n + 1}.jpg`), picture ?? originals[plan[n].group[0]]));
      continue;
    }
    const kept = path.join(folder, doc.id);
    mkdirSync(kept, { recursive: true });
    originals.forEach((photo, index) => writeFileSync(path.join(kept, `${index + 1}${path.extname(new URL(images[index].url).pathname) || ".jpg"}`), photo));

    // A photo that needs no change keeps its stored picture.
    const pictures: ProductImage[] = [];
    for (const [n, picture] of made.entries()) {
      const source = images[plan[n].group[0]];
      pictures.push(picture ? await upload(picture, source, String(data.name ?? "")) : source);
    }
    const changed = await db.runTransaction(async (tx) => {
      // Read again, so a sale or an edit made while this was running is kept.
      const current = (await tx.get(doc.ref)).data();
      if (!current || JSON.stringify(current.images) !== JSON.stringify(images)) return false;
      const now = new Date().toISOString();
      const variants = withoutPhotoChoice(current.variants as ProductVariant[]);
      pictures.slice(1).forEach((picture, index) => {
        const n = index + 2;
        const id = `${doc.id}-${n}`;
        const copy: Record<string, unknown> = {
          ...current,
          id,
          slug: `${current.slug}-${n}`,
          images: [picture],
          variants: variants.map((variant) => ({ ...variant, sku: `${variant.sku}-${n}` })),
          // Hidden until its colours and stock are checked, so the same pieces are not sold twice.
          isPublished: false,
          likeBoost: 0,
          likeCount: 0,
          updatedAt: now,
        };
        delete copy.onGoogle;
        tx.create(db.collection("products").doc(id), copy);
      });
      tx.update(doc.ref, { images: [pictures[0]], variants, updatedAt: now });
      return true;
    });
    console.log(changed ? `Updated ${doc.id}` : `Left ${doc.id}: its photos changed while this ran. Run again.`);
  }
  if (preview) console.log(`\nPreviews saved to ${folder}. Nothing was changed.`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
