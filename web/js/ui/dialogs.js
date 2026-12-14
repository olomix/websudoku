// @ts-check
/**
 * Modal dialogs: completion, puzzle not found, copy fallback, saving and
 * loading boards, and the questions before a game or save is replaced.
 */
import { LEVELS } from "../core/catalog.js";
import { formatTime } from "../core/timer.js";

/** @type {HTMLDialogElement | null} */
let current = null;

export const isOpen = () => current !== null;

/**
 * @param {string} id
 * @param {string} title
 * @param {(Node | string)[]} body
 * @param {{ label: string, primary?: boolean, id?: string, run?: () => void | boolean }[]} actions
 *   `run` returning true keeps the dialog open
 * @param {() => void} [onClose] runs after the dialog closed in any way,
 *   Escape included
 */
function open(id, title, body, actions, onClose) {
  close();
  const d = document.createElement("dialog");
  d.id = id;
  const h = document.createElement("h2");
  h.textContent = title;
  const bar = document.createElement("div");
  bar.className = "actions";
  for (const a of actions) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = a.primary ? "btn primary" : "btn";
    b.textContent = a.label;
    if (a.id) b.id = a.id;
    b.addEventListener("click", () => {
      // An action may open another dialog; close only this one.
      if (a.run?.() !== true) d.close();
    });
    bar.appendChild(b);
  }
  d.append(h, ...body, bar);
  d.addEventListener("close", () => {
    d.remove();
    if (current === d) current = null;
    onClose?.();
  });
  /** @type {HTMLElement} */ (document.getElementById("dialogs")).appendChild(d);
  current = d;
  d.showModal();
  return d;
}

/**
 * Close the open dialog unless it belongs to no board: the "Puzzle not
 * found" message stays when a new game starts behind it.
 */
export function closeBoardDialog() {
  if (current && current.id !== "not-found") close();
}

export function close() {
  const d = current;
  if (!d) return;
  d.close();
  // The close event comes later; remove the dialog now, so a dialog that
  // replaces it never shares the page (and its ids) with it.
  d.remove();
  current = null;
}

/** @param {string} text */
const p = (text) => {
  const el = document.createElement("p");
  el.textContent = text;
  return el;
};

/**
 * @param {object} v
 * @param {import("../core/share.js").Result} v.result
 * @param {{ timeMs: number } | null} v.best
 * @param {boolean} v.improved
 * @param {() => void} v.onShare
 * @param {() => void} v.onNew
 */
export function showCompletion({ result, best, improved, onShare, onNew }) {
  const dl = document.createElement("dl");
  /** @type {[string, string][]} */
  const rows = [
    ["Puzzle", `#${result.puzzleId}`],
    ["Level", LEVELS[result.level]],
    ["Time", formatTime(result.timeMs)],
    ["Result", result.label],
  ];
  if (best) rows.push(["Your best", formatTime(best.timeMs) + (improved ? " (new)" : "")]);
  for (const [k, v] of rows) {
    const dt = document.createElement("dt");
    dt.textContent = k;
    const dd = document.createElement("dd");
    dd.textContent = v;
    dd.dataset.field = k.toLowerCase().replace(/\s+/g, "-");
    dl.append(dt, dd);
  }
  open("completion", "Solved!", [dl], [
    { label: "Share result", id: "share", run: () => { onShare(); return true; } },
    { label: "New puzzle", id: "new-puzzle", primary: true, run: onNew },
    { label: "Close" },
  ]);
}

/**
 * @param {string} input what the player typed
 * @param {() => void} onRandom
 */
export function showNotFound(input, onRandom) {
  const shown = input.trim().slice(0, 20) || "(empty)";
  open("not-found", "Puzzle not found", [
    p(`There is no puzzle with number ${shown}. Your current game is kept.`),
  ], [
    { label: "Random puzzle", id: "random-puzzle", run: onRandom },
    { label: "Close", primary: true },
  ]);
}

/**
 * Shown when the clipboard is not available: the player copies by hand.
 * @param {string} text
 * @param {() => void} [back] reopens the dialog this one replaced
 */
export function showCopyFallback(text, back) {
  const ta = document.createElement("textarea");
  ta.readOnly = true;
  ta.value = text;
  const d = open("copy-fallback", "Copy this text", [p("Copying is blocked here. Select the text and copy it."), ta],
    [{ label: back ? "Back" : "Close", primary: true, run: back }]);
  ta.focus();
  ta.select();
  return d;
}

/**
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @param {(Node | string)[]} [children]
 */
function el(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...children);
  return e;
}

/**
 * A yes/back question. Back, Escape and any other close all count as back,
 * so a caller waiting for the answer always gets one.
 * @param {string} id
 * @param {string} title
 * @param {string} text
 * @param {string} yes label of the confirming action
 * @param {() => void} onYes
 * @param {() => void} onBack
 */
function ask(id, title, text, yes, onYes, onBack) {
  let answered = false;
  open(id, title, [p(text)], [
    { label: "Back", id: "back" },
    { label: yes, id: "replace", primary: true, run: () => { answered = true; onYes(); } },
  ], () => {
    if (!answered) onBack();
  });
}

/**
 * Save dialog: a name and Save, or Copy as text without a name.
 * @param {object} v
 * @param {string} [v.name] name to show in the field
 * @param {string} [v.error] why the last save did not work
 * @param {(name: string) => void} v.onSave called with the field text
 * @param {() => void} v.onCopy
 */
