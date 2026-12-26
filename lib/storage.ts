import {
  REF_PREFIX,
  collectStrings,
  isEmbedded,
  storeImage,
  resolveImages,
  prepareForSave,
  deleteUnused,
  isRef,
} from "./image-store";
import { SiteSchema, issueLine } from "./schema";
import type { Site } from "./types";
import { newId } from "./id";

/**
 * The storage boundary.
 *
 * The word "localStorage" appears ONLY in this file in the app. If the
 * phase 3 export or another back end comes later, it should work without
 * changing these three functions.
 *
 * Records are keyed by site.id. Keying by title was wrong: when the user
 * changed the title, the old record was orphaned and a new one created.
 */
const SITES_KEY = "kiln:sites";
const CURRENT_KEY = "kiln:current";
const SCHEMA_KEY = "kiln:schema";

/** 1 = keyed by title (old) · 2 = keyed by id */
const SCHEMA_VERSION = "2";

/**
 * There is no localStorage during SSR. Called on the server, it must
 * quietly return empty.
 *
 * With cookies or site data turned off, even ACCESSING
 * `window.localStorage` throws (SecurityError). This check was outside the
 * try: the editor and the preview crashed on the first render and never
 * opened.
 */
function available(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return !!window.localStorage;
  } catch {
    return false;
  }
}

/** We are in the browser but storage is off: saving is impossible and we must say so. */
const storageUnavailable = () => typeof window !== "undefined" && !available();

/** Unreadable storage is copied here, with a timestamp, before it is written. */
const BACKUP_PREFIX = "kiln:sites:bozuk:";

/**
 * Reads storage. Storage that cannot be parsed comes back as raw text in
 * the `broken` field; the records are empty in that case.
 *
 * Broken storage used to count simply as empty: the first save overwrote
 * the bytes of all the other sites, and image maintenance saw no reference
 * in any record and deleted every image in IndexedDB.
 */
function readStorage(): { records: Record<string, unknown>; corrupt: string | null } {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SITES_KEY);
    if (!raw) return { records: {}, corrupt: null };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { records: {}, corrupt: raw };
    }
    return { records: parsed as Record<string, unknown>, corrupt: null };
  } catch {
    // Broken JSON must not lock the user out: the editor opens with an empty site.
    return { records: {}, corrupt: raw };
  }
}

function readRaw(): Record<string, unknown> {
  return readStorage().records;
}

function backupKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k?.startsWith(BACKUP_PREFIX)) keys.push(k);
  }
  return keys;
}

/**
 * If storage is broken, copies the raw text to the backup key; called
 * before writing. False if it could not be backed up: the caller MUST NOT
 * overwrite storage.
 */
function backupCorrupt(): boolean {
  const { corrupt } = readStorage();
  if (corrupt === null) return true;
  try {
    // If the same text was already backed up (e.g. the previous write hit the quota), don't write it again.
    if (backupKeys().some((k) => window.localStorage.getItem(k) === corrupt)) return true;
    window.localStorage.setItem(`${BACKUP_PREFIX}${Date.now()}`, corrupt);
    console.warn("[storage] backed up unreadable storage");
    return true;
  } catch (err) {
    console.error("[storage] could not back up unreadable storage; not writing over it", err);
    return false;
  }
}

/**
 * One-off migration: moves records keyed by title to ids.
 *
 * Old records have no site.id; we generate an id for each and rekey the
 * map. kiln:current is turned from the old title into the new id too.
 */
function migrateOnce(): void {
  if (window.localStorage.getItem(SCHEMA_KEY) === SCHEMA_VERSION) return;

  // There is nothing to move in unreadable storage; don't write an empty map over it.
  if (readStorage().corrupt !== null) {
    window.localStorage.setItem(SCHEMA_KEY, SCHEMA_VERSION);
    return;
  }

  try {
    const old = readRaw();
    const oldCurrent = window.localStorage.getItem(CURRENT_KEY);
    const next: Record<string, unknown> = {};
    let nextCurrent: string | null = null;

    for (const [key, value] of Object.entries(old)) {
      if (!value || typeof value !== "object") continue;
      const site = value as Record<string, unknown>;
      const id =
        typeof site.id === "string" && site.id ? site.id : newId();

      next[id] = { ...site, id };
      if (key === oldCurrent) nextCurrent = id;
    }

    window.localStorage.setItem(SITES_KEY, JSON.stringify(next));
    if (nextCurrent) window.localStorage.setItem(CURRENT_KEY, nextCurrent);
    else if (oldCurrent && !next[oldCurrent]) window.localStorage.removeItem(CURRENT_KEY);
  } catch (err) {
    console.error("[storage] migration failed", err);
  }

  window.localStorage.setItem(SCHEMA_KEY, SCHEMA_VERSION);
}

