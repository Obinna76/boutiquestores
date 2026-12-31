"use client";

import type { RecordCache } from "@/lib/data/record-sync";

/**
 * The admin's copy of the orders and products, kept in this browser so a reload does not read them all again.
 * Orders hold customer names, phones and addresses, so a copy belongs to one admin account and is wiped on sign-out.
 */
const KINDS = ["orders", "products"] as const;
type Kind = (typeof KINDS)[number];

const META = "meta";
const DAY_MS = 24 * 60 * 60_000;
/** Older copies are thrown away and loaded again. Likes do not mark a product as changed, so products are renewed daily. */
const MAX_AGE_MS: Record<Kind, number> = { orders: 7 * DAY_MS, products: DAY_MS };

interface Meta {
  uid: string;
  fullLoadAt: number;
  syncedAt: number;
}

const dbName = (kind: Kind) => `ogo-admin-${kind}`;

function open(kind: Kind): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName(kind), 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(kind, { keyPath: "id" });
      request.result.createObjectStore(META);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("The saved copy is in use by another tab."));
  });
}

/** Runs one all-or-nothing step on a saved copy. If it fails, the copy may have a gap, so it is thrown away. */
async function run<R>(
  kind: Kind,
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction, done: (value: R) => void) => void,
): Promise<R | null> {
  try {
    const db = await open(kind);
    try {
      return await new Promise<R | null>((resolve, reject) => {
        const tx = db.transaction([kind, META], mode);
        let result: R | null = null;
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
        work(tx, (value) => {
          result = value;
        });
      });
    } finally {
      db.close();
    }
  } catch (error) {
    console.warn(`[admin-sync] Could not use the saved ${kind}.`, error);
    wipe(kind);
    return null;
  }
}

function wipe(kind: Kind): void {
  try {
    indexedDB.deleteDatabase(dbName(kind));
  } catch {
    // Storage is blocked in this browser, so nothing was saved.
  }
}

/** `isSignedIn` stops a load that finishes after sign-out from saving customer details again. */
export function recordCacheFor<T extends { id: string }>(kind: Kind, uid: string, isSignedIn: () => boolean): RecordCache<T> {
  /** Runs `next` only if the saved copy belongs to this admin and is recent. */
  const whenOwned = (tx: IDBTransaction, next: (meta: Meta) => void) => {
    const request = tx.objectStore(META).get("copy");
    request.onsuccess = () => {
      const meta = request.result as Meta | undefined;
      if (meta?.uid === uid && meta.syncedAt > 0 && Date.now() - meta.fullLoadAt < MAX_AGE_MS[kind]) next(meta);
    };
  };

  /** Saves run in the order they were made, so an older list never lands on top of a newer change. */
  let queue: Promise<unknown> = Promise.resolve();
  const save = (work: (tx: IDBTransaction) => void) => {
    const result = queue.then(async () => {
      if (isSignedIn()) await run(kind, "readwrite", work);
    });
    queue = result;
    return result;
  };

  return {
    read: () =>
      run<{ records: T[]; syncedAt: number }>(kind, "readonly", (tx, done) =>
        whenOwned(tx, ({ syncedAt }) => {
          const request = tx.objectStore(kind).getAll();
          request.onsuccess = () => done({ records: request.result as T[], syncedAt });
        }),
      ),
    replace: (records, syncedAt) =>
      save((tx) => {
        const store = tx.objectStore(kind);
        store.clear();
        for (const record of records) store.put(record);
        tx.objectStore(META).put({ uid, fullLoadAt: Date.now(), syncedAt } satisfies Meta, "copy");
      }),
    update: (changed, deletedIds, syncedAt) =>
      save((tx) =>
        whenOwned(tx, (meta) => {
          const store = tx.objectStore(kind);
          for (const record of changed) store.put(record);
          for (const id of deletedIds) store.delete(id);
          tx.objectStore(META).put({ ...meta, syncedAt: Math.max(meta.syncedAt, syncedAt) } satisfies Meta, "copy");
        }),
      ),
  };
}

/** Wipes every saved copy from this browser. */
export function clearSavedCopies(): void {
  KINDS.forEach(wipe);
}
