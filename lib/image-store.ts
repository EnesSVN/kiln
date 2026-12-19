/**
 * The browser store for uploaded images — IndexedDB.
 *
 * Images used to be embedded in the site JSON as data URIs and the record
 * went to localStorage. localStorage's limit is 5–10 MB depending on the
 * origin and it stores strings as UTF-16: three or four photos filled the
 * quota and the user got a "could not save" warning. IndexedDB's limit is
 * a share of the disk.
 *
 * The site in memory DOES NOT CHANGE: the editor, the canvas, the JSON
 * download and the export still see data URIs. Only in the record written
 * to localStorage does a short reference stand in for the image
 * ("kiln-img:<sha256>"). The reference is used only AFTER the image has
 * been WRITTEN to IndexedDB; if it cannot be written (private browsing, an
 * old browser) the record carries the data URI as before. So at worst the
 * behaviour is the old one.
 *
 * BELONGS TO THE STUDIO. Does not go into the output repo; blocks/ knows
 * nothing about it.
 */

export const REF_PREFIX = "kiln-img:";

/** The storage back end — in memory in tests, IndexedDB in the browser. */
export type ImageBackend = {
  put(key: string, data: string): Promise<void>;
  get(key: string): Promise<string | undefined>;
  keys(): Promise<string[]>;
  remove(key: string): Promise<void>;
};

/* ------------------------------------------------------------ IndexedDB */

const DB_NAME = "kiln";
const DB_VERSION = 1;
const STORE = "gorseller";
/**
 * If the database does not open within this time, we give up. Some
 * browsers (private browsing, a broken profile) never answer the open
 * request; the pending open left the editor at "Loading". After giving up,
 * images stay embedded in the record and the stored ones count as missing.
 */
const OPEN_TIMEOUT_MS = 5000;

function promisifyRequest<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, error) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => error(r.error);
  });
}

function idbBackend(): ImageBackend | null {
  if (typeof indexedDB === "undefined") return null;

  let opening: Promise<IDBDatabase> | null = null;
  const open = () =>
    (opening ??= new Promise<IDBDatabase>((ok, error) => {
      const sure = setTimeout(() => {
        opening = null;
        error(new Error("indexedDB did not open"));
      }, OPEN_TIMEOUT_MS);
      const done = () => clearTimeout(sure);
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE);
      };
      r.onsuccess = () => {
        done();
        ok(r.result);
      };
      r.onerror = () => {
        done();
        opening = null;
        error(r.error);
      };
      // If another tab holds the old version, give up instead of waiting: the record stays inline.
      r.onblocked = () => {
        done();
        opening = null;
        error(new Error("indexedDB blocked"));
      };
    }));

  const transaction = async <T>(mode: IDBTransactionMode, is: (d: IDBObjectStore) => IDBRequest<T>) => {
    const db = await open();
    const tx = db.transaction(STORE, mode);
    const result = await promisifyRequest(is(tx.objectStore(STORE)));
    if (mode === "readwrite") {
      // Wait for the TRANSACTION to complete before saying "written", not the request.
      await new Promise<void>((ok, error) => {
        tx.oncomplete = () => ok();
        tx.onerror = () => error(tx.error);
        tx.onabort = () => error(tx.error ?? new Error("aborted"));
      });
    }
    return result;
  };

  return {
    put: async (a, v) => {
      await transaction("readwrite", (d) => d.put(v, a));
    },
    get: async (a) => (await transaction("readonly", (d) => d.get(a))) as string | undefined,
    keys: async () => (await transaction("readonly", (d) => d.getAllKeys())).map(String),
    remove: async (a) => {
      await transaction("readwrite", (d) => d.delete(a));
    },
  };
}

/* ----------------------------------------------------------- durum */

let backend: ImageBackend | null | undefined;
/** Images CONFIRMED as written: data URI → key. */
let written = new Map<string, string>();
/** Images read or written: key → data URI. */
let readCache = new Map<string, string>();
/** Writes in progress: data URI → promise of a key. */
let pending = new Map<string, Promise<string | null>>();
/**
 * Keys being written to storage. Cleanup does not delete them: if the
 * write started before the delete, the delete would take what was written,
 * while the cache would think the image "written" and put its reference
 * into the record.
 */