function readAll(): Record<string, unknown> {
  if (!available()) return {};
  migrateOnce();
  return readRaw();
}

/**
 * An unreadable record.
 *
 * Returning `null` was not enough: a site that did not pass the schema was
 * silently ignored, the editor opened the demo, and the user thought their
 * page was deleted. The bytes were still there — nobody said so. Now the
 * raw data and the reason come back, and the editor shows them in the
 * strip and lets them be downloaded as JSON.
 */
export type CorruptRecord = {
  /**
   * The raw object that did not pass the schema — kept so it can be
   * downloaded and repaired. For the `store` kind, the storage text itself
   * (not JSON).
   */
  raw: unknown;
  /** Like "meta.title: Too big…", short enough to show the user. */
  issues: string[];
  /**
   * site: a single site did not pass the schema (repairable).
   * store: the whole storage could not be read (download only).
   */
  kind: "site" | "store";
  /** The broken site's id; when repaired, it is saved with the same id. */
  id?: string;
};

function issueLines(issues: { path: PropertyKey[]; message: string }[]): string[] {
  return issues.map(issueLine);
}

let lastCorruptRecord: CorruptRecord | null = null;

/** Gives the reason when loadSite() or openSite() returned null; null if sound. */
export function corruptRecord(): CorruptRecord | null {
  return lastCorruptRecord;
}

/**
 * Returns the current site. Null if there is no record or it is broken.
 * Data that does not pass the schema is NEVER returned — so broken
 * localStorage does not drop the editor on a white screen. But it does not
 * fail silently either: corruptRecord() keeps the raw data and the reason.
 */
export function loadSite(): Site | null {
  lastCorruptRecord = null;
  if (!available()) return null;

  const all = readAll();
  const { corrupt } = readStorage();
  if (corrupt !== null) {
    console.warn("[storage] could not read the site storage");
    lastCorruptRecord = { raw: corrupt, issues: [], kind: "store" };
    return null;
  }
  const current = window.localStorage.getItem(CURRENT_KEY);
  const raw = current ? all[current] : undefined;
  if (raw === undefined) return null;

  const result = SiteSchema.safeParse(raw);
  if (!result.success) {
    const issues = issueLines(result.error.issues);
    console.warn("[storage] a saved site did not pass the schema", issues);
    lastCorruptRecord = { raw: raw, issues, kind: "site", id: current ?? undefined };
    return null;
  }
  return result.data;
}

/**
 * The save result.
 *
 * Returning void was not enough: when the quota was full the user kept
 * typing, nothing was saved, and they noticed only on reloading the page.
 * Silent data loss is the worst kind of bug.
 */
/**
 * The error comes back as a KEY, not as text.
 *
 * It used to come back as text, hard-coded in Turkish: in the English
 * interface the quota warning, "Site kaydedilemedi" and "Kayıt silinemedi"
 * showed in Turkish. This file does not know the interface language (and
 * should not) — the caller translates.
 */
export type StorageError =
  | { key: "storageQuota"; data: { mb: string } }
  | { key: "storageDenied" }
  | { key: "storageDeleteFailed" }
  /** Storage could not be read and could not be backed up: it was not written over. */
  | { key: "storageCorrupt" };

export type SaveResult = { ok: true } | { ok: false; error: StorageError };

/**
 * Is it a quota error?
 *
 * It was checked with `instanceof DOMException`; a test showed this was
 * too narrow. Environments like Safari's private browsing may throw a
 * different error class — looking at the NAME and CODE rather than the
 * class is sturdier.
 */
function isQuotaError(err: unknown): boolean {
  const e = err as { name?: unknown; code?: unknown } | null;
  if (!e || typeof e !== "object") return false;
  return (
    e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e.code === 22
  );
}

