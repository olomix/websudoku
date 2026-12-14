// @ts-check
/**
 * The player's work on one puzzle (data-model.md "Game state").
 */
import { decodeBoard, encodeBoard } from "./board-string.js";
import { CELLS, findConflicts } from "./grid.js";
import { Timer } from "./timer.js";

/**
 * @typedef {{ value: number, candidates: number }} CellState
 * @typedef {{ cell: number, before: CellState, after: CellState }} CellChange
 * @typedef {CellChange[]} Move one undo step; a rollback changes many cells
 * @typedef {{ board: string, elapsedMs: number }} Checkpoint `board` is a
 *   board string and is unique in the list
 * @typedef {"playing" | "paused" | "solved"} Status
 * @typedef {"user" | "hidden"} PauseReason
 */

/** A new checkpoint then removes the oldest (board-checkpoints spec). */
export const MAX_CHECKPOINTS = 8;

const bit = (/** @type {number} */ d) => 1 << (d - 1);

export class Game {
  /**
   * @param {object} p
   * @param {number} p.puzzleId
   * @param {1|2|3|4} p.level
   * @param {number[]} p.givens 81 values, 0 = empty
   * @param {number[]} p.solution 81 values
   * @param {() => number} [p.now] clock for the timer
   */
  constructor({ puzzleId, level, givens, solution, now }) {
    this.puzzleId = puzzleId;
    this.level = level;
    this.givens = givens;
    this.solution = solution;
    this.values = [...givens];
    this.candidates = new Array(CELLS).fill(0);
    /** @type {Status} */
    this.status = "playing";
    /** @type {PauseReason | null} */
    this.pauseReason = null;
    this.assisted = false;
    /** @type {Move[]} */
    this.history = [];
    /** @type {Move[]} */
    this.future = [];
    /** @type {Checkpoint[]} newest first */
    this.checkpoints = [];
    this.timer = new Timer(now);
    this.timer.start();
  }

  get elapsedMs() {
    return this.timer.elapsed();
  }

  /** @param {number} i */
  isGiven(i) {
    return this.givens[i] !== 0;
  }

  /** @param {number} i */
  canEdit(i) {
    return this.status === "playing" && !this.isGiven(i);
  }

  /** @param {number} i @returns {CellState} */
  cell(i) {
    return { value: this.values[i], candidates: this.candidates[i] };
  }

  /**
   * Record and apply one move; one user action is one undo step.
   * @param {number} i
   * @param {CellState} after
   */
  apply(i, after) {
    const before = this.cell(i);
    if (before.value === after.value && before.candidates === after.candidates) return false;
    this.record([{ cell: i, before, after }]);
    return true;
  }

  /** @param {Move} move @returns {number[]} the changed cells */
  record(move) {
    this.history.push(move);
    this.future = [];
    return this.put(move, "after");
  }

  /**
   * Write one side of a move. The solved test waits for the last cell: a
   * rollback half way can pass through a full correct board.
   * @param {Move} move
   * @param {"before" | "after"} side
   * @returns {number[]} the cells of the move
   */
  put(move, side) {
    for (const c of move) {
      this.values[c.cell] = c[side].value;
      this.candidates[c.cell] = c[side].candidates;
    }
    if (this.isSolved()) {
      this.status = "solved";
      this.pauseReason = null;
      this.timer.stop();
    }
    return move.map((c) => c.cell);
  }

  /**
   * Value mode entry: set the digit, or clear it when the same digit is
   * already there. A value removes the cell's candidates.
   * @param {number} i
   * @param {number} d 1-9
   */
  setValue(i, d) {
    if (!this.canEdit(i) || d < 1 || d > 9) return false;
    const value = this.values[i] === d ? 0 : d;
    return this.apply(i, { value, candidates: 0 });
  }

