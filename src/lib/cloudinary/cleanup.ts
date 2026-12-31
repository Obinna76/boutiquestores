import "server-only";
import { v2 as cloudinary } from "cloudinary";
import type { CollectionReference, Firestore } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { getIntegrationReadiness } from "@/lib/utils/env";

/** Only the shop's own folders are ever cleaned. */
export const SHOP_FOLDER = "ogobest/";
export const UNUSED_DAYS = 15;
/** More than this at once is more likely a mistake than a clean-up, so nothing is deleted. */
export const MAX_DELETES = 50;
const DAY_MS = 24 * 60 * 60 * 1000;
const COLLECTION = "imageCleanup";
const HISTORY = 200;

export interface StoredImage {
  id: string;
  /** "upload" is public. "authenticated" is private, such as selfies. */
  type: "upload" | "authenticated";
  createdAt: string;
}

/** The picture store. Tests use a pretend one. */
export interface ImageStore {
  account: string;
  list(prefix: string): Promise<StoredImage[]>;
  /** Deletes the pictures and returns the ids that are gone. */
  remove(images: StoredImage[]): Promise<string[]>;
}

interface CleanupState {
  account: string;
  deleting: boolean;
  /** When each picture was first seen unused. */
  unused: { id: string; since: string }[];
  deleted: { id: string; at: string }[];
  checkedAt: string;
}

export interface CleanupReport {
  deleting: boolean;
  total: number;
  unused: (StoredImage & { since: string; due: boolean })[];
  deleted: string[];
}

export function cloudinaryImages(): ImageStore {
  const account = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";
  cloudinary.config({
    cloud_name: account,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return {
    account,
    async list(prefix) {
      const found: StoredImage[] = [];
      for (const type of ["upload", "authenticated"] as const) {
        let next: string | undefined;
        do {
          const page = await cloudinary.api.resources({ resource_type: "image", type, prefix, max_results: 500, next_cursor: next });
          for (const file of page.resources) found.push({ id: file.public_id, type, createdAt: file.created_at });
          next = page.next_cursor;
        } while (next);
      }
      return found;
    },
    async remove(images) {
      const gone: string[] = [];
      for (const type of ["upload", "authenticated"] as const) {
        const ids = images.filter((image) => image.type === type).map((image) => image.id);
        for (let i = 0; i < ids.length; i += 100) {
          const result = await cloudinary.api.delete_resources(ids.slice(i, i + 100), { resource_type: "image", type, invalidate: true });
          gone.push(...Object.entries(result.deleted as Record<string, string>).filter(([, answer]) => answer === "deleted").map(([id]) => id));
        }
      }
      return gone;
    },
  };
}

/**
 * The pictures mentioned anywhere in the database. Every record is searched, whatever the field is called,
 * so a picture field added later is protected too. Any failed read throws, and nothing is deleted.
 */
async function findUsed(db: Firestore, images: StoredImage[]): Promise<Set<string>> {
  // Links can hold the name with special characters encoded.
  const waiting = new Map(images.map((image) => [image.id, [image.id, encodeURI(image.id)]]));
  const used = new Set<string>();
  let products = 0;

  async function search(collection: CollectionReference): Promise<void> {
    // The clean-up's own record lists unused pictures, which must not count as using them.
    if (collection.id === COLLECTION) return;
    const { docs } = await collection.get();
    if (collection.id === "products") products += docs.length;
    for (const doc of docs) {
      const text = JSON.stringify(doc.data());
      for (const [id, names] of waiting) {
        if (names.some((name) => text.includes(name))) {
          used.add(id);
          waiting.delete(id);
        }
      }
    }
    for (let i = 0; i < docs.length; i += 25) {
      const inside = await Promise.all(docs.slice(i, i + 25).map((doc) => doc.ref.listCollections()));
      for (const nested of inside.flat()) await search(nested);
    }
  }

  for (const collection of await db.listCollections()) await search(collection);
  if (products === 0 || used.size === 0) {
    throw new Error("No products or no used pictures were found. This may be the wrong database, so no picture was deleted.");
  }
  return used;
}

function stateRef() {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  return { db, ref: db.collection(COLLECTION).doc("state") };
}

/**
 * Finds the pictures nobody uses and, when `save` is set, remembers since when. Pictures unused for 15 days are
 * deleted, but only once deleting is switched on. `maxDeletes` is raised only for a list the owner has approved.
 */
export async function cleanUpImages({
  images = cloudinaryImages(),
  now = Date.now(),
  save = true,
  maxDeletes = MAX_DELETES,
}: { images?: ImageStore; now?: number; save?: boolean; maxDeletes?: number } = {}): Promise<CleanupReport> {
  const { db, ref } = stateRef();
  const state = (await ref.get()).data() as CleanupState | undefined;
  if (state && state.account !== images.account) {
    throw new Error("The picture account is not the one this database was checked with, so no picture was deleted.");
  }

  const files = (await images.list(SHOP_FOLDER)).filter((image) => image.id.startsWith(SHOP_FOLDER));
  const used = await findUsed(db, files);
  const since = new Map(state?.unused.map((entry) => [entry.id, entry.since]));
  const today = new Date(now).toISOString();
  const oldEnough = (time: string) => now - Date.parse(time) >= UNUSED_DAYS * DAY_MS;
  const unused = files
    .filter((image) => !used.has(image.id))
    .map((image) => {
      const first = since.get(image.id) ?? today;
      return { ...image, since: first, due: oldEnough(first) && oldEnough(image.createdAt) };
    });
  const deleting = state?.deleting === true;
  const report: CleanupReport = { deleting, total: files.length, unused, deleted: [] };
  if (!save) return report;

  const record = (deleted: string[]): CleanupState => ({
    account: images.account,
    deleting,
    unused: unused.filter((image) => !deleted.includes(image.id)).map(({ id, since: first }) => ({ id, since: first })),
    deleted: [...(state?.deleted ?? []), ...deleted.map((id) => ({ id, at: today }))].slice(-HISTORY),
    checkedAt: today,
  });
  // Saved before deleting, so the dates are kept even when the clean-up stops below.
  await ref.set(record([]));

  const due = unused.filter((image) => image.due);
  if (!deleting || due.length === 0) return report;
  if (due.length > maxDeletes) {
    throw new Error(`${due.length} pictures are ready to delete, more than the limit of ${maxDeletes}. None were deleted. Please check the list.`);
  }
  // Checked once more, in case one was used again while this was running.
  const usedNow = await findUsed(db, files);
  report.deleted = await images.remove(due.filter((image) => !usedNow.has(image.id)));
  await ref.set(record(report.deleted));
  return report;
}

/** Switches automatic deleting on or off. The first check must have been done already. */
export async function setImageDeleting(deleting: boolean): Promise<void> {
  await stateRef().ref.update({ deleting });
}

/** Part of the daily job. Works on Sundays only, because it reads the whole database. */
export async function weeklyImageCleanup(now = Date.now(), images?: ImageStore): Promise<number> {
  if (new Date(now).getUTCDay() !== 0) return 0;
  if (!images && !getIntegrationReadiness().cloudinary) return 0;
  return (await cleanUpImages({ images, now })).deleted.length;
}