/**
 * The last version saved, per site. When images are written to IndexedDB,
 * the record is refreshed with this version — if a new save came in
 * between, that one wins.
 */
const lastVersion = new Map<string, Site>();
/** Which site the last saveSite made current — if the first save hit the quota,
 *  the current marker could not be written either; the background save completes it. */
let lastValid: string | null = null;

type BackgroundListener = (id: string, result: SaveResult) => void;
const listeners = new Set<BackgroundListener>();

/**
 * Listens for the second save made after images are written to storage.
 *
 * If the first save hit the quota (while a large image was still
 * embedded), the second save usually succeeds; the editor removes the
 * warning from here. The returned function ends the subscription.
 */
export function onBackgroundSave(fn: BackgroundListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** The record the last write wrote over and the record it wrote; read by the version history. */
let lastWrite: { id: string; prev: unknown; updated: unknown } | null = null;

function write(site: Site, makeCurrent: boolean): SaveResult {
  if (!backupCorrupt()) return { ok: false, error: { key: "storageCorrupt" } };
  const all = readAll();
  const { record, pending } = prepareForSave(site);
  lastWrite = { id: site.id, prev: all[site.id], updated: record };
  all[site.id] = record;

  if (pending.length) storeInBackground(site.id, pending);

  try {
    window.localStorage.setItem(SITES_KEY, JSON.stringify(all));
    if (makeCurrent) window.localStorage.setItem(CURRENT_KEY, site.id);
    return { ok: true };
  } catch (err) {
    console.error("[storage] could not save", err);
    if (isQuotaError(err)) {
      const mb = (JSON.stringify(all).length / 1024 / 1024).toFixed(1);
      return { ok: false, error: { key: "storageQuota", data: { mb } } };
    }
    return { ok: false, error: { key: "storageDenied" } };
  }
}

function storeInBackground(id: string, pending: string[]): void {
  void (async () => {
    const keys = await Promise.all(pending.map(storeImage));
    // If none could be written (no/broken IndexedDB) the record stays embedded; no loop.
    if (!keys.some(Boolean)) return;
    const current = lastVersion.get(id);
    if (!current) return;
    const result = write(current, lastValid === id);
    for (const fn of listeners) fn(id, result);
  })();
}

/**
 * Saves the site under its id and makes it the current record.
 *
 * Images: those in IndexedDB are written into the record as short
 * references, those not yet there stay embedded in this record and are
 * written to storage in the background, after which the record is
 * refreshed (lib/image-store.ts). The site in memory does not change.
 */
export function saveSite(site: Site): SaveResult {
  if (storageUnavailable()) return { ok: false, error: { key: "storageDenied" } };
  if (!available()) return { ok: true };
  lastVersion.set(site.id, site);
  lastValid = site.id;
  const result = write(site, true);
  // If the state being written over is needed, it goes into the history (see version history).
  if (result.ok && lastWrite?.id === site.id) addToHistory(site.id, lastWrite.prev, lastWrite.updated);
  if (result.ok) askToKeepStorage();
  return result;
}

let keepAsked = false;

/**
 * Asks the browser once per session not to clear this site's storage when
 * the disk runs low. Without it, localStorage and the IndexedDB images are
 * "best effort": the browser may delete them, and the sites with them. Asked
 * after the first successful save, so it never comes on a visit that only
 * looks around. A refusal changes nothing; storage simply stays as before.
 */
function askToKeepStorage(): void {
  if (keepAsked) return;
  keepAsked = true;
  const storage = typeof navigator === "undefined" ? undefined : navigator.storage;
  if (!storage?.persist || !storage.persisted) return;
  storage
    .persisted()
    .then((kept) => (kept ? true : storage.persist()))
    .catch(() => {});
}

/**
 * Brings the image references in the record back from IndexedDB.
 *
 * loadSite/openSite are synchronous and return the site with references;
 * whoever wants to see the images (the editor, the preview) waits for this.
 * An image not found stays as a reference; their count is in `missing`.
 */
export async function loadImages(site: Site): Promise<{ site: Site; missing: number }> {
  const { value, missing } = await resolveImages(site);
  return { site: value, missing };
}

/** The number of image references on the site that could not be brought back (a check before export). */
export function unresolvedImageCount(site: Site): number {
  return collectStrings(site, isRef).length;
}

/**
 * Once on open: moves the embedded images in old records into IndexedDB
 * and deletes images not referenced by any record.
 *
 * The move DOES NOT BREAK the record: an image turns into a reference only
 * after it is confirmed as written to storage. Without IndexedDB nothing
 * changes. Broken records (not passing the schema) get the same treatment
 * — the content stays the same, only where the image lives changes; a
 * recovery download carries the reference.
 */
export async function imageMaintenance(): Promise<{ moved: number; deleted: number }> {
  if (!available()) return { moved: 0, deleted: 0 };
  // In unreadable storage there is no knowing which image is used: touch none of them.
  if (readStorage().corrupt !== null) return { moved: 0, deleted: 0 };

  const embedded = collectStrings(readAll(), isEmbedded);
  let moved = 0;
  if (embedded.length) {
    const result = await Promise.all(embedded.map(storeImage));
    moved = result.filter(Boolean).length;
    if (moved) {
      // Read AGAIN right before writing: the editor may have saved while we waited.
      const { record } = prepareForSave(readAll());
      try {
        if (readStorage().corrupt !== null) throw new Error("storage cannot be read");
        window.localStorage.setItem(SITES_KEY, JSON.stringify(record));
      } catch (err) {
        console.warn("[storage] could not write the record after moving images", err);
        moved = 0;
      }
    }
  }

  const deleted = await deleteUnused(() => {
    // null: storage became unreadable meanwhile; no deleting.
    if (readStorage().corrupt !== null) return null;
    const keys = new Set<string>();
    for (const ref of collectStrings(readAll(), isRef)) keys.add(ref.slice(REF_PREFIX.length));
    // References in backed-up broken storage count as used too: so the images
    // are in place when it is recovered.
    const pattern = new RegExp(`${REF_PREFIX}([0-9a-z]+)`, "g");
    // The images of versions in the history too: so they are in place when going back to that state.
    for (const k of [...backupKeys(), ...historyKeys()]) {
      for (const m of (window.localStorage.getItem(k) ?? "").matchAll(pattern)) keys.add(m[1]);
    }
    return keys;
  });

  return { moved, deleted };
}

/**
 * Opens a particular site by its id and makes it the current record.
 *
 * loadSite() only knew the "current" site; the site switcher needs to say
 * from outside which record to open.
 */
export function openSite(id: string): Site | null {
  if (!available()) return null;
  const raw = readAll()[id];
  if (raw === undefined) return null;

  lastCorruptRecord = null;
  const result = SiteSchema.safeParse(raw);
  if (!result.success) {
    console.warn("[storage] the record did not pass the schema", result.error.issues);
    // The same information as the strip on open: so the editor can let a
    // broken site opened from the menu be downloaded and repaired too.
    lastCorruptRecord = { raw: raw, issues: issueLines(result.error.issues), kind: "site", id };
    return null;
  }
  lastValid = id;
  try {
    window.localStorage.setItem(CURRENT_KEY, id);
  } catch {
    // The site can open even if the current record cannot be marked.
  }
  return result.data;
}

/**
 * Deletes the site. If the deleted site is the current record, the marker
 * is removed too — otherwise the editor would try to open an id that does
 * not exist and fall back to the demo.
 */
export function deleteSite(id: string): SaveResult {
  if (!available()) return { ok: true };
  const all = readAll();
  if (!(id in all)) return { ok: true };
  delete all[id];
  lastVersion.delete(id);
  if (lastValid === id) lastValid = null;

  try {
    window.localStorage.setItem(SITES_KEY, JSON.stringify(all));
    if (window.localStorage.getItem(CURRENT_KEY) === id) {
      window.localStorage.removeItem(CURRENT_KEY);
    }
    // The site's history goes too; there is no version of a deleted site to go back to.
    window.localStorage.removeItem(`${HISTORY_PREFIX}${id}`);
    window.localStorage.removeItem(`${HISTORY_SUMMARY_PREFIX}${id}`);
    return { ok: true };
  } catch (err) {
    console.error("[storage] could not delete", err);
    return { ok: false, error: { key: "storageDeleteFailed" } };
  }
}

/** Saved sites: the picker interface needs both the id and the display name. */
export function listSites(): { id: string; title: string }[] {
  return Object.entries(readAll()).map(([id, value]) => {
    const site = value as { meta?: { title?: unknown } } | null;
    const title = site?.meta?.title;
    return {
      id,
      // A record without a title: there is NO translation here; it is left to whoever shows the id.
      title: typeof title === "string" && title.trim() ? title : "",
    };
  });
}

/* ------------------------------------------------------- version history */

/**
 * Version history — for going back to the site's earlier states.
 *
 * Each site has its own key (kiln:gecmis:<id>), SEPARATE from the map of
 * sites: if the history grows and hits the quota, the main record is not
 * affected. If the history cannot be written, the oldest versions are
 * dropped and it is tried again; if that fails, the history is quietly
 * left incomplete; the site itself is always written first.
 *
 * When a version is taken: when a save writes OVER a state and
 * VERSION_INTERVAL has passed since the last version, the state being
 * written over goes into the history. So the state at the start of every
 * session ("yesterday's state") and, in a long session, an intermediate
 * state every ten minutes are kept; not every keystroke becomes a version.
 * A version's time is the moment that state was SAVED. The user can also
 * take a named version, and before going back to a version the current
 * state is added to the history too; going back can be undone as well.
 *
 * Images stay as references in versions too (kiln-img:…); image
 * maintenance counts references in the history as used.
 */
const HISTORY_PREFIX = "kiln:gecmis:";
/** At least this long between two automatic versions. */
export const VERSION_INTERVAL = 10 * 60 * 1000;
/** At most this many versions per site. */
export const VERSION_LIMIT = 30;

/**
 * Why it was taken: automatic, named by the user, before going back to a
 * version, before starting from scratch, before a page or a custom block
 * was deleted. The last three make a big change done before the ten
 * minutes are up undoable too.
 */
export type VersionKind = "auto" | "named" | "restore" | "reset" | "delete";
const KINDS: readonly VersionKind[] = ["auto", "named", "restore", "reset", "delete"];

/**
 * History written by older versions used Turkish keys and kind names.
 * They are read here and turned into the current shape, so earlier
 * versions stay in the History panel.
 */
const LEGACY_KINDS: Record<string, VersionKind> = {
  oto: "auto",
  adli: "named",
  donus: "restore",
  sifirlama: "reset",
  silme: "delete",
};

function upgradeVersionRecord(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const r = raw as Record<string, unknown>;
  if (!("zaman" in r) && !("kayit" in r) && !(typeof r.kind === "string" && r.kind in LEGACY_KINDS)) return raw;
  const kind = (r.kind ?? r.tur) as string | undefined;
  return {
    time: r.time ?? r.zaman,
    kind: (kind && LEGACY_KINDS[kind]) || kind,
    ...((r.name ?? r.ad) !== undefined ? { name: r.name ?? r.ad } : {}),
    record: r.record ?? r.kayit,
  };
}

type VersionRecord = { time: number; kind: VersionKind; name?: string; record: unknown };
type VersionHistory = { versions: VersionRecord[] };

export type VersionSummary = {
  time: number;
  kind: VersionKind;
  name?: string;
  title: string;
  page: number;
  block: number;
};

function historyKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k?.startsWith(HISTORY_PREFIX)) keys.push(k);
  }
  return keys;
}

