/** A small pretend Firestore, kept in memory. Transactions are all-or-nothing and run one at a time. */
type Data = Record<string, unknown>;
interface Ref {
  id: string;
  col: string;
  get: () => Promise<Snap>;
  set: (data: Data, options?: { merge?: boolean }) => Promise<void>;
  update: (data: Data) => Promise<void>;
  create: (data: Data) => Promise<void>;
  delete: () => Promise<void>;
  listCollections: () => Promise<unknown[]>;
  collection: (name: string) => unknown;
}
interface Snap {
  id: string;
  ref: Ref;
  exists: boolean;
  data: () => Data | undefined;
}
type Write = () => void;

const store = new Map<string, Map<string, Data>>();
/** Makes the next matching operations fail, such as "get:sellers" or "create:payouts". */
export const failing = new Set<string>();

const table = (col: string) => {
  if (!store.has(col)) store.set(col, new Map());
  return store.get(col)!;
};
const mayFail = (operation: string) => {
  if (failing.has(operation)) throw Object.assign(new Error(`RESOURCE_EXHAUSTED ${operation}`), { code: 8 });
};
const noUndefined = (value: unknown): void => {
  if (value === undefined) throw new Error("Firestore rejects undefined values.");
  if (value && typeof value === "object") Object.values(value).forEach(noUndefined);
};

export const seed = (col: string, id: string, data: Data) => void table(col).set(id, structuredClone(data));
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests read any field
export const read = (col: string, id: string): any => structuredClone(table(col).get(id));
export const all = (col: string) => [...table(col).keys()];
export const reset = () => {
  store.clear();
  failing.clear();
};

const isIncrement = (value: unknown): value is { operand: number } =>
  !!value && typeof value === "object" && value.constructor.name.endsWith("NumericIncrementTransform");

function applyUpdate(ref: Ref, data: Data) {
  const current = table(ref.col).get(ref.id);
  if (!current) throw Object.assign(new Error("NOT_FOUND"), { code: 5 });
  const next = structuredClone(current);
  for (const [key, value] of Object.entries(data)) {
    noUndefined(value);
    const parts = key.split(".");
    let target = next;
    for (const part of parts.slice(0, -1)) target = (target[part] ??= {}) as Data;
    const last = parts[parts.length - 1];
    target[last] = isIncrement(value) ? ((target[last] as number) ?? 0) + value.operand : structuredClone(value);
  }
  table(ref.col).set(ref.id, next);
}

const makeSet = (ref: Ref, data: Data, merge?: boolean): Write => {
  noUndefined(data);
  return () => {
    if (!merge) return seed(ref.col, ref.id, data);
    if (!table(ref.col).has(ref.id)) seed(ref.col, ref.id, {});
    applyUpdate(ref, data);
  };
};
const makeCreate = (ref: Ref, data: Data): Write => {
  mayFail(`create:${ref.col}`);
  noUndefined(data);
  return () => {
    if (table(ref.col).has(ref.id)) throw Object.assign(new Error("ALREADY_EXISTS"), { code: 6 });
    seed(ref.col, ref.id, data);
  };
};

function snapOf(ref: Ref): Snap {
  const data = read(ref.col, ref.id) as Data | undefined;
  return { id: ref.id, ref, exists: data !== undefined, data: () => structuredClone(data) };
}
let autoId = 0;
function docRef(col: string, id = `auto${String((autoId += 1)).padStart(12, "0")}`): Ref {
  const ref: Ref = {
    id,
    col,
    get: async () => {
      mayFail(`get:${col}`);
      return snapOf(ref);
    },
    set: async (data, options) => makeSet(ref, data, options?.merge)(),
    update: async (data) => {
      mayFail(`update:${col}`);
      applyUpdate(ref, data);
    },
    create: async (data) => makeCreate(ref, data)(),
    delete: async () => void table(col).delete(id),
    // A nested collection is kept under its full path, such as "promotions/p1/recipients".
    listCollections: async () => collectionsIn(`${col}/${id}/`),
    collection: (name) => collectionRef(`${col}/${id}/${name}`),
  };
  return ref;
}

interface Order {
  field: string;
  direction: string;
  after?: unknown;
}

