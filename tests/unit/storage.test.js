import { beforeEach, describe, expect, it } from "vitest";
import { KEYS, read, remove, write } from "../../web/js/storage.js";

class MemoryStorage {
  constructor() { this.m = new Map(); this.fail = false; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { if (this.fail) throw new Error("QuotaExceededError"); this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

describe("storage", () => {
  let ls;
  beforeEach(() => {
    ls = new MemoryStorage();
    globalThis.localStorage = ls;
  });

  it("round-trips a versioned value", () => {
    expect(write(KEYS.settings, { theme: "dark" })).toBe(true);
    expect(JSON.parse(ls.getItem(KEYS.settings)).v).toBe(1);
    expect(read(KEYS.settings)).toEqual({ theme: "dark" });
  });

  it("returns null for a missing key", () => {
    expect(read(KEYS.game)).toBeNull();
  });

  it("deletes corrupt JSON and unknown versions", () => {
    ls.setItem(KEYS.game, "{nope");
    expect(read(KEYS.game)).toBeNull();
    expect(ls.getItem(KEYS.game)).toBeNull();
    ls.setItem(KEYS.best, JSON.stringify({ v: 99, times: {} }));
    expect(read(KEYS.best)).toBeNull();
    expect(ls.getItem(KEYS.best)).toBeNull();
  });

  it("does not throw when a write fails", () => {
    ls.fail = true;
    expect(write(KEYS.game, { a: 1 })).toBe(false);
  });

  it("works without any storage", () => {
    delete globalThis.localStorage;
    expect(read(KEYS.game)).toBeNull();
    expect(write(KEYS.game, {})).toBe(false);
    expect(() => remove(KEYS.game)).not.toThrow();
  });
});

describe("save revisions across tabs", () => {
  const game = (n) => ({ toJSON: () => ({ puzzleId: n }) });

  it("a tab that has not seen a newer save does not overwrite it", async () => {
    const mem = new Map();
    globalThis.localStorage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, v),
      removeItem: (k) => mem.delete(k),
    };
    // Each "tab" is a fresh module instance with its own revision.
    const tabA = await import(`../../web/js/storage.js?tab=a`);
    const tabB = await import(`../../web/js/storage.js?tab=b`);
    tabA.loadGame();
    tabB.loadGame();
    expect(tabB.saveGame(game(2))).toBe(true);
    expect(tabA.isStale()).toBe(true);
    expect(tabA.saveGame(game(1))).toBe(false);
    expect(tabA.loadGame().puzzleId).toBe(2);
    expect(tabA.isStale()).toBe(false);
    expect(tabA.saveGame(game(3))).toBe(true);
    expect(tabB.saveGame(game(4))).toBe(false);
    expect(tabB.saveGame(game(5), { force: true })).toBe(true);
    expect(tabA.loadGame().puzzleId).toBe(5);
  });
});

describe("peek and markRead", () => {
  it("peeking does not make a stale tab current; markRead does", async () => {
    const mem = new Map();
    globalThis.localStorage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, v),
      removeItem: (k) => mem.delete(k),
    };
    const tabA = await import(`../../web/js/storage.js?tab=c`);
    const tabB = await import(`../../web/js/storage.js?tab=d`);
    tabB.saveGame({ toJSON: () => ({ puzzleId: 7 }) });
    const saved = tabA.peekGame();
    expect(saved.puzzleId).toBe(7);
    expect(tabA.isStale()).toBe(true);
    expect(tabA.saveGame({ toJSON: () => ({ puzzleId: 1 }) })).toBe(false);
    tabA.markRead(saved.rev);
    expect(tabA.isStale()).toBe(false);
  });
});

describe("input mode setting", () => {
  const useMemory = () => {
    const m = new Map();
    globalThis.localStorage = {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, v),
      removeItem: (k) => m.delete(k),
    };
  };

  it("round-trips auto and keeps the older values", async () => {
    const { loadSettings, saveSettings } = await import("../../web/js/storage.js");
    useMemory();
    for (const mode of ["auto", "candidate", "value"]) {
      saveSettings({ theme: "auto", highlightConflicts: true, inputMode: mode });
      expect(loadSettings().inputMode).toBe(mode);
    }
  });

  it("loads an unknown mode as value", async () => {
    const { loadSettings } = await import("../../web/js/storage.js");
    useMemory();
    localStorage.setItem("ws:v1:settings", JSON.stringify({ v: 1, inputMode: "turbo" }));
    expect(loadSettings().inputMode).toBe("value");
  });
});