function readHistory(id: string): VersionHistory {
  try {
    const raw = JSON.parse(window.localStorage.getItem(`${HISTORY_PREFIX}${id}`) ?? "null") as
      | (Partial<VersionHistory> & { surumler?: unknown[] })
      | null;
    if (!raw || typeof raw !== "object") return { versions: [] };
    const list = Array.isArray(raw.versions) ? raw.versions : Array.isArray(raw.surumler) ? raw.surumler : [];
    const versions = list
      .map(upgradeVersionRecord)
      .filter(
        (s): s is VersionRecord =>
          !!s && typeof s === "object" && typeof (s as VersionRecord).time === "number" && "record" in s,
      );
    return { versions };
  } catch {
    // Unreadable history counts as empty; it never blocks saving the site.
    return { versions: [] };
  }
}

/**
 * Thins out a history over the limit. Unnamed versions go first; if there
 * are several versions from the same day, that day's oldest, otherwise the
 * oldest version. At least one state of every day stays for a long time:
 * "last week's state" can be found too.
 */
export function thinHistory<T extends { time: number; kind: VersionKind }>(versions: T[], limit = VERSION_LIMIT): T[] {
  const list = [...versions].sort((a, b) => b.time - a.time);
  const day = (t: number) => new Date(t).toDateString();
  while (list.length > limit) {
    const unnamed = list.filter((s) => s.kind !== "named");
    const candidate = unnamed.length ? unnamed : list;
    const counter = new Map<string, number>();
    for (const s of candidate) counter.set(day(s.time), (counter.get(day(s.time)) ?? 0) + 1);
    // The list is newest to oldest; searching from the end finds the oldest.
    const crowded = [...candidate].reverse().find((s) => (counter.get(day(s.time)) ?? 0) > 1);
    const toDiscard = crowded ?? candidate[candidate.length - 1];
    list.splice(list.indexOf(toDiscard), 1);
  }
  return list;
}

