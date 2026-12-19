import assert from "node:assert/strict";
import test, { afterEach, beforeEach } from "node:test";

/**
 * Version history (lib/storage.ts): when a save writes over a state and
 * ten minutes have passed since the last version, the state being written
 * over goes into the history. The clock is moved by hand; storage is faked
 * as in storage.test.mjs.
 */

class FakeStorage {
  constructor() {
    this.map = new Map();
    this.quota = Infinity;
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    const s = String(v);
    if (s.length > this.quota) {
      const e = new Error("quota");
      e.name = "QuotaExceededError";
      throw Object.assign(e, { code: 22 });
    }
    this.map.set(k, s);
  }
  removeItem(k) {
    this.map.delete(k);
  }
  get length() {
    return this.map.size;
  }
  key(i) {
    return [...this.map.keys()][i] ?? null;
  }
}

const MINUTE = 60 * 1000;
const originalNow = Date.now;
let hours;
let store;
let storage;

beforeEach(async () => {
  store = new FakeStorage();
  globalThis.window = { localStorage: store };
  globalThis.crypto ??= { randomUUID: () => "uuid-" + Math.random().toString(16).slice(2) };
  hours = new Date(2026, 11, 15, 9, 0).getTime();
  Date.now = () => hours;
  storage = await import(`../.test-build/lib/storage.js?t=${Math.random()}`);
});

afterEach(() => {
  Date.now = originalNow;
});

const site = (title, blocks = 0) => ({
  id: "s1",
  version: 2,
  meta: { title: title, description: "d", lang: "tr" },
  tokens: {
    colors: { bg: "#fff", fg: "#000", muted: "#666", primary: "#000", primaryFg: "#fff", border: "#eee" },
    font: { heading: "inter", body: "inter" },
    scale: { h1: 65, h2: 33, h3: 21, body: 17 },
    radius: 8,
    spacing: "normal",
  },
  pages: [
    {
      slug: "",
      title: "Ana sayfa",
      nodes: Array.from({ length: blocks }, (_, i) => ({ id: `b${i}`, type: "CTA", props: { title: `B${i}` } })),
    },
  ],
});

const save = (title, minutes = 1, blocks = 0) => {
  hours += minutes * MINUTE;
  assert.deepEqual(storage.saveSite(site(title, blocks)), { ok: true });
};

test("the first save takes no version; the second keeps the first state, its time is when that state was saved", () => {
  save("A");
  const first = hours;
  assert.deepEqual(storage.listVersions("s1"), []);
  save("B");
  const l = storage.listVersions("s1");
  assert.equal(l.length, 1);
  assert.equal(l[0].title, "A");
  assert.equal(l[0].time, first);
  assert.equal(l[0].kind, "auto");
});

test("no new automatic version before ten minutes; after that, the state being written over goes in", () => {
  save("A");
  save("B");
  save("C", 3);
  save("D", 3);
  assert.deepEqual(
    storage.listVersions("s1").map((s) => s.title),
    ["A"],
  );
  save("E", 5);
  assert.deepEqual(
    storage.listVersions("s1").map((s) => s.title),
    ["D", "A"],
  );
});

test("when editing starts the next day, yesterday's last state is kept", () => {
  save("A");
  save("B");
  save("dunku son", 30);
  const yesterday = hours;
  save("bugun", 24 * 60);
  const l = storage.listVersions("s1");
  assert.equal(l[0].title, "dunku son");
  assert.equal(l[0].time, yesterday);
});

test("an unchanged save adds no version", () => {
  save("A");
  save("A", 20);
  assert.deepEqual(storage.listVersions("s1"), []);
});

test("going back to a version: the site returns to that state with the same id; the summary counts pages and blocks", () => {
  save("A", 1, 3);
  save("B", 1, 1);
  const [version] = storage.listVersions("s1");
  assert.equal(version.page, 1);
  assert.equal(version.block, 3);
  const back = storage.versionSite("s1", version.time);
  assert.equal(back.id, "s1");
  assert.equal(back.meta.title, "A");
  assert.equal(back.pages[0].nodes.length, 3);
  assert.equal(storage.versionSite("s1", 1), null);
});

test("a named version and the pre-restore version keep the current saved state; no automatic version is added right after", () => {
  save("A");
  assert.equal(storage.takeVersion("s1", "named", "  Teklif öncesi  "), true);
  assert.equal(storage.takeVersion("s1", "restore"), true);
  save("B", 1);
  const l = storage.listVersions("s1");
  assert.deepEqual(
    l.map((s) => [s.kind, s.name, s.title]),
    [
      ["restore", undefined, "A"],
      ["named", "Teklif öncesi", "A"],
    ],
  );
  // Two versions taken at the same moment have different times: the time is the version's id.
  assert.notEqual(l[0].time, l[1].time);
  assert.equal(storage.takeVersion("missing", "named"), false);
});

test("past the limit, the same day's extras go first; one state per day and the named versions stay", () => {
  const day = 24 * 60 * MINUTE;
  const t0 = new Date(2026, 11, 1, 9, 0).getTime();
  const versions = [];
  // A named version five days ago, a single version four days ago, 40 versions today.
  versions.push({ time: t0, kind: "named" });
  versions.push({ time: t0 + day, kind: "auto" });
  for (let i = 0; i < 40; i++) versions.push({ time: t0 + 5 * day + i * 11 * MINUTE, kind: "auto" });
  const remaining = storage.thinHistory(versions, 30);
  assert.equal(remaining.length, 30);
  assert.ok(remaining.some((s) => s.time === t0), "the named version stayed");
  assert.ok(remaining.some((s) => s.time === t0 + day), "the single day's version stayed");
  // Today's newest versions stay, the oldest go.
  assert.equal(remaining[0].time, t0 + 5 * day + 39 * 11 * MINUTE);
  assert.ok(!remaining.some((s) => s.time === t0 + 5 * day));
});

test("when the history hits the quota the site is still saved, and the history is trimmed from the oldest", () => {
  save("A", 1, 50);
  for (let i = 0; i < 6; i++) save(`S${i}`, 11, 50);
  const once = storage.listVersions("s1").length;
  assert.ok(once >= 6);
  // The history key no longer fits, but a single site does.
  store.quota = store.getItem("kiln:sites").length * 3;
  save("son", 11, 50);
  assert.equal(storage.loadSite()?.meta.title, "son");
  const after = storage.listVersions("s1");
  assert.ok(after.length < once + 1 && after.length > 0, `${after.length}`);
  assert.equal(after[0].title, "S5");
});

test("when a site is deleted its history is deleted too; versions can be deleted one by one", () => {
  save("A");
  save("B", 11);
  save("C", 11);
  const [first] = storage.listVersions("s1");
  storage.deleteVersion("s1", first.time);
  assert.deepEqual(
    storage.listVersions("s1").map((s) => s.title),
    ["A"],
  );
  storage.deleteSite("s1");
  assert.deepEqual(storage.listVersions("s1"), []);
  assert.ok(![...store.map.keys()].some((k) => k.includes("s1")));
});

test("an unreadable history does not block the save", () => {
  store.setItem("kiln:gecmis:s1", "{bozuk");
  save("A");
  save("B", 11);
  assert.equal(storage.loadSite()?.meta.title, "B");
  assert.deepEqual(
    storage.listVersions("s1").map((s) => s.title),
    ["A"],
  );
});
