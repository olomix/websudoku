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