/** Writes the history; if the quota is full, drops the oldest versions and tries again. */
function writeHistory(id: string, history: VersionHistory): boolean {
  let versions = thinHistory(history.versions);
  for (;;) {
    try {
      window.localStorage.setItem(`${HISTORY_PREFIX}${id}`, JSON.stringify({ ...history, versions }));
      return true;
    } catch (err) {
      if (!isQuotaError(err) || !versions.length) {
        console.warn("[storage] could not write the version history", err);
        return false;
      }
      versions = versions.slice(0, -1);
    }
  }
}

/**
 * A small summary read on every save, under a key separate from the
 * history itself: for saves that take no version (most of them), the
 * thirty-version history is not read.
 */
const HISTORY_SUMMARY_PREFIX = "kiln:gecmis-ozet:";
type HistorySummary = { lastSaved?: number; lastVersion?: number };

function readSummary(id: string): HistorySummary {
  try {
    const o = JSON.parse(window.localStorage.getItem(`${HISTORY_SUMMARY_PREFIX}${id}`) ?? "null") as
      | (HistorySummary & { sonKayit?: unknown; sonSurum?: unknown })
      | null;
    // lastSaved / lastVersion: keys written by older versions.
    const lastSaved = o?.lastSaved ?? o?.sonKayit;
    const lastVersion = o?.lastVersion ?? o?.sonSurum;
    return {
      lastSaved: typeof lastSaved === "number" ? lastSaved : undefined,
      lastVersion: typeof lastVersion === "number" ? lastVersion : undefined,
    };
  } catch {
    return {};
  }
}

