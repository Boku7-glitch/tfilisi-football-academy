// A tiny in-memory stand-in for the parts of firebase-admin's Firestore that the payment code uses.

export const DELETE = Symbol('FieldValue.delete');

type Data = Record<string, unknown>;

function applyMerge(target: Data, patch: Data): Data {
  const out: Data = { ...target };
  for (const [k, v] of Object.entries(patch)) {
    if (v === DELETE) delete out[k];
    else out[k] = v;
  }
  return out;
}

export class FakeFirestore {
  store = new Map<string, Data>();

  constructor(initial: Record<string, Data> = {}) {
    for (const [path, data] of Object.entries(initial)) this.store.set(path, structuredClone(data));
  }

  doc(path: string) {
    return this.collection(path.split('/')[0]).doc(path.split('/')[1]);
  }

  collection(name: string) {
    const store = this.store;
    const refTo = (id: string) => this.ref(name, id);
    const docsIn = () =>
      [...store.keys()].filter((p) => p.startsWith(`${name}/`)).map((p) => refTo(p.slice(name.length + 1)));
    const snapOf = (refs: ReturnType<FakeFirestore['ref']>[]) => {
      const docs = refs.map((r) => r.snapshot());
      return { empty: docs.length === 0, docs };
    };
    return {
      doc: refTo,
      get: async () => snapOf(docsIn()),
      where: (field: string, _op: '==', value: unknown) => ({
        get: async () => snapOf(docsIn().filter((r) => store.get(r.path)?.[field] === value)),
        limit: (n: number) => ({
          get: async () => snapOf(docsIn().filter((r) => store.get(r.path)?.[field] === value).slice(0, n)),
        }),
      }),
      limit: (n: number) => ({ get: async () => snapOf(docsIn().slice(0, n)) }),
    };
  }

  ref(collection: string, id: string) {
    const store = this.store;
    const path = `${collection}/${id}`;
    const ref = {
      id,
      path,
      snapshot() {
        const data = store.get(path);
        return {
          id,
          ref,
          exists: data !== undefined,
          data: () => (data ? structuredClone(data) : undefined),
          get: (field: string) => data?.[field],
        };
      },
      get: async () => ref.snapshot(),
      set: async (data: Data, opts?: { merge?: boolean }) => {
        store.set(path, opts?.merge ? applyMerge(store.get(path) ?? {}, data) : applyMerge({}, data));
      },
      update: async (data: Data) => {
        if (!store.has(path)) throw new Error(`update of missing doc ${path}`);
        store.set(path, applyMerge(store.get(path)!, data));
      },
      create: async (data: Data) => {
        if (store.has(path)) throw Object.assign(new Error('ALREADY_EXISTS'), { code: 6 });
        store.set(path, applyMerge({}, data));
      },
    };
    return ref;
  }

  async runTransaction<T>(fn: (tx: {
    get: (r: ReturnType<FakeFirestore['ref']>) => Promise<ReturnType<ReturnType<FakeFirestore['ref']>['snapshot']>>;
    set: (r: ReturnType<FakeFirestore['ref']>, d: Data, o?: { merge?: boolean }) => void;
    update: (r: ReturnType<FakeFirestore['ref']>, d: Data) => void;
  }) => Promise<T>): Promise<T> {
    const writes: (() => Promise<void>)[] = [];
    const result = await fn({
      get: async (r) => r.snapshot(),
      set: (r, d, o) => void writes.push(() => r.set(d, o)),
      update: (r, d) => void writes.push(() => r.update(d)),
    });
    for (const w of writes) await w();
    return result;
  }

  batch() {
    const writes: (() => Promise<void>)[] = [];
    return {
      set: (r: ReturnType<FakeFirestore['ref']>, d: Data, o?: { merge?: boolean }) => void writes.push(() => r.set(d, o)),
      commit: async () => {
        for (const w of writes) await w();
      },
    };
  }

  data(path: string) {
    return this.store.get(path);
  }
}
