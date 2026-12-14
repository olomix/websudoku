// @ts-check
/**
 * On-screen keypad. Buttons only, never inputs, so iOS Safari does not
 * open its keyboard or zoom (research R7).
 */

import { formatTime } from "../core/timer.js";
import { focusPage } from "./input.js";

/**
 * @param {HTMLElement} root
 * @param {object} act
 * @param {(d: number) => void} act.digit
 * @param {() => void} act.clear
 * @param {() => void} act.toggleMode
 * @param {() => void} act.undo
 * @param {() => void} act.redo
 * @param {() => void} act.checkpoint
 * @param {(board: string) => void} act.rollback
 */
export function createKeypad(root, act) {
  const btn = (/** @type {string} */ label, /** @type {string} */ cls, /** @type {() => void} */ fn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = label;
    // Keep keyboard focus on the page so digits keep working after a tap.
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      focusPage();
    });
    b.addEventListener("click", fn);
    return b;
  };
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
    const b = btn(String(d), "digit", () => act.digit(d));
    b.dataset.digit = String(d);
    b.setAttribute("aria-label", `Digit ${d}`);
    return b;
  });
  const mode = btn("Notes: off", "btn mode", act.toggleMode);
  mode.setAttribute("aria-pressed", "false");
  mode.dataset.mode = "value";
  mode.title = "Notes: off → on → auto (N or Space)";
  const undo = btn("Undo", "btn undo", act.undo);
  const redo = btn("Redo", "btn redo", act.redo);
  const clear = btn("Clear", "btn clear", act.clear);
  const tools = document.createElement("div");
  tools.className = "tools";
  tools.append(mode, clear, undo, redo);
  const checkpoint = btn("Checkpoint", "btn checkpoint", act.checkpoint);
  const list = document.createElement("ol");
  list.setAttribute("aria-label", "Checkpoints");
  const checkpoints = document.createElement("div");
  checkpoints.className = "checkpoints";
  checkpoints.append(checkpoint, list);
  root.replaceChildren(...digits, tools, checkpoints);

  /** @type {Map<string, HTMLButtonElement>} */
  let rows = new Map();
  // The time is part of the key: another tab can replay this puzzle and make
  // a checkpoint of the same board at another time.
  const keyOf = (/** @type {import("../core/game.js").Checkpoint} */ c) => `${c.elapsedMs} ${c.board}`;

  /**
   * Buttons of checkpoints that stay are kept, so keyboard focus survives a
   * new checkpoint. A new one scrolls the list back to its start.
   * @param {import("../core/game.js").Checkpoint[]} items
   */
  function renderList(items) {
    if (items.length === rows.size && items.every((c, k) => list.children[k]?.firstChild === rows.get(keyOf(c)))) return;
    const added = items.length > 0 && !rows.has(keyOf(items[0]));
    /** @type {typeof rows} */
    const next = new Map();
    for (const c of items) {
      let b = rows.get(keyOf(c));
      if (!b) {
        const time = formatTime(c.elapsedMs);
        b = btn(time, "btn", () => act.rollback(c.board));
        b.setAttribute("aria-label", `Go back to the checkpoint at ${time}`);
      }
      next.set(keyOf(c), b);
    }
    for (const [key, b] of rows) if (!next.has(key)) b.parentElement?.remove();
    items.forEach((c, k) => {
      const b = /** @type {HTMLButtonElement} */ (next.get(keyOf(c)));
      if (list.children[k]?.firstChild === b) return;
      const li = b.parentElement ?? document.createElement("li");
      if (!b.parentElement) li.append(b);
      list.insertBefore(li, list.children[k] ?? null);
    });
    rows = next;
    list.hidden = items.length === 0;
    if (added) list.scrollLeft = 0;
  }
  list.hidden = true;

  /** @type {Record<string, string>} */
  const LABEL = { value: "Notes: off", candidate: "Notes: on", auto: "Notes: auto" };

  /**
   * @param {{ mode: "value" | "candidate" | "auto", canUndo: boolean, canRedo: boolean,
   *   playing: boolean, checkpoints: import("../core/game.js").Checkpoint[],
   *   currentCheckpoint: string | null }} v
   */
  function render(v) {
    // Digits shrink only for notes; in auto one press gives a value.
    root.classList.toggle("candidate-mode", v.mode === "candidate");
    mode.setAttribute("aria-pressed", String(v.mode !== "value"));
    mode.classList.toggle("auto", v.mode === "auto");
    mode.dataset.mode = v.mode;
    mode.textContent = LABEL[v.mode];
    undo.disabled = !v.canUndo;
    redo.disabled = !v.canRedo;
    renderList(v.checkpoints);
    checkpoint.disabled = !v.playing || v.currentCheckpoint !== null;
    for (const c of v.checkpoints) {
      const b = /** @type {HTMLButtonElement} */ (rows.get(keyOf(c)));
      b.disabled = !v.playing;
      if (c.board === v.currentCheckpoint) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    }
  }
  return { render };
}