function writeSummary(id: string, summary: HistorySummary): void {
  try {
    window.localStorage.setItem(`${HISTORY_SUMMARY_PREFIX}${id}`, JSON.stringify(summary));
  } catch {
    // If it cannot be written, the next save reconsiders the history; no harm.
  }
}

/** Two versions taken at the same moment must not carry the same time: the time is the version's id. */
function uniqueTimestamp(versions: VersionRecord[], time: number): number {
  let z = time;
  while (versions.some((s) => s.time === z)) z += 1;
  return z;
}

/** After a save: if the state being written over is needed, it goes into the history. */
function addToHistory(id: string, prev: unknown, updated: unknown, now = Date.now()): void {
  try {
    const summary = readSummary(id);
    const isDue = summary.lastVersion === undefined || now - summary.lastVersion >= VERSION_INTERVAL;
    if (isDue && prev !== undefined) {
      const prevText = JSON.stringify(prev);
      if (prevText !== JSON.stringify(updated)) {
        const history = readHistory(id);
        const last = history.versions[0];
        // A state equal to the last version does not go in again (e.g. went back to a version and edited right away).
        if (!last || JSON.stringify(last.record) !== prevText) {
          const time = uniqueTimestamp(history.versions, summary.lastSaved ?? now);
          history.versions.unshift({ time, kind: "auto", record: prev });
          writeHistory(id, history);
        }
        summary.lastVersion = now;
      }
    }
    summary.lastSaved = now;
    writeSummary(id, summary);
  } catch (err) {
    console.warn("[storage] could not update the version history", err);
  }
}