let writing = new Set<string>();
/**
 * If a write failed once, it is not tried again this session (the record
 * stays embedded). READING stays on: stored images load even if writes
 * fail.
 */
let writeDisabled = false;

/*
 * Notice between tabs. One tab's cleanup may delete an image another tab
 * has just written but not yet put into localStorage as a reference (or
 * that sits in its undo history). The deleting tab announces the deleted
 * keys; a tab holding the image in memory writes it back to storage. So the
 * reference that tab wrote or will write does not end up pointing nowhere.
 */
const CHANNEL_NAME = "kiln-images";
let channel: BroadcastChannel | null | undefined;

function getChannel(): BroadcastChannel | null {
  if (channel !== undefined) return channel;
  channel = typeof BroadcastChannel === "function" ? new BroadcastChannel(CHANNEL_NAME) : null;
  if (channel) {
    channel.onmessage = (e: MessageEvent) => void otherTabDeleted(e.data);
    // In Node (tests) an open channel must not keep the process waiting.
    (channel as unknown as { unref?: () => void }).unref?.();
  }
  return channel;
}

function ink(): ImageBackend | null {
  if (backend === undefined) backend = idbBackend();
  if (backend) getChannel();
  return backend;
}

/** For tests: swaps the back end and empties the cache. */
export function setBackend(updated: ImageBackend | null | undefined): void {
  backend = updated;
  written = new Map();
  readCache = new Map();
  pending = new Map();
  writing = new Set();
  writeDisabled = false;
  channel?.close();
  channel = undefined;
}

/* ------------------------------------------------------- pure helpers */

export function isEmbedded(v: unknown): v is string {
  return typeof v === "string" && v.startsWith("data:image/");
}

export function isRef(v: unknown): v is string {
  return typeof v === "string" && v.startsWith(REF_PREFIX);
}

/**
 * Passes every string in the value through `transform`; if the result
 * differs, puts it in place. The input is NOT CHANGED — changed branches
 * are copied.
 */
export function mapStrings<T>(value: T, transform: (s: string) => string): T {
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return transform(v);
    if (Array.isArray(v)) {
      let changed = false;
      const updated = v.map((x) => {
        const y = walk(x);
        if (y !== x) changed = true;
        return y;
      });
      return changed ? updated : v;
    }
    if (v && typeof v === "object") {
      let changed = false;
      const updated: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) {
        const y = walk(x);
        if (y !== x) changed = true;
        updated[k] = y;
      }
      return changed ? updated : v;
    }
    return v;
  };
  return walk(value) as T;
}

/** Collects the strings in the value (the ones matching the filter, no duplicates). */
export function collectStrings(value: unknown, matches: (s: string) => boolean): string[] {
  const found = new Set<string>();
  mapStrings(value, (s) => {
    if (matches(s)) found.add(s);
    return s;
  });
  return [...found];
}

/**
 * A plain copy for the record: images confirmed as written turn into
 * references, ones not yet written go into the `pending` list and stay in
 * the record AS THEY ARE.
 */
export function prepareForSave<T>(value: T): { record: T; pending: string[] } {
  const pending = new Set<string>();
  const record = mapStrings(value, (s) => {
    if (!isEmbedded(s)) return s;
    const key = written.get(s);
    if (key) return REF_PREFIX + key;
    pending.add(s);
    return s;
  });
  return { record, pending: [...pending] };
}

/* --------------------------------------------------------- anahtar */

