// @ts-check
/**
 * Start-up and wiring: address → puzzle → game → views.
 */
import { decodeBoard, encodeBoard } from "./core/board-string.js";
import { getPuzzle, parseId, randomId } from "./core/catalog.js";
import { Game } from "./core/game.js";
import { colOf, parseGrid, rowOf } from "./core/grid.js";
import { buildResult, copyText, puzzleLink, readText, shareText } from "./core/share.js";
import { solve } from "./core/solver.js";
import { formatTime } from "./core/timer.js";
import * as storage from "./storage.js";
import { createBoard } from "./ui/board.js";
import * as dialogs from "./ui/dialogs.js";
import { createHeader } from "./ui/header.js";
import { bindKeyboard } from "./ui/input.js";
import { createKeypad } from "./ui/keypad.js";
import { createSolvedPanel } from "./ui/solved-panel.js";

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));

const settings = storage.loadSettings();
/** @type {Game} */
let game;
/** @type {number | null} */
let selected = null;
/** Cells marked by the last check; cleared when the cell is edited. */
let wrong = new Set();
let message = "";

const board = createBoard($("board"), (i) => {
  selected = i;
  render();
});
const keypad = createKeypad($("keypad"), {
  digit: (d) => enterDigit(d, false),
  clear: () => edit(() => selected !== null && game.clear(selected)),
  toggleMode,
  undo: () => undoRedo("undo"),
  redo: () => undoRedo("redo"),
  checkpoint: makeCheckpoint,
  rollback: (b) => edit(() => game.rollback(b)),
});
const solvedPanel = createSolvedPanel($("solved-panel"), {
  newPuzzle: () => void openRandom(game.level),
  share: () => void copy(shareText(solvedResult(), puzzleLink(game.puzzleId)), "Result copied."),
  playAgain,
});
const header = createHeader($("header"), {
  level: (l) => void openRandom(l),
  goto: (input) => void openById(input),
  togglePause,
  check,
  copyLink,
  save: () => openSave(),
  load: () => openLoad(),
  theme: (t) => {
    settings.theme = t;
    applyTheme();
    storage.saveSettings(settings);
    render();
  },
  highlightConflicts: (on) => {
    settings.highlightConflicts = on;
    storage.saveSettings(settings);
    render();
  },
});
bindKeyboard({
  move,
  digit: enterDigit,
  clear: () => edit(() => selected !== null && game.clear(selected)),
  undo: () => undoRedo("undo"),
  redo: () => undoRedo("redo"),
  toggleMode,
  togglePause,
}, () => !dialogs.isOpen() && Boolean(game));
$("resume").addEventListener("click", togglePause);