function query(col: string, tests: ((data: Data) => boolean)[], max = Infinity, order?: Order) {
  return {
    where: (field: string, op: string, value: unknown) =>
      query(
        col,
        [
          ...tests,
          (data) => {
            const found = data[field] as string;
            if (op === "==") return found === value;
            if (op === "in") return (value as unknown[]).includes(found);
            if (op === "array-contains") return Array.isArray(found) && found.includes(value as string);
            if (found === undefined || found === null) return false;
            if (op === ">=") return found >= (value as string);
            if (op === "<=") return found <= (value as string);
            if (op === ">") return found > (value as string);
            if (op === "<") return found < (value as string);
            throw new Error(`The pretend database does not know "${op}".`);
          },
        ],
        max,
        order,
      ),
    limit: (count: number) => query(col, tests, count, order),
    orderBy: (field: string, direction = "asc") => query(col, tests, max, { field, direction }),
    /** Good enough for tests whose records have different values in the ordered field. */
    startAfter: (snap: Snap) => query(col, tests, max, { ...order!, after: snap.data()?.[order!.field] }),
    get: async () => {
      mayFail(`query:${col}`);
      const docs = [...table(col)]
        .filter(([, data]) => tests.every((test) => test(data)))
        .sort(([, a], [, b]) => (order ? compare(a, b, order) : 0))
        .filter(([, data]) => order?.after === undefined || compare(data, { [order.field]: order.after }, order) > 0)
        .slice(0, max)
        .map(([id]) => snapOf(docRef(col, id)));
      return { docs, empty: docs.length === 0, size: docs.length };
    },
  };
}

function compare(a: Data, b: Data, { field, direction }: Order): number {
  const [x, y] = [a[field] as string, b[field] as string];
  const result = x < y ? -1 : x > y ? 1 : 0;
  return direction === "desc" ? -result : result;
}

const collectionRef = (col: string) => ({
  ...query(col, []),
  id: col.split("/").pop()!,
  doc: (id?: string) => docRef(col, id),
});
const collectionsIn = (path: string) =>
  [...store.keys()].filter((col) => col.startsWith(path) && !col.slice(path.length).includes("/")).map(collectionRef);

let line: Promise<unknown> = Promise.resolve();
const db = {
  collection: collectionRef,
  listCollections: async () => collectionsIn(""),
  getAll: async (...refs: Ref[]) => refs.map(snapOf),
  recursiveDelete: async (ref: Ref) => {
    table(ref.col).delete(ref.id);
    for (const col of [...store.keys()]) if (col.startsWith(`${ref.col}/${ref.id}/`)) store.delete(col);
  },
  batch: () => {
    const writes: Write[] = [];
    return {
      delete: (ref: Ref) => void writes.push(() => void table(ref.col).delete(ref.id)),
      set: (ref: Ref, data: Data) => void writes.push(makeSet(ref, data)),
      update: (ref: Ref, data: Data) => void writes.push(() => applyUpdate(ref, data)),
      commit: async () => writes.forEach((write) => write()),
    };
  },
  runTransaction: <T>(work: (tx: unknown) => Promise<T>): Promise<T> => {
    const result = line.then(async () => {
      const writes: Write[] = [];
      const value = await work({
        get: (target: { get: () => Promise<unknown> }) => {
          if (writes.length > 0) throw new Error("Transactions must read before they write.");
          return target.get();
        },
        set: (ref: Ref, data: Data, options?: { merge?: boolean }) => void writes.push(makeSet(ref, data, options?.merge)),
        update: (ref: Ref, data: Data) => {
          Object.values(data).forEach(noUndefined);
          writes.push(() => applyUpdate(ref, data));
        },
        create: (ref: Ref, data: Data) => void writes.push(makeCreate(ref, data)),
        delete: (ref: Ref) => void writes.push(() => void table(ref.col).delete(ref.id)),
      });
      const before = structuredClone(store);
      try {
        writes.forEach((write) => write());
      } catch (error) {
        store.clear();
        before.forEach((rows, col) => store.set(col, rows));
        throw error;
      }
      return value;
    });
    line = result.catch(() => undefined);
    return result;
  },
};

export const getAdminDb = () => db;
/** The signed-in user for a request: the token is "uid". */
export const getAdminAuth = () => ({ verifyIdToken: async (token: string) => ({ uid: token, email: `${token}@example.com` }) });
export const getClientAuth = () => ({ currentUser: null });
export const isFirebaseClientConfigured = () => true;