async function generateKey(data: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const summary = await subtle.digest("SHA-256", new TextEncoder().encode(data));
    return Array.from(new Uint8Array(summary), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  // crypto.subtle exists only in a secure context (https / localhost).
  // Otherwise two FNV hashes with different seeds + the length: a collision
  // is practically impossible.
  const fnv = (seed: number) => {
    let h = seed;
    for (let i = 0; i < data.length; i++) {
      h ^= data.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  };
  return `${fnv(0x811c9dc5)}${fnv(0x01234567)}${data.length.toString(16)}`;
}

/* ------------------------------------------------------------ operations */

/**
 * Writes the image to storage. Returns the key if the write is confirmed,
 * null if it could not be written (the caller leaves the image embedded in
 * the record).
 */
export function storeImage(data: string): Promise<string | null> {
  if (!isEmbedded(data)) return Promise.resolve(null);
  const ready = written.get(data);
  if (ready) return Promise.resolve(ready);
  // If a write for the same image is in progress, wait for it: a save on
  // every keystroke must not hash and write the same image again.
  let promise = pending.get(data);
  if (!promise) {
    promise = writeAndVerify(data).finally(() => pending.delete(data));
    pending.set(data, promise);
  }
  return promise;
}

async function writeAndVerify(data: string): Promise<string | null> {
  const d = ink();
  if (!d || writeDisabled) return null;
  try {
    const key = await generateKey(data);
    // There may be two simultaneous writes of the same image (after cleanup
    // removes it from the cache); a set is enough, not a counter — both write
    // the same data.
    writing.add(key);
    try {
      await d.put(key, data);
    } finally {
      writing.delete(key);
    }
    written.set(data, key);
    readCache.set(key, data);
    return key;
  } catch (err) {
    console.warn("[images] could not write to IndexedDB; images will stay embedded in the record", err);
    writeDisabled = true;
    return null;
  }
}

/**
 * Replaces references in the value with images. A reference that is not
 * found stays AS IT IS (not deleted: the data stays in place, and the
 * export and the editor report it separately).
 */
export async function resolveImages<T>(value: T): Promise<{ value: T; missing: number }> {
  const refs = collectStrings(value, isRef);
  if (!refs.length) return { value, missing: 0 };

  const d = ink();
  const found = new Map<string, string>();
  for (const ref of refs) {
    const key = ref.slice(REF_PREFIX.length);
    let data = readCache.get(key);
    if (data === undefined && d) {
      try {
        data = await d.get(key);
      } catch (err) {
        console.warn("[images] could not read", err);
      }
    }
    if (typeof data === "string") {
      readCache.set(key, data);
      written.set(data, key);
      found.set(ref, data);
    }
  }
  return {
    value: mapStrings(value, (s) => found.get(s) ?? s),
    missing: refs.length - found.size,
  };
}

/**
 * Deletes images not referenced by any record.
 *
 * `used` must have been read AT THE TIME OF THE CALL. The ones to delete
 * are removed from the cache at the same moment too (synchronously): so a
 * save after this point cannot take them for references; it writes them
 * embedded and stores them again.
 */
export async function deleteUnused(
  getUsed: () => Set<string> | null,
): Promise<number> {
  const d = ink();
  if (!d) return 0;
  let keys: string[];
  try {
    keys = await d.keys();
  } catch {
    return 0;
  }
  const inUse = getUsed();
  // The caller could not know what is used (e.g. storage cannot be read): nothing is deleted.
  if (!inUse) return 0;
  const toDelete = keys.filter((a) => !inUse.has(a));
  for (const a of toDelete) {
    const data = readCache.get(a);
    readCache.delete(a);
    if (data !== undefined) written.delete(data);
  }
  const deleted: string[] = [];
  for (const a of toDelete) {
    // It started being written again or was read again meanwhile: it is in use now.
    if (writing.has(a) || readCache.has(a)) continue;
    try {
      await d.remove(a);
      deleted.push(a);
    } catch {
      // An image that cannot be deleted takes up space, but it is not data loss.
    }
  }
  // Announce AFTER deleting: a tab writing it back must not get ahead of the delete.
  if (deleted.length) getChannel()?.postMessage({ kind: "deleted", keys: deleted });
  return deleted.length;
}

/**
 * Another tab deleted these keys. The ones in this tab's cache are written
 * back to storage: this tab may be using them and may have saved, or may
 * save, their references. One that cannot be written back is removed from
 * the cache; the next save writes it embedded. Ones really unused go in
 * the next cleanup.
 */
export async function otherTabDeleted(message: unknown): Promise<number> {
  const m = message as { kind?: unknown; keys?: unknown } | null;
  if (!m || m.kind !== "deleted" || !Array.isArray(m.keys)) return 0;
  const d = ink();
  let writtenBack = 0;
  for (const a of m.keys) {
    if (typeof a !== "string") continue;
    const data = readCache.get(a);
    if (data === undefined) continue;
    try {
      if (!d || writeDisabled) throw new Error("writing is off");
      await d.put(a, data);
      writtenBack++;
    } catch {
      readCache.delete(a);
      written.delete(data);
    }
  }
  return writtenBack;
}
