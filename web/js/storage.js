// @ts-check
/**
 * Versioned, failure-safe device storage (contracts/storage.md).
 * A value that does not parse or has an unknown version is deleted.
 */
import { decodeBoard } from "./core/board-string.js";

export const VERSION = 1;
export const KEYS = /** @type {const} */ ({
  game: "ws:v1:game",
  best: "ws:v1:best",
  settings: "ws:v1:settings",
  solved: "ws:v1:solved",
  saves: "ws:v1:saves",
});

/** @returns {Storage | null} */
function backend() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {string} key
 * @returns {any} the stored object without its `v` field, or null
 */
export function read(key) {
  const ls = backend();
  if (!ls) return null;
  let raw;
  try {
    raw = ls.getItem(key);
  } catch {
    return null;
  }
  if (raw == null) return null;
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj === "object" && obj.v === VERSION) {
      const { v: _v, ...rest } = obj;
      return rest;
    }
  } catch {
    // fall through: corrupt value
  }
  remove(key);
  return null;
}

/**
 * @param {string} key
 * @param {object} value
 * @returns {boolean} false when the write failed (quota, private mode)
 */
export function write(key, value) {
  const ls = backend();
  if (!ls) return false;
  try {
    ls.setItem(key, JSON.stringify({ v: VERSION, ...value }));
    return true;
  } catch {
    return false;
  }
}

/** @param {string} key */
export function remove(key) {
  try {
    backend()?.removeItem(key);
  } catch {
    // storage unavailable: nothing to remove
  }
}

/**
 * @typedef {{ theme: "auto" | "light" | "dark", highlightConflicts: boolean, inputMode: "value" | "candidate" | "auto" }} Settings
 */

/** @type {Settings} */
export const DEFAULT_SETTINGS = { theme: "auto", highlightConflicts: true, inputMode: "value" };

/** @returns {Settings} */
export function loadSettings() {
  const s = read(KEYS.settings) ?? {};
  return {
    theme: ["auto", "light", "dark"].includes(s.theme) ? s.theme : DEFAULT_SETTINGS.theme,
    highlightConflicts: typeof s.highlightConflicts === "boolean"
      ? s.highlightConflicts : DEFAULT_SETTINGS.highlightConflicts,
    inputMode: ["candidate", "auto"].includes(s.inputMode) ? s.inputMode : "value",
  };
}

/** @param {Settings} s */
export const saveSettings = (s) => write(KEYS.settings, s);

/**
 * Revision of the save this tab last read or wrote. Every save increments
 * the stored `rev`; a tab whose revision is older than the stored one is
 * stale and must not overwrite the newer game another tab saved.
 */
let ownRev = 0;

const storedRev = () => {
  const rev = read(KEYS.game)?.rev;
  return Number.isInteger(rev) ? rev : 0;
};

/** @returns {any} the saved game object, or null */
export function loadGame() {
  const saved = read(KEYS.game);
  ownRev = Number.isInteger(saved?.rev) ? saved.rev : 0;
  return saved;
}

/** The saved game without taking its revision as read. */
export const peekGame = () => read(KEYS.game);

/**
 * Record that this tab now holds the save with this revision.
 * @param {unknown} rev
 */
export function markRead(rev) {
  if (Number.isInteger(rev)) ownRev = Math.max(ownRev, /** @type {number} */ (rev));
}

/** True when another tab saved a newer game than this tab has. */
export const isStale = () => storedRev() > ownRev;

/**
 * @param {{ toJSON(): object }} game
 * @param {{ force?: boolean }} [opts] force: the player started this game
 *   here on purpose, so it replaces whatever another tab saved
 * @returns {boolean} false when skipped (stale tab) or the write failed
 */
export function saveGame(game, { force = false } = {}) {
  const current = storedRev();
  if (current > ownRev && !force) return false;
  ownRev = current + 1;
  return write(KEYS.game, { ...game.toJSON(), rev: ownRev });
}