/** For the site in the record: the page count and the block count (shared blocks once). */
function summarize(record: unknown): { title: string; page: number; block: number } {
  const k = record as { meta?: { title?: unknown }; pages?: { nodes?: { id?: unknown }[] }[] } | null;
  const pages = Array.isArray(k?.pages) ? k.pages : [];
  const ids = new Set<unknown>();
  for (const p of pages) for (const n of Array.isArray(p?.nodes) ? p.nodes : []) ids.add(n?.id);
  const title = k?.meta?.title;
  return { title: typeof title === "string" ? title : "", page: pages.length, block: ids.size };
}

/** The site's versions, newest to oldest. */
export function listVersions(id: string): VersionSummary[] {
  if (!available()) return [];
  return readHistory(id).versions.map((s) => ({
    time: s.time,
    kind: KINDS.includes(s.kind) ? s.kind : "auto",
    name: typeof s.name === "string" && s.name.trim() ? s.name : undefined,
    ...summarize(s.record),
  }));
}

/**
 * Adds the site's current saved state to the history: the user's named
 * version, or the state before going back to a version. False if there is
 * no record (a site never saved).
 */
export function takeVersion(id: string, kind: Exclude<VersionKind, "auto">, name?: string): boolean {
  if (!available()) return false;
  const record = readAll()[id];
  if (record === undefined) return false;
  const history = readHistory(id);
  const cleanName = name?.trim().slice(0, 60) || undefined;
  const last = history.versions[0];
  if (last && last.kind === kind && last.name === cleanName && JSON.stringify(last.record) === JSON.stringify(record)) {
    return true;
  }
  const now = Date.now();
  history.versions.unshift({ time: uniqueTimestamp(history.versions, now), kind, name: cleanName, record });
  if (!writeHistory(id, history)) return false;
  // The save right after must not add the same state again as an automatic version.
  writeSummary(id, { ...readSummary(id), lastVersion: now });
  return true;
}

/**
 * A version's site; null if it does not pass the schema. Images come
 * back as references; whoever shows them waits for loadImages. The
 * id is always the site's own id: a version does not open another record.
 */
export function versionSite(id: string, time: number): Site | null {
  if (!available()) return null;
  const version = readHistory(id).versions.find((s) => s.time === time);
  if (!version) return null;
  const result = SiteSchema.safeParse(version.record);
  if (!result.success) {
    console.warn("[storage] the version did not pass the schema", result.error.issues);
    return null;
  }
  return { ...result.data, id };
}

/** Deletes a version from the history. */
export function deleteVersion(id: string, time: number): boolean {
  if (!available()) return false;
  const history = readHistory(id);
  const remaining = history.versions.filter((s) => s.time !== time);
  if (remaining.length === history.versions.length) return true;
  return writeHistory(id, { ...history, versions: remaining });
}

/* ---------------------------------------------------- editor preferences */

/**
 * The language preference is not site data but a browser preference: the
 * downloaded repo does not know which language the editor was used in.
 * It is still written here because the word "localStorage" must not
 * appear in the rest of the app — this file is the boundary. The site API
 * (loadSite/saveSite/listSites) did not change.
 */
const LANG_KEY = "kiln:lang";

export function loadLang(): string | null {
  if (!available()) return null;
  try {
    return window.localStorage.getItem(LANG_KEY);
  } catch {
    return null;
  }
}

export function saveLang(lang: string): void {
  if (!available()) return;
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // If the preference cannot be saved, carry on: it stays in memory for the session.
  }
}

/** The raw key, for the second-tab warning and outside changes. */
export const SITES_STORAGE_KEY = SITES_KEY;

/**
 * Did another tab's storage write change this site?
 *
 * The second-tab warning listened at the key level: it also appeared while
 * DIFFERENT sites were edited in two tabs, even though every save rereads
 * storage before writing, so they do not overwrite each other. The warning
 * only makes sense if the open site's record changed. A value that cannot
 * be read counts as "changed", to be safe.
 */
export function siteChanged(id: string, old: string | null, updated: string | null): boolean {
  const parse = (raw: string | null): unknown => {
    if (!raw) return undefined;
    const map: unknown = JSON.parse(raw);
    return map && typeof map === "object" ? (map as Record<string, unknown>)[id] : undefined;
  };
  try {
    return JSON.stringify(parse(old)) !== JSON.stringify(parse(updated));
  } catch {
    return true;
  }
}