  /**
   * Candidate mode entry. Ignored on a cell that holds a value.
   * @param {number} i
   * @param {number} d 1-9
   */
  toggleCandidate(i, d) {
    if (!this.canEdit(i) || this.values[i] || d < 1 || d > 9) return false;
    return this.apply(i, { value: 0, candidates: this.candidates[i] ^ bit(d) });
  }

  /**
   * Auto notes entry: toggle the digit in the cell's digit set (a value
   * counts as a set of one). One digit left becomes the value, two or more
   * become notes, none leaves the cell empty.
   * @param {number} i
   * @param {number} d 1-9
   */
  toggleAuto(i, d) {
    if (!this.canEdit(i) || d < 1 || d > 9) return false;
    const set = (this.values[i] ? bit(this.values[i]) : this.candidates[i]) ^ bit(d);
    if (set === 0) return this.apply(i, { value: 0, candidates: 0 });
    // A single bit: its index is the digit.
    if ((set & (set - 1)) === 0) {
      return this.apply(i, { value: 32 - Math.clz32(set), candidates: 0 });
    }
    return this.apply(i, { value: 0, candidates: set });
  }

  /** @param {number} i */
  clear(i) {
    if (!this.canEdit(i)) return false;
    return this.apply(i, { value: 0, candidates: 0 });
  }

  /** @returns {number[] | null} the changed cells */
  undo() {
    const m = this.history.at(-1);
    if (this.status !== "playing" || !m) return null;
    this.history.pop();
    this.future.push(m);
    return this.put(m, "before");
  }

  /** @returns {number[] | null} the changed cells */
  redo() {
    const m = this.future.at(-1);
    if (this.status !== "playing" || !m) return null;
    this.future.pop();
    this.history.push(m);
    return this.put(m, "after");
  }

  /** The checkpoint that equals the board. @returns {string | null} */
  currentCheckpoint() {
    const board = encodeBoard(this);
    return this.checkpoints.some((c) => c.board === board) ? board : null;
  }

  /** @returns {boolean} false outside play or when a checkpoint equals the board */
  addCheckpoint() {
    if (this.status !== "playing" || this.currentCheckpoint() !== null) return false;
    this.checkpoints = [{ board: encodeBoard(this), elapsedMs: this.elapsedMs }, ...this.checkpoints]
      .slice(0, MAX_CHECKPOINTS);
    return true;
  }

  /**
   * Give every cell its state from a checkpoint, as one undo step.
   * @param {string} board the board string of a listed checkpoint
   * @returns {number[] | null} the changed cells
   */
  rollback(board) {
    if (this.status !== "playing" || !this.checkpoints.some((c) => c.board === board)) return null;
    const to = decodeBoard(board);
    if (!to.ok) return null;
    /** @type {Move} */
    const move = [];
    for (let i = 0; i < CELLS; i++) {
      const before = this.cell(i);
      const after = { value: to.values[i], candidates: to.candidates[i] };
      if (before.value !== after.value || before.candidates !== after.candidates) {
        move.push({ cell: i, before, after });
      }
    }
    return move.length ? this.record(move) : null;
  }

  /**
   * Take a saved checkpoint list. Entries that do not fit this puzzle are
   * dropped; a solved board is never a checkpoint.
   * @param {unknown} list
   */
  setCheckpoints(list) {
    /** @type {Checkpoint[]} */
    const kept = [];
    for (const c of Array.isArray(list) ? list : []) {
      if (typeof c?.board !== "string" || !Number.isFinite(c.elapsedMs) || c.elapsedMs < 0) continue;
      const b = decodeBoard(c.board);
      if (!b.ok || b.puzzleId !== this.puzzleId) continue;
      if (this.givens.some((g, i) => g !== 0 && b.values[i] !== g)) continue;
      if (b.values.every((v, i) => v === this.solution[i])) continue;
      if (kept.some((k) => k.board === c.board)) continue;
      kept.push({ board: c.board, elapsedMs: c.elapsedMs });
    }
    this.checkpoints = kept.slice(0, MAX_CHECKPOINTS);
  }