describe("solved list", () => {
  let mem;
  beforeEach(() => {
    mem = new Map();
    globalThis.localStorage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, v),
      removeItem: (k) => mem.delete(k),
    };
  });

  it("round-trips the last result per puzzle", async () => {
    const { getSolved, hasSolved, recordSolved } = await import("../../web/js/storage.js");
    expect(hasSolved(100001)).toBe(false);
    recordSolved({ puzzleId: 100001, timeMs: 5000, label: "clean", date: "2026-11-30" });
    recordSolved({ puzzleId: 100001, timeMs: 4000, label: "replay", date: "2026-11-30" });
    expect(getSolved(100001)).toEqual({ label: "replay", timeMs: 4000, date: "2026-11-30" });
    expect(hasSolved(100001)).toBe(true);
    expect(hasSolved(100002)).toBe(false);
  });

  it("counts an older best time as solved", async () => {
    const { getSolved, hasSolved } = await import("../../web/js/storage.js");
    mem.set("ws:v1:best", JSON.stringify({ v: 1, times: { 300042: { timeMs: 1, date: "2026-11-01" } } }));
    expect(getSolved(300042)).toBeNull();
    expect(hasSolved(300042)).toBe(true);
  });

  it("ignores corrupt entries", async () => {
    const { getSolved, hasSolved } = await import("../../web/js/storage.js");
    mem.set("ws:v1:solved", JSON.stringify({ v: 1, results: { 1: { label: "weird", timeMs: 5 } } }));
    expect(getSolved(1)).toBeNull();
    expect(hasSolved(1)).toBe(false);
    mem.set("ws:v1:solved", "{broken");
    expect(getSolved(1)).toBeNull();
  });
});

describe("saved boards", () => {
  let ls;
  beforeEach(() => {
    ls = new MemoryStorage();
    globalThis.localStorage = ls;
  });

  const empty = { values: new Array(81).fill(0), candidates: new Array(81).fill(0) };
  const boardOf = async (puzzleId) =>
    (await import("../../web/js/core/board-string.js")).encodeBoard({ puzzleId, ...empty });
  const t = (n) => new Date(Date.UTC(2026, 11, 1, 10, n));

  it("lists saves newest first, and a replaced name moves to the top", async () => {
    const { listSaves, putSave } = await import("../../web/js/storage.js");
    expect(listSaves()).toEqual([]);
    expect(putSave("a", await boardOf(100001), t(1))).toBe(true);
    expect(putSave("b", await boardOf(200002), t(2))).toBe(true);
    expect(listSaves().map((e) => e.name)).toEqual(["b", "a"]);
    expect(putSave("a", await boardOf(300003), t(3))).toBe(true);
    const list = listSaves();
    expect(list.map((e) => e.name)).toEqual(["a", "b"]);
    expect(list[0]).toEqual({ name: "a", board: await boardOf(300003), savedAt: t(3).toISOString() });
  });

  it("finds and deletes by the trimmed name", async () => {
    const { deleteSave, findSave, listSaves, putSave } = await import("../../web/js/storage.js");
    putSave("  lunch ", await boardOf(100001));
    expect(findSave("lunch")?.name).toBe("lunch");
    expect(findSave(" lunch")?.name).toBe("lunch");
    expect(deleteSave("lunch ")).toBe(true);
    expect(findSave("lunch")).toBeNull();
    expect(listSaves()).toEqual([]);
  });

  it("limits names to 40 characters and refuses a blank name", async () => {
    const { listSaves, putSave } = await import("../../web/js/storage.js");
    expect(putSave("x".repeat(50), await boardOf(100001))).toBe(true);
    expect(listSaves()[0].name).toBe("x".repeat(40));
    expect(putSave("   ", await boardOf(100001))).toBe(false);
    expect(listSaves()).toHaveLength(1);
  });

  it("drops an entry whose board does not decode and deletes a corrupt key", async () => {
    const { listSaves } = await import("../../web/js/storage.js");
    const good = { name: "ok", board: await boardOf(100001), savedAt: t(1).toISOString() };
    ls.setItem(KEYS.saves, JSON.stringify({ v: 1, saves: [
      { name: "bad", board: "ws1.nope", savedAt: t(2).toISOString() }, good, null] }));
    expect(listSaves()).toEqual([good]);
    ls.setItem(KEYS.saves, "{broken");
    expect(listSaves()).toEqual([]);
    expect(ls.getItem(KEYS.saves)).toBeNull();
  });

  it("returns false when the write fails", async () => {
    const { deleteSave, listSaves, putSave } = await import("../../web/js/storage.js");
    putSave("keep", await boardOf(100001));
    ls.fail = true;
    expect(putSave("new", await boardOf(200002))).toBe(false);
    expect(deleteSave("keep")).toBe(false);
    expect(listSaves().map((e) => e.name)).toEqual(["keep"]);
  });
});
