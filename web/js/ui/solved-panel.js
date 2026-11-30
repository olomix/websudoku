// @ts-check
/**
 * Shown in place of the keypad while the puzzle is solved, also after a
 * reload (game-completion spec, "Solved panel").
 */
import { formatTime } from "../core/timer.js";

/**
 * @param {HTMLElement} root
 * @param {object} act
 * @param {() => void} act.newPuzzle
 * @param {() => void} act.share
 * @param {() => void} act.playAgain
 */
export function createSolvedPanel(root, act) {
  const title = document.createElement("p");
  title.className = "solved-title";
  title.textContent = "Solved";
  const dl = document.createElement("dl");
  const field = (/** @type {string} */ name, /** @type {string} */ label) => {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.dataset.field = name;
    dl.append(dt, dd);
    return { dt, dd };
  };
  const time = field("time", "Time");
  const result = field("result", "Result");
  const best = field("best", "Your best");
  const btn = (/** @type {string} */ id, /** @type {string} */ label, /** @type {() => void} */ fn, primary = false) => {
    const b = document.createElement("button");
    b.type = "button";
    b.id = id;
    b.className = primary ? "btn primary" : "btn";
    b.textContent = label;
    b.addEventListener("click", fn);
    return b;
  };
  const actions = document.createElement("div");
  actions.className = "solved-actions";
  actions.append(
    btn("panel-new-puzzle", "New puzzle", act.newPuzzle, true),
    btn("panel-share", "Share result", act.share),
    btn("panel-play-again", "Play again", act.playAgain),
  );
  root.replaceChildren(title, dl, actions);
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "Solved");

  /**
   * @param {{ timeMs: number, label: string, bestMs: number | null } | null} v
   *   null hides the panel
   */
  function render(v) {
    root.hidden = v === null;
    if (!v) return;
    time.dd.textContent = formatTime(v.timeMs);
    result.dd.textContent = v.label;
    best.dt.hidden = best.dd.hidden = v.bestMs === null;
    best.dd.textContent = v.bestMs === null ? "" : formatTime(v.bestMs);
  }
  return { render };
}