export function showSave({ name = "", error = "", onSave, onCopy }) {
  const field = /** @type {HTMLInputElement} */ (el("input", {
    type: "text", id: "save-name", maxlength: "40", autocomplete: "off",
    "aria-label": "Name", placeholder: "Name",
  }));
  field.value = name;
  const body = [el("label", { class: "field" }, ["Name ", field])];
  if (error) body.push(el("p", { class: "error", role: "alert" }, [error]));
  const d = open("save-dialog", "Save board", body, [
    { label: "Cancel" },
    { label: "Copy as text", id: "copy-board", run: onCopy },
    { label: "Save", id: "save-confirm", primary: true, run: () => onSave(field.value) },
  ]);
  const save = /** @type {HTMLButtonElement} */ (d.querySelector("#save-confirm"));
  const sync = () => { save.disabled = field.value.trim() === ""; };
  sync();
  field.addEventListener("input", sync);
  field.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing && !save.disabled) {
      e.preventDefault();
      save.click();
    }
  });
  field.focus();
  field.select();
}

/**
 * @param {string} name
 * @param {() => void} onReplace
 * @param {() => void} onBack
 */
export function askReplaceSave(name, onReplace, onBack) {
  ask("replace-save", "Replace saved board?",
    `A board named "${name}" is already saved. Replace it?`, "Replace", onReplace, onBack);
}

/**
 * Asked before a load replaces a board with progress.
 * @returns {Promise<boolean>} true for Replace; false for Back or any close
 */
export function askReplaceBoard() {
  return new Promise((resolve) => {
    ask("replace-board", "Replace the current board?",
      "Your current board will be replaced by the loaded one.", "Replace",
      () => resolve(true), () => resolve(false));
  });
}

/**
 * Asked at start-up before the puzzle of the address replaces an unfinished
 * game (unfinished-game spec). Continue is the safe answer: every close
 * without the other button counts as it.
 * @param {{ puzzleId: number, level: 1|2|3|4, elapsedMs: number, checkpoints: boolean }} saved
 * @param {{ id: number, level: 1|2|3|4 }} next the puzzle of the address
 * @returns {Promise<boolean>} true to lose the unfinished game
 */
export function askUnfinished(saved, next) {
  return new Promise((resolve) => {
    let lose = false;
    const d = open("unfinished", "Unfinished game", [
      p(`You have an unfinished game: ${LEVELS[saved.level]} #${saved.puzzleId}, ${formatTime(saved.elapsedMs)}.`),
      p(`If you open ${LEVELS[next.level]} #${next.id}, the unfinished game ${
        saved.checkpoints ? "and its checkpoints are" : "is"} lost.`),
    ], [
      { label: `Lose it and open #${next.id}`, id: "lose", run: () => { lose = true; } },
      { label: `Continue #${saved.puzzleId}`, id: "continue", primary: true },
    ], () => resolve(lose));
    // A dialog focuses its first button, and Enter would lose the game.
    /** @type {HTMLElement} */ (d.querySelector("#continue")).focus();
  });
}

/**
 * @typedef {{ name: string, puzzleId: number, level: 1|2|3|4, savedAt: string }} SaveRow
 */

/**
 * Load dialog: saved boards, and a field for a board string.
 * @param {object} v
 * @param {SaveRow[]} v.saves newest first
 * @param {string} [v.text] text to show in the field
 * @param {(name: string) => void} v.onLoadSave
 * @param {(name: string) => void} v.onDelete
 * @param {(text: string) => void} v.onLoadText
 * @param {() => Promise<string | null>} v.readClipboard
 */
export function showLoad({ saves, text = "", onLoadSave, onDelete, onLoadText, readClipboard }) {
  /** @type {Node} */
  let list;
  if (saves.length === 0) {
    list = el("p", { class: "muted", id: "no-saves" }, ["No saved boards yet."]);
  } else {
    list = el("ul", { class: "saves", id: "saves" }, saves.map((s) => {
      const load = el("button", { type: "button", class: "btn load-save" }, ["Load"]);
      const del = el("button", { type: "button", class: "btn delete-save",
        "aria-label": `Delete ${s.name}` }, ["Delete"]);
      load.addEventListener("click", () => { close(); onLoadSave(s.name); });
      del.addEventListener("click", () => { close(); onDelete(s.name); });
      return el("li", { "data-name": s.name }, [
        el("span", { class: "save-name" }, [s.name]),
        el("span", { class: "save-info" },
          [`${LEVELS[s.level]} #${s.puzzleId} · ${new Date(s.savedAt).toLocaleString()}`]),
        el("span", { class: "save-actions" }, [load, del]),
      ]);
    }));
  }
  const field = /** @type {HTMLInputElement} */ (el("input", {
    type: "text", id: "board-text", autocomplete: "off", spellcheck: "false",
    "aria-label": "Board text", placeholder: "ws1.…",
  }));
  field.value = text;
  const note = el("p", { class: "muted", id: "load-note", "aria-live": "polite" });
  const paste = el("button", { type: "button", class: "btn", id: "paste-board" }, ["Paste from clipboard"]);
  const loadText = el("button", { type: "button", class: "btn primary", id: "load-text" }, ["Load"]);
  paste.addEventListener("click", async () => {
    // Read inside the click: browsers allow it only during a user gesture.
    const got = await readClipboard();
    if (got === null) {
      note.textContent = "Reading the clipboard is not allowed here. Paste into the field with the keyboard.";
    } else {
      field.value = got.trim();
      note.textContent = "";
    }
    field.focus();
  });
  const submit = () => { close(); onLoadText(field.value); };
  loadText.addEventListener("click", submit);
  field.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      submit();
    }
  });
  open("load-dialog", "Load board", [
    el("h3", {}, ["Saved boards"]), list,
    el("h3", {}, ["From text"]), field,
    el("div", { class: "row-actions" }, [paste, loadText]), note,
  ], [{ label: "Close", id: "load-close" }]);
}