function applyTheme() {
  if (settings.theme === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = settings.theme;
}

/** @param {string} text */
function say(text) {
  message = text;
  $("message").textContent = text;
}

function render() {
  if (!game) return;
  board.render({
    values: game.values,
    candidates: game.candidates,
    givens: game.givens,
    selected,
    conflicts: settings.highlightConflicts ? game.conflicts() : new Set(),
    wrong,
    paused: game.status === "paused",
  });
  $("paused-cover").hidden = game.status !== "paused";
  const solved = game.status === "solved";
  // A solved board takes no input, so the keypad gives way to the panel.
  $("keypad").hidden = solved;
  solvedPanel.render(solved
    ? { ...solvedResult(), bestMs: storage.getBest(game.puzzleId)?.timeMs ?? null }
    : null);
  keypad.render({
    mode: settings.inputMode,
    canUndo: game.status === "playing" && game.history.length > 0,
    canRedo: game.status === "playing" && game.future.length > 0,
    playing: game.status === "playing",
    checkpoints: game.checkpoints,
    currentCheckpoint: game.currentCheckpoint(),
  });
  header.render({
    level: game.level,
    puzzleId: game.puzzleId,
    status: game.status,
    theme: settings.theme,
    highlightConflicts: settings.highlightConflicts,
  });
  header.setClock(formatTime(game.elapsedMs));
}

function tick() {
  if (game) header.setClock(formatTime(game.elapsedMs));
  requestAnimationFrame(tick);
}

/** @param {number} dRow @param {number} dCol */
function move(dRow, dCol) {
  if (selected === null) {
    selected = 40;
  } else {
    const r = Math.min(8, Math.max(0, rowOf(selected) + dRow));
    const c = Math.min(8, Math.max(0, colOf(selected) + dCol));
    selected = r * 9 + c;
  }
  render();
}

/**
 * Run one edit; afterwards save, refresh and react to completion.
 * @param {() => boolean | number[] | null} fn true: the selected cell
 *   changed; else the changed cells
 */
function edit(fn) {
  if (game.status !== "playing") return;
  if (storage.isStale()) {
    // Another tab saved a newer game: drop this move and load that game, so
    // the old board cannot overwrite it (contracts/storage.md).
    void adoptSaved();
    return;
  }
  const changed = fn();
  if (changed === false || changed === null) return;
  if (Array.isArray(changed)) changed.forEach((i) => wrong.delete(i));
  else if (selected !== null) wrong.delete(selected);
  storage.saveGame(game);
  if (message) say("");
  render();
  afterEdit();
}

/** @param {number} d @param {boolean} asCandidate */
function enterDigit(d, asCandidate) {
  if (selected === null) return;
  const i = selected;
  // Shift + digit always edits notes, whatever the mode (cell-input spec).
  const mode = asCandidate ? "candidate" : settings.inputMode;
  edit(() => {
    if (mode === "candidate") return game.toggleCandidate(i, d);
    if (mode === "auto") return game.toggleAuto(i, d);
    return game.setValue(i, d);
  });
}

/** @param {"undo" | "redo"} which */
function undoRedo(which) {
  edit(() => game[which]());
}

/** Not an edit: the Check marks and the message stay. */
function makeCheckpoint() {
  if (storage.isStale()) {
    void adoptSaved();
    return;
  }
  if (!game.addCheckpoint()) return;
  storage.saveGame(game);
  render();
}

function afterEdit() {
  if (game.status === "solved") {
    complete();
  } else if (game.isFull()) {
    say("The grid is full, but something is wrong. Use Check to find it.");
  }
}

/**
 * The stored result of the shown solved puzzle. A game solved before the
 * solved list existed has none; then the label comes from the game itself.
 * @returns {import("./core/share.js").Result}
 */
function solvedResult() {
  const r = storage.getSolved(game.puzzleId);
  return {
    puzzleId: game.puzzleId,
    level: game.level,
    timeMs: r?.timeMs ?? game.elapsedMs,
    label: r?.label ?? (game.assisted ? "assisted" : "clean"),
    date: r?.date ?? new Date().toISOString().slice(0, 10),
  };
}

/** Start the shown puzzle again from its givens; its solve will be a replay. */
function playAgain() {
  // A solved game saved before the solved list existed is not in it, and an
  // assisted one has no best time either; record it so the replay is one.
  if (!storage.hasSolved(game.puzzleId)) storage.recordSolved(solvedResult());
  const p = { id: game.puzzleId, level: game.level, givens: game.givens.join("") };
  // A player request like New puzzle, so a pending load cannot replace it.
  void playerRequest(async (mine) => {
    if (mine === request) start(p);
  });
}

function complete() {
  // Read before recording this result, or every solve would be a replay.
  const replay = storage.hasSolved(game.puzzleId);
  const result = buildResult(game, { replay });
  const { best, improved } = storage.recordBest(result);
  storage.recordSolved(result);
  say(`Solved in ${formatTime(result.timeMs)}.`);
  // edit() rendered before this result was stored; draw the panel from it.
  render();
  showCompletion(result, best, improved);
}

/**
 * @param {import("./core/share.js").Result} result
 * @param {{ timeMs: number } | null} best
 * @param {boolean} improved
 */
function showCompletion(result, best, improved) {
  dialogs.showCompletion({
    result,
    best,
    improved,
    onShare: () => void copy(shareText(result, puzzleLink(result.puzzleId)), "Result copied.",
      () => showCompletion(result, best, improved)),
    onNew: () => void openRandom(game.level),
  });
}

/** @type {Record<string, "value" | "candidate" | "auto">} */
const NEXT_MODE = { value: "candidate", candidate: "auto", auto: "value" };

/** Notes: off → on → auto → off. */
function toggleMode() {
  settings.inputMode = NEXT_MODE[settings.inputMode] ?? "value";
  storage.saveSettings(settings);
  render();
}

function togglePause() {
  if (game.status === "playing") game.pause("user");
  else if (game.status === "paused") game.resume("user");
  else return;
  storage.saveGame(game);
  render();
}

function check() {
  if (game.status !== "playing") return;
  const found = game.check();
  wrong = new Set(found);
  storage.saveGame(game);
  say(found.length === 0 ? "No mistakes so far."
    : found.length === 1 ? "1 mistake." : `${found.length} mistakes.`);
  render();
}

/**
 * @param {string} text
 * @param {string} done message after a successful copy
 * @param {() => void} [back] reopens the dialog the fallback replaced
 */
async function copy(text, done, back) {
  if (await copyText(text)) say(done);
  else dialogs.showCopyFallback(text, back);
}

function copyLink() {
  void copy(puzzleLink(game.puzzleId), "Link copied.");
}

/** @param {{ id: number, level: 1|2|3|4, givens: string }} p */
function puzzleOf(p) {
  const givens = parseGrid(p.givens);
  const solution = /** @type {number[]} */ (solve(givens));
  return { puzzleId: p.id, level: p.level, givens, solution };
}

/**
 * @param {{ id: number, level: 1|2|3|4, givens: string }} p
 * @param {any} [saved] a saved game to restore when it matches
 * @param {{ auto?: boolean }} [opts] auto: not chosen by the player, so it
 *   does not overwrite a newer save from another tab
 */
function start(p, saved, { auto = false } = {}) {
  const keep = saved && game?.puzzleId === p.id ? selected : null;
  const puzzle = puzzleOf(p);
  const restored = saved ? Game.restore(saved, puzzle) : null;
  // Writing back a restored game would echo it to other tabs as a change.
  show(restored ?? new Game(puzzle), {
    fromSave: Boolean(restored), selected: keep, write: !restored, force: !auto,
  });
}

/**
 * Put a game on screen.
 * @param {Game} next
 * @param {{ fromSave: boolean, selected?: number | null, write: boolean, force: boolean }} o
 *   fromSave: restored games arrive paused and resume on a visible page
 */
function show(next, o) {
  // A dialog belongs to the board it was opened for (Save would store, or
  // Copy as text copy, the new board instead), so a new game closes it.
  dialogs.closeBoardDialog();
  game = next;
  if (o.fromSave && document.visibilityState === "visible") game.resume("hidden");
  if (!o.fromSave && document.visibilityState === "hidden") game.pause("hidden");
  selected = o.selected ?? null;
  wrong = new Set();
  say(game.status === "solved" ? `Solved in ${formatTime(game.elapsedMs)}.` : "");
  setAddress(game.puzzleId);
  if (o.write) storage.saveGame(game, { force: o.force });
  render();
}

const SAVE_FAILED = "The board could not be saved on this device. Copy as text still works.";

/**
 * @param {string} [name]
 * @param {string} [error]
 */
function openSave(name = "", error = "") {
  if (!game) return;
  dialogs.showSave({ name, error, onSave: saveAs, onCopy: copyBoard });
}

/** @param {string} name */
function saveAs(name) {
  const n = storage.saveName(name);
  if (!n) return;
  // A take-over of another tab's game also closes the question; Back must
  // not reopen Save over a board the player did not choose to save.
  const shown = game;
  if (storage.findSave(n)) {
    dialogs.askReplaceSave(n, () => storeSave(n), () => { if (game === shown) openSave(n); });
  } else {
    storeSave(n);
  }
}

/** @param {string} name trimmed */
function storeSave(name) {
  if (storage.putSave(name, encodeBoard(game))) say(`Saved as ${name}.`);
  else openSave(name, SAVE_FAILED);
}

function copyBoard() {
  if (game) void copy(encodeBoard(game), "Board copied as text.", () => openSave());
}

/** @param {string} [text] board text to show in the field */
function openLoad(text = "") {
  const saves = storage.listSaves().flatMap((s) => {
    // A decodable string can still name position 0, which is no puzzle.
    const id = parseId(s.board.split(".")[1]);
    return id ? [{ name: s.name, puzzleId: id.id, level: id.level, savedAt: s.savedAt }] : [];
  });
  dialogs.showLoad({
    saves,
    text,
    onLoadSave: (name) => {
      const s = storage.findSave(name);
      if (s) void loadBoard(s.board, false);
    },
    onDelete: (name) => {
      if (!storage.deleteSave(name)) say("The saved board could not be deleted.");
      openLoad();
    },
    onLoadText: (t) => void loadBoard(t, true),
    readClipboard: readText,
  });
}

/**
 * A load would replace progress the player may want: an unsolved game on
 * screen with moves on its board or in a checkpoint, or, when the screen
 * does not show the auto-save (no game yet, or another tab saved a newer
 * one), an unsolved auto-save. The auto-save holds no givens, so it is not
 * checked for moves.
 */
function loadNeedsQuestion() {
  if (game && game.status !== "solved" && game.hasMoves()) return true;
  if (!game || storage.isStale()) {
    const saved = storage.peekGame();
    return Boolean(saved) && saved.status !== "solved";
  }
  return false;
}

const BAD_BOARD = "This text is not a valid board. Your current game is kept.";
const NEWER_BOARD = "This board was saved by a newer version of the game. Your current game is kept.";

/**
 * Start a new game with the cells of a board string (design D4). The
 * request ticket is taken before decoding, as for Go, so even a refused
 * string supersedes an earlier request that is still loading.
 * @param {string} text
 * @param {boolean} fromText reopen the dialog with this text on Back
 */
function loadBoard(text, fromText) {
  return playerRequest(async (mine) => {
    const b = decodeBoard(text);
    if (!b.ok) {
      say(b.reason === "version" ? NEWER_BOARD : BAD_BOARD);
      return;
    }
    if (loadNeedsQuestion() && !(await dialogs.askReplaceBoard())) {
      if (mine === request) openLoad(fromText ? text.trim() : "");
      return;
    }
    if (mine !== request) return;
    let p = null;
    try {
      p = await getPuzzle(b.puzzleId);
    } catch (e) {
      console.error(e);
      if (mine === request) say(LOAD_ERROR);
      return;
    }
    if (mine !== request) return;
    if (!p) {
      say(`Puzzle #${b.puzzleId} was not found. Your current game is kept.`);
      return;
    }
    const puzzle = puzzleOf(p);
    // restore() leaves a full correct board solved only when told so, and
    // complete() never sets it: pass "solved" or the board stays editable.
    const solved = b.values.every((v, i) => v === puzzle.solution[i]);
    const loaded = Game.restore({
      puzzleId: b.puzzleId, values: b.values, candidates: b.candidates, elapsedMs: 0,
      status: solved ? "solved" : "playing", pauseReason: null, assisted: true,
    }, puzzle);
    if (!loaded) {
      say(`This board does not match puzzle #${b.puzzleId}. Your current game is kept.`);
      return;
    }
    show(loaded, { fromSave: true, write: true, force: true });
    if (game.status === "solved") complete();
  });
}

/** @param {number} id */
function setAddress(id) {
  const url = new URL(location.href);
  url.searchParams.set("id", String(id));
  window.history.replaceState(null, "", url);
}

/** Only the newest puzzle request may replace the board. */
let request = 0;
/**
 * The newest player request, or start-up deciding about the address, is not
 * done yet; another tab's save waits.
 */
let loading = false;
const LOAD_ERROR = "The puzzle could not load. Check the connection and try again.";
const STALE = "This game changed in another tab and could not load here. " +
  "Your moves in this tab are not saved; reload the page.";

/**
 * Run a player's puzzle request. When the newest one ends without starting
 * a game, a newer save from another tab that arrived meanwhile is taken over.
 * @param {(mine: number) => Promise<void>} fn
 */
async function playerRequest(fn) {
  const mine = ++request;
  loading = true;
  try {
    await fn(mine);
  } finally {
    // A superseded request must not hold off adoption for the newer one.
    if (mine === request) {
      loading = false;
      // A request that started nothing (not found, load error) during
      // start-up must not leave the board empty.
      if (!game) void startFallback();
      else if (storage.isStale()) void adoptSaved();
    }
  }
}

/** @param {1|2|3|4} level */
function openRandom(level) {
  return playerRequest(async (mine) => {
    try {
      const p = await getPuzzle(await randomId(level));
      if (p && mine === request) start(p);
    } catch (e) {
      console.error(e);
      if (mine === request) say(LOAD_ERROR);
    }
  });
}

/**
 * Open a puzzle the player asked for; keep the current game if it is unknown
 * or cannot load.
 * @param {string} input
 */
function openById(input) {
  return playerRequest(async (mine) => {
    const parsed = parseId(input);
    let p = null;
    try {
      p = parsed ? await getPuzzle(parsed.id) : null;
    } catch (e) {
      console.error(e);
      if (mine === request) say(LOAD_ERROR);
      return;
    }
    if (mine !== request) return;
    if (!p) {
      dialogs.showNotFound(input, () => void openRandom(game?.level ?? 1));
      return;
    }
    if (p.id === game?.puzzleId) return;
    const latest = storage.peekGame();
    if (!game && latest?.puzzleId === p.id) {
      // Start-up had not restored the save yet: restore it, not a blank board.
      storage.markRead(latest.rev);
      start(p, latest);
      return;
    }
    start(p);
  });
}

/**
 * Same puzzle and same board as the save, so nothing needs reloading.
 * @param {any} saved
 */
function sameBoard(saved) {
  if (!game || saved.puzzleId !== game.puzzleId) return false;
  if ((saved.status === "solved") !== (game.status === "solved")) return false;
  const eq = (/** @type {unknown} */ a, /** @type {number[]} */ b) =>
    Array.isArray(a) && a.length === b.length && a.every((x, i) => x === b[i]);
  return eq(saved.values, game.values) && eq(saved.candidates, game.candidates) &&
    saved.assisted === game.assisted;
}

/**
 * Take over a newer save written by another tab (contracts/storage.md).
 * The tab counts as up to date only once the save is really in use, so a
 * failed or superseded take-over never lets the old board overwrite it.
 */
async function adoptSaved() {
  if (loading) return;
  const saved = storage.peekGame();
  if (!saved) return;
  if (sameBoard(saved)) {
    // An echo of this tab's own game: keep undo history, marks and dialogs.
    if (saved.elapsedMs > game.elapsedMs) game.timer.set(saved.elapsedMs);
    // A checkpoint changes no cell. A tab with an older version of the game
    // saves no list; then this tab keeps its own.
    if (Array.isArray(saved.checkpoints)) {
      game.setCheckpoints(saved.checkpoints);
      render();
    }
    storage.markRead(saved.rev);
    return;
  }
  const at = request;
  const p = await getPuzzle(saved.puzzleId).catch(() => null);
  if (at !== request || loading) return;
  if (!p) {
    // Stay stale so the old board cannot overwrite the newer save; tell the
    // player, and retry on the next focus, visible page or edit.
    if (storage.isStale()) say(STALE);
    return;
  }
  if (storage.peekGame()?.rev !== saved.rev) {
    void adoptSaved();
    return;
  }
  storage.markRead(saved.rev);
  start(p, saved);
}

document.addEventListener("visibilitychange", () => {
  if (!game) {
    if (document.visibilityState === "visible" && storage.isStale()) void adoptSaved();
    return;
  }
  if (document.visibilityState === "hidden") {
    game.pause("hidden");
    storage.saveGame(game);
  } else {
    game.resume("hidden");
    if (storage.isStale()) void adoptSaved();
  }
  render();
});
window.addEventListener("focus", () => {
  if (storage.isStale()) void adoptSaved();
});
window.addEventListener("pagehide", () => game && storage.saveGame(game));
window.addEventListener("storage", (e) => {
  if (e.key === storage.KEYS.game && e.newValue && storage.isStale()) void adoptSaved();
});
// Only the focused tab saves on a timer, so two open tabs do not keep
// replacing each other's board.
setInterval(() => {
  if (game?.status === "playing" && document.hasFocus()) storage.saveGame(game);
}, 5000);

/**
 * Start-up holds the first request ticket. A player request (level button,
 * Go) that comes while start-up loads wins: start-up then starts nothing.
 * Another tab's save waits until the address is decided. A catalog that
 * cannot load throws; nothing new is started then, so the saved game is
 * never replaced by a network error.
 * @param {number} mine
 */
async function boot(mine) {
  applyTheme();
  const saved = storage.loadGame();
  const param = new URL(location.href).searchParams.get("id");
  const parsed = param === null ? null : parseId(param);
  if (parsed) {
    loading = true;
    try {
      const p = await getPuzzle(parsed.id);
      if (!bootCurrent(mine)) return;
      if (p) {
        await openAddress(p, mine);
        return;
      }
    } finally {
      // A player request that came in owns the flag now.
      if (mine === request) {
        loading = false;
        if (game && storage.isStale()) void adoptSaved();
      }
    }
  }
  await resumeOrRandom(saved, mine);
  if (param !== null && game && mine === request) {
    dialogs.showNotFound(param, () => void openRandom(game?.level ?? 1));
  }
}

/**
 * Open the puzzle of the address. A link, a reload and a tab the browser
 * put to sleep all start here, so an unfinished game of another puzzle is
 * replaced only after a question. Other tabs can save during every wait:
 * the loop always works on the newest save.
 * @param {{ id: number, level: 1|2|3|4, givens: string }} p
 * @param {number} mine start-up's request ticket
 */
async function openAddress(p, mine) {
  for (;;) {
    const saved = storage.peekGame();
    if (saved?.puzzleId === p.id) {
      storage.markRead(saved.rev);
      start(p, saved);
      return;
    }
    if (saved) {
      const ask = await isUnfinished(saved);
      if (!bootCurrent(mine)) return;
      if (!sameProgress(saved, storage.peekGame())) continue;
      if (ask) {
        const lose = await dialogs.askUnfinished({
          puzzleId: saved.puzzleId,
          level: /** @type {{ level: 1|2|3|4 }} */ (parseId(saved.puzzleId)).level,
          elapsedMs: saved.elapsedMs,
          checkpoints: Array.isArray(saved.checkpoints) && saved.checkpoints.length > 0,
        }, p);
        if (!bootCurrent(mine)) return;
        if (!lose) {
          if (await continueSaved(mine)) return;
          continue;
        }
        if (!sameProgress(saved, storage.peekGame())) continue;
      }
    }
    // No await since the save was compared: this writes over it.
    start(p);
    return;
  }
}

/**
 * The save holds moves the player would lose. When its puzzle cannot load
 * now, an unsolved save counts as unfinished.
 * @param {any} saved
 */
async function isUnfinished(saved) {
  if (saved.status === "solved") return false;
  let p;
  try {
    p = await getPuzzle(saved.puzzleId);
  } catch (e) {
    console.error(e);
    return true;
  }
  return p !== null && (Game.restore(saved, puzzleOf(p))?.hasMoves() ?? false);
}

/**
 * Restore the newest save.
 * @param {number} mine start-up's request ticket
 * @returns {Promise<boolean>} false when there is nothing to restore;
 *   start() would make such a save a blank game
 */
async function continueSaved(mine) {
  const saved = storage.peekGame();
  const p = saved ? await getPuzzle(saved.puzzleId) : null;
  if (!bootCurrent(mine)) return true;
  if (!p || !Game.restore(saved, puzzleOf(p))) return false;
  storage.markRead(saved.rev);
  start(p, saved);
  return true;
}

/**
 * Two saves hold the same progress. Time, pause and revision do not count:
 * a tab saves itself when the player leaves it.
 * @param {any} a
 * @param {any} b
 */
function sameProgress(a, b) {
  const key = (/** @type {any} */ s) => s && JSON.stringify([
    s.puzzleId, s.status === "solved", s.values, s.candidates,
    Array.isArray(s.checkpoints) ? s.checkpoints.map((/** @type {any} */ c) => c?.board) : [],
  ]);
  return key(a) === key(b);
}

/** @param {number} mine */
const bootCurrent = (mine) => mine === request && !game;

/**
 * Restore the saved game, else start a random Easy puzzle. The random start
 * is automatic, not the player's choice, so it never overwrites a save
 * another tab made while it loaded.
 * @param {any} saved the save as read when start-up began
 * @param {number} mine start-up's request ticket
 */
async function resumeOrRandom(saved, mine) {
  const id = parseId(saved?.puzzleId);
  const p = id ? await getPuzzle(id.id) : null;
  if (!bootCurrent(mine)) return;
  if (p) {
    // A newer save arrived while loading: use it, not the old snapshot.
    if (storage.isStale()) await adoptSaved();
    else start(p, saved);
    return;
  }
  const fresh = await getPuzzle(await randomId(1));
  if (!bootCurrent(mine)) return;
  if (storage.isStale()) await adoptSaved();
  if (!game && fresh) start(fresh, undefined, { auto: true });
  if (!game) throw new Error("no puzzle could load");
}

const START_ERROR = "The game could not start. Check the connection and reload the page.";

/**
 * Start-up again (address first, then the save) after a player request
 * during start-up started nothing.
 */
async function startFallback() {
  // Another tab saved a newer game while this request ran (a load question
  // can stay open as long as the player likes): take it over, so booting
  // does not ask about a game the player has just gone on with.
  if (storage.isStale()) {
    await adoptSaved();
    if (game || storage.isStale()) return;
  }
  const mine = ++request;
  return boot(mine).catch((e) => {
    console.error(e);
    if (bootCurrent(mine)) say(START_ERROR);
  });
}

// Started before boot, so the clock runs even after a failed start that
// the player recovers from with a level button.
requestAnimationFrame(tick);
// Taken before the first await, so any later request supersedes start-up.
const bootTicket = ++request;
boot(bootTicket).catch((e) => {
  console.error(e);
  if (bootCurrent(bootTicket)) say(START_ERROR);
});