  /** The player entered something that is on the board or in a checkpoint. */
  hasMoves() {
    const empty = encodeBoard({
      puzzleId: this.puzzleId, values: this.givens, candidates: new Array(CELLS).fill(0),
    });
    return encodeBoard(this) !== empty || this.checkpoints.some((c) => c.board !== empty);
  }

  /** @returns {Set<number>} */
  conflicts() {
    return findConflicts(this.values);
  }

  /** Cells with only candidates count as empty. */
  isFull() {
    return this.values.every((v) => v !== 0);
  }

  isSolved() {
    return this.values.every((v, i) => v === this.solution[i]);
  }

  /**
   * Player values that differ from the solution. Never reveals empty cells.
   * A check with mistakes makes the result "assisted".
   * @returns {number[]}
   */
  check() {
    const wrong = [];
    for (let i = 0; i < CELLS; i++) {
      if (!this.isGiven(i) && this.values[i] && this.values[i] !== this.solution[i]) wrong.push(i);
    }
    if (wrong.length) this.assisted = true;
    return wrong;
  }

  /** @param {PauseReason} reason */
  pause(reason) {
    if (this.status !== "playing") return false;
    this.status = "paused";
    this.pauseReason = reason;
    this.timer.stop();
    return true;
  }

  /**
   * A visible page resumes only a pause caused by hiding (FR-024).
   * @param {PauseReason} reason
   */
  resume(reason) {
    if (this.status !== "paused") return false;
    if (reason === "hidden" && this.pauseReason !== "hidden") return false;
    this.status = "playing";
    this.pauseReason = null;
    this.timer.start();
    return true;
  }

  /** Saved form (contracts/storage.md `ws:v1:game`); undo history is not kept. */
  toJSON() {
    return {
      puzzleId: this.puzzleId,
      values: [...this.values],
      candidates: [...this.candidates],
      elapsedMs: this.elapsedMs,
      status: this.status,
      pauseReason: this.pauseReason,
      assisted: this.assisted,
      checkpoints: this.checkpoints,
      savedAt: new Date().toISOString(),
    };
  }

  /**
   * Rebuild a saved game. Returns null when the save does not match the
   * puzzle. A restored unsolved game starts paused: with reason "user" when
   * the player had paused it, else "hidden", so the caller resumes it once
   * the page is visible.
   * @param {any} saved
   * @param {ConstructorParameters<typeof Game>[0]} puzzle
   */
  static restore(saved, puzzle) {
    if (!saved || saved.puzzleId !== puzzle.puzzleId) return null;
    const { values, candidates, elapsedMs, status, pauseReason, assisted } = saved;
    const okArray = (/** @type {unknown} */ a, /** @type {number} */ max) =>
      Array.isArray(a) && a.length === CELLS &&
      a.every((x) => Number.isInteger(x) && x >= 0 && x <= max);
    if (!okArray(values, 9) || !okArray(candidates, 0x1ff)) return null;
    if (puzzle.givens.some((g, i) => g !== 0 && values[i] !== g)) return null;
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return null;
    if (!["playing", "paused", "solved"].includes(status)) return null;

    const game = new Game(puzzle);
    game.values = [...values];
    game.candidates = values.map((/** @type {number} */ v, /** @type {number} */ i) =>
      (v ? 0 : candidates[i]));
    game.assisted = assisted === true;
    game.setCheckpoints(saved.checkpoints);
    game.timer.stop();
    game.timer.set(elapsedMs);
    if (status === "solved" && game.isSolved()) {
      game.status = "solved";
    } else {
      game.status = "paused";
      // A saved "paused" also comes from a page that was hidden, so only an
      // explicit user reason keeps the board covered after a reload.
      game.pauseReason = status === "paused" && pauseReason === "user" ? "user" : "hidden";
    }
    return game;
  }
}