/**
 * @param {number} puzzleId
 * @returns {{ timeMs: number, date: string } | null}
 */
export function getBest(puzzleId) {
  const t = read(KEYS.best)?.times?.[puzzleId];
  return t && Number.isFinite(t.timeMs) ? t : null;
}

/**
 * Store a result as personal best when it is clean and faster.
 * @param {{ puzzleId: number, timeMs: number, label: string, date: string }} r
 * @returns {{ best: { timeMs: number, date: string } | null, improved: boolean }}
 */
export function recordBest(r) {
  const times = read(KEYS.best)?.times ?? {};
  const prev = times[r.puzzleId] ?? null;
  if (r.label !== "clean" || (prev && prev.timeMs <= r.timeMs)) {
    return { best: prev, improved: false };
  }
  const best = { timeMs: r.timeMs, date: r.date };
  write(KEYS.best, { times: { ...times, [r.puzzleId]: best } });
  return { best, improved: true };
}

/**
 * @typedef {{ label: "clean" | "assisted" | "replay", timeMs: number, date: string }} SolvedResult
 */

/**
 * The last result stored for a solved puzzle, or null.
 * @param {number} puzzleId
 * @returns {SolvedResult | null}
 */
export function getSolved(puzzleId) {
  const r = read(KEYS.solved)?.results?.[puzzleId];
  const ok = r && ["clean", "assisted", "replay"].includes(r.label) && Number.isFinite(r.timeMs);
  return ok ? r : null;
}

/**
 * Remember a solved puzzle with its result (the last one wins).
 * @param {{ puzzleId: number, timeMs: number, label: SolvedResult["label"], date: string }} r
 */
export function recordSolved(r) {
  const results = read(KEYS.solved)?.results ?? {};
  write(KEYS.solved, {
    results: { ...results, [r.puzzleId]: { label: r.label, timeMs: r.timeMs, date: r.date } },
  });
}

/**
 * True when this device solved the puzzle before. A best time saved before
 * the solved list existed counts too (game-completion spec).
 * @param {number} puzzleId
 */
export const hasSolved = (puzzleId) => getSolved(puzzleId) !== null || getBest(puzzleId) !== null;

/**
 * @typedef {{ name: string, board: string, savedAt: string }} SavedBoard
 */

export const MAX_SAVE_NAME = 40;

/**
 * The name a save is stored under: trimmed, at most 40 characters.
 * @param {unknown} name
 */
export const saveName = (name) => String(name ?? "").trim().slice(0, MAX_SAVE_NAME);

/**
 * Named boards on this device, newest first (board-saves spec). An entry
 * whose board string no longer decodes is dropped.
 * @returns {SavedBoard[]}
 */
export function listSaves() {
  const saves = read(KEYS.saves)?.saves;
  if (!Array.isArray(saves)) return [];
  return saves.filter((e) => e && typeof e.name === "string" && e.name !== "" &&
    typeof e.savedAt === "string" && decodeBoard(e.board).ok);
}

/** @param {unknown} name @returns {SavedBoard | null} */
export function findSave(name) {
  const n = saveName(name);
  return listSaves().find((e) => e.name === n) ?? null;
}

/**
 * Store a board string under a name; a save with that name is replaced and
 * moves to the top.
 * @param {unknown} name
 * @param {string} board
 * @param {Date} [now]
 * @returns {boolean} false for an empty name or a failed write
 */
export function putSave(name, board, now = new Date()) {
  const n = saveName(name);
  if (!n) return false;
  const rest = listSaves().filter((e) => e.name !== n);
  return write(KEYS.saves, { saves: [{ name: n, board, savedAt: now.toISOString() }, ...rest] });
}

/**
 * @param {unknown} name
 * @returns {boolean} false when the write failed
 */
export function deleteSave(name) {
  const n = saveName(name);
  return write(KEYS.saves, { saves: listSaves().filter((e) => e.name !== n) });
}
