import { mergeById, sinceNewest } from "@/lib/data/changed-since";

export interface SyncedRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
}

/** What a live listener reports. */
export interface RecordChanges<T> {
  changed: T[];
  deletedIds: string[];
  /** True once everything saved so far has arrived from the server. */
  upToDate: boolean;
}

/** Where the records come from: the database. */
export interface RecordSource<T> {
  /** Runs once before anything is read, to make `now` correct. */
  prepare: () => Promise<void>;
  now: () => number;
  loadAll: () => Promise<T[]>;
  /** Live updates for records changed at or after `since`. */
  listen: (since: string, onChanges: (changes: RecordChanges<T>) => void, onError: (error: Error) => void) => () => void;
  /** How many records exist. Far cheaper than reading them. */
  count: () => Promise<number>;
}

/** The copy of the records kept in the browser. It never throws: with no copy, everything is loaded. */
export interface RecordCache<T> {
  /** Null when there is no complete, recent copy. `syncedAt` is when it was last brought up to date. */
  read: () => Promise<{ records: T[]; syncedAt: number } | null>;
  replace: (records: T[], syncedAt: number) => Promise<void>;
  update: (changed: T[], deletedIds: string[], syncedAt: number) => Promise<void>;
}

export interface RecordSync<T> {
  stop: () => void;
  /** Takes deleted records off the list. */
  remove: (ids: string[]) => void;
  /** Puts a record read from the server on the list. */
  put: (record: T) => void;
  /** Shows a change before it is saved. It is not kept in the saved copy. */
  preview: (record: T) => void;
  /** Checks for records deleted somewhere else. */
  checkDeleted: () => Promise<void>;
}

/**
 * Keeps every record on screen without reading them all each time: starts from the saved copy,
 * then listens only for records changed since. Deleted records leave no change behind, so the number of
 * records is compared, and everything is loaded again if it does not match.
 */
export function syncRecords<T extends SyncedRecord>({
  source,
  cache,
  onChange,
  onError,
  showSavedFirst,
  recheckMs = 4000,
}: {
  source: RecordSource<T>;
  cache: RecordCache<T>;
  onChange: (records: T[]) => void;
  onError: (error: Error) => void;
  /** Show the saved copy while newer changes load. Leave off when old values could be edited and saved over newer ones. */
  showSavedFirst: boolean;
  recheckMs?: number;
}): RecordSync<T> {
  let records: T[] = [];
  let syncedAt = 0;
  let stopped = false;
  let ready = false;
  let checking = false;
  let unsubscribe: (() => void) | null = null;

  const fail = (error: unknown) => {
    if (!stopped) onError(error instanceof Error ? error : new Error("Could not load the data."));
  };
  const show = (next: T[], visible: boolean) => {
    records = [...next].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (visible) onChange(records);
  };
  const without = (ids: string[]) => {
    const gone = new Set(ids);
    return records.filter((record) => !gone.has(record.id));
  };

  const loadAll = async () => {
    const startedAt = source.now();
    const all = await source.loadAll();
    if (stopped) return;
    syncedAt = startedAt;
    show(all, true);
    void cache.replace(all, syncedAt);
  };

  const listen = () => {
    unsubscribe?.();
    let first = true;
    unsubscribe = source.listen(
      sinceNewest(records, syncedAt),
      ({ changed, deletedIds, upToDate }) => {
        if (stopped) return;
        const caughtUp = first && upToDate;
        if (caughtUp) {
          first = false;
          ready = true;
        }
        if (changed.length > 0 || deletedIds.length > 0) {
          records = mergeById(records, changed);
          show(without(deletedIds), ready || showSavedFirst);
          if (upToDate) syncedAt = source.now();
          void cache.update(changed, deletedIds, syncedAt);
        } else if (caughtUp && !showSavedFirst) {
          onChange(records);
        }
        if (caughtUp) void checkDeleted();
      },
      fail,
    );
  };

  const checkDeleted = async () => {
    if (stopped || !ready || checking) return;
    checking = true;
    try {
      if ((await source.count()) === records.length || stopped) return;
      // A record added this second may not have arrived yet. Look again before loading everything.
      await new Promise((resolve) => setTimeout(resolve, recheckMs));
      if (stopped || (await source.count()) === records.length || stopped) return;
      await loadAll();
      if (!stopped) listen();
    } catch (error) {
      // The list on screen still works. The next check tries again.
      console.warn("[admin-sync] Could not check for deleted records.", error);
    } finally {
      checking = false;
    }
  };

  void (async () => {
    const prepared = source.prepare();
    const saved = await cache.read();
    if (stopped) return;
    if (saved) {
      syncedAt = saved.syncedAt;
      show(saved.records, showSavedFirst);
    }
    await prepared;
    if (stopped) return;
    if (!saved) await loadAll();
    if (!stopped) listen();
  })().catch(fail);

  return {
    stop: () => {
      stopped = true;
      unsubscribe?.();
    },
    remove: (ids) => {
      if (stopped || ids.length === 0) return;
      show(without(ids), true);
      void cache.update([], ids, syncedAt);
    },
    put: (record) => {
      if (stopped) return;
      show(mergeById(records, [record]), true);
      void cache.update([record], [], syncedAt);
    },
    preview: (record) => {
      if (!stopped) show(mergeById(records, [record]), true);
    },
    checkDeleted,
  };
}
