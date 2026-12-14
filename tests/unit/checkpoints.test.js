import { describe, expect, it } from "vitest";
import { decodeBoard, encodeBoard } from "../../web/js/core/board-string.js";
import { Game, MAX_CHECKPOINTS } from "../../web/js/core/game.js";
import { parseGrid } from "../../web/js/core/grid.js";
import { EASY } from "./fixtures.js";
import { fakeClock, newGame, SOLUTION } from "./helpers.js";

const GIVENS = parseGrid(EASY);
const EMPTIES = GIVENS.map((g, i) => (g ? -1 : i)).filter((i) => i >= 0);
const [A, B, C] = EMPTIES;
const wrongDigit = (i) => (SOLUTION[i] % 9) + 1;

const cells = (g) => ({ values: [...g.values], candidates: [...g.candidates] });
const PUZZLE = { puzzleId: 100001, level: 1, givens: GIVENS, solution: SOLUTION };
const restore = (g, over = {}) =>
  Game.restore({ ...JSON.parse(JSON.stringify(g.toJSON())), ...over }, { ...PUZZLE, now: fakeClock() });

/** A board string of the puzzle with one cell changed. */
const boardWith = (i, v, puzzleId = 100001) => {
  const values = [...GIVENS];
  values[i] = v;
  return encodeBoard({ puzzleId, values, candidates: new Array(81).fill(0) });
};

describe("making a checkpoint", () => {
  it("keeps values, notes and the time, and changes nothing else", () => {
    const now = fakeClock();
    const g = newGame(now);
    g.setValue(A, 1);
    g.toggleCandidate(B, 2);
    g.toggleCandidate(B, 5);
    g.undo();
    now.advance(242_000);
    const before = cells(g);
    expect(g.addCheckpoint()).toBe(true);
    expect(g.checkpoints).toHaveLength(1);
    expect(g.checkpoints[0].elapsedMs).toBe(242_000);
    const d = decodeBoard(g.checkpoints[0].board);
    expect(d.ok && { values: d.values, candidates: d.candidates }).toEqual(before);
    expect(cells(g)).toEqual(before);
    expect(g.history).toHaveLength(2);
    expect(g.future).toHaveLength(1);
    expect(g.elapsedMs).toBe(242_000);
  });

  it("makes none while the board equals any checkpoint, also an older one", () => {
    const g = newGame();
    expect(g.currentCheckpoint()).toBeNull();
    g.addCheckpoint();
    const first = g.checkpoints[0].board;
    expect(g.currentCheckpoint()).toBe(first);
    expect(g.addCheckpoint()).toBe(false);
    g.setValue(A, 1);
    expect(g.currentCheckpoint()).toBeNull();
    g.addCheckpoint();
    g.rollback(first);
    expect(g.currentCheckpoint()).toBe(first);
    expect(g.addCheckpoint()).toBe(false);
    expect(g.checkpoints).toHaveLength(2);
  });

  it("removes the oldest when there are more than 8", () => {
    const g = newGame();
    const made = [];
    for (let n = 0; n < MAX_CHECKPOINTS + 1; n++) {
      g.toggleCandidate(EMPTIES[n], 1);
      expect(g.addCheckpoint()).toBe(true);
      made.unshift(g.checkpoints[0].board);
    }
    expect(MAX_CHECKPOINTS).toBe(8);
    expect(g.checkpoints.map((c) => c.board)).toEqual(made.slice(0, 8));
  });
});

describe("rolling back", () => {
  it("restores every cell and keeps the clock, assisted and all checkpoints", () => {
    const now = fakeClock();
    const g = newGame(now);
    g.setValue(A, 1);
    g.toggleCandidate(B, 2);
    g.addCheckpoint();
    const first = cells(g);
    const [{ board }] = g.checkpoints;
    g.setValue(A, 2);
    g.setValue(B, wrongDigit(B));
    g.toggleCandidate(C, 7);
    g.addCheckpoint();
    const second = cells(g);
    g.check();
    expect(g.assisted).toBe(true);
    now.advance(5000);
    expect(g.rollback(board)).toEqual([A, B, C]);
    expect(cells(g)).toEqual(first);
    expect(g.assisted).toBe(true);
    expect(g.checkpoints).toHaveLength(2);
    expect(g.elapsedMs).toBe(5000);
    now.advance(1000);
    expect(g.elapsedMs).toBe(6000);
    g.rollback(g.checkpoints[0].board);
    expect(cells(g)).toEqual(second);
  });

  it("is one undo step, and undo goes on further back", () => {
    const g = newGame();
    g.addCheckpoint();
    const start = cells(g);
    g.setValue(A, 1);
    g.setValue(B, 2);
    g.toggleCandidate(C, 3);
    const before = cells(g);
    g.rollback(g.checkpoints[0].board);
    expect(g.history).toHaveLength(4);
    expect(g.undo()).toEqual([A, B, C]);
    expect(cells(g)).toEqual(before);
    expect(g.redo()).toEqual([A, B, C]);
    expect(cells(g)).toEqual(start);
    g.undo();
    for (let n = 0; n < 3; n++) g.undo();
    expect(cells(g)).toEqual(start);
    expect(g.undo()).toBeNull();
  });

  it("changes nothing for the marked or an unknown checkpoint", () => {
    const g = newGame();
    g.addCheckpoint();
    g.setValue(A, 1);
    g.undo();
    const before = cells(g);
    expect(g.rollback(g.checkpoints[0].board)).toBeNull();
    expect(g.rollback(boardWith(A, 5))).toBeNull();
    expect(g.rollback("nonsense")).toBeNull();
    expect(cells(g)).toEqual(before);
    expect(g.redo()).toEqual([A]);
  });

  it("does nothing while paused or solved", () => {
    const g = newGame();
    g.addCheckpoint();
    const [{ board }] = g.checkpoints;
    g.setValue(A, SOLUTION[A]);
    g.pause("user");
    expect(g.addCheckpoint()).toBe(false);
    expect(g.rollback(board)).toBeNull();
    g.resume("user");
    for (const i of EMPTIES) if (i !== A) g.setValue(i, SOLUTION[i]);
    expect(g.status).toBe("solved");
    expect(g.addCheckpoint()).toBe(false);
    expect(g.rollback(board)).toBeNull();
    expect(g.isSolved()).toBe(true);
  });

  // The checkpoint lacks only `missing`; the board has it right and `bad`
  // wrong. Which of rollback, undo and redo passes through the full correct
  // board half way depends on which cell comes first.
  it.each([["before", A, B], ["after", B, A]])(
    "never solves on a mix of two boards (missing cell %s the wrong one)", (_, missing, bad) => {
      const g = newGame();
      for (const i of EMPTIES) if (i !== missing) g.setValue(i, SOLUTION[i]);
      g.addCheckpoint();
      const [{ board }] = g.checkpoints;
      g.setValue(bad, wrongDigit(bad));
      g.setValue(missing, SOLUTION[missing]);
      expect(g.status).toBe("playing");
      g.rollback(board);
      expect(g.status).toBe("playing");
      g.undo();
      expect(g.status).toBe("playing");
      g.redo();
      expect(g.status).toBe("playing");
      expect(g.timer.running).toBe(true);
    });
});

describe("saved checkpoints", () => {
  it("round-trip with the game", () => {
    const now = fakeClock();
    const g = newGame(now);
    g.addCheckpoint();
    now.advance(9000);
    g.setValue(A, 1);
    g.addCheckpoint();
    const r = restore(g);
    expect(r.checkpoints).toEqual(g.checkpoints);
    r.resume("hidden");
    r.rollback(r.checkpoints[1].board);
    expect(r.values[A]).toBe(0);
  });

  it("restore a game whose list is missing or not a list as having none", () => {
    for (const checkpoints of [undefined, null, "x", {}, 5]) {
      expect(restore(newGame(), { checkpoints })?.checkpoints).toEqual([]);
    }
  });

  const good = { board: boardWith(A, 1), elapsedMs: 1000 };
  const given = GIVENS.findIndex((v) => v !== 0);
  it.each([
    ["does not decode", { board: "ws1.nope", elapsedMs: 1 }],
    ["is not a string", { board: [boardWith(A, 2)], elapsedMs: 1 }],
    ["is null", null],
    ["names another puzzle", { board: boardWith(A, 2, 100002), elapsedMs: 1 }],
    ["differs in a given", { board: boardWith(given, (GIVENS[given] % 9) + 1), elapsedMs: 1 }],
    ["is the solution", {
      board: encodeBoard({ puzzleId: 100001, values: SOLUTION, candidates: new Array(81).fill(0) }),
      elapsedMs: 1,
    }],
    ["has no time", { board: boardWith(A, 2) }],
    ["has a negative time", { board: boardWith(A, 2), elapsedMs: -1 }],
    ["repeats a board", { board: good.board, elapsedMs: 5 }],
  ])("drop only an entry that %s", (_, bad) => {
    expect(restore(newGame(), { checkpoints: [good, bad] })?.checkpoints).toEqual([good]);
  });

  it("keep the first 8 of a longer list", () => {
    const list = EMPTIES.slice(0, 10).map((i, n) => ({ board: boardWith(i, 1), elapsedMs: n }));
    expect(restore(newGame(), { checkpoints: list })?.checkpoints).toEqual(list.slice(0, 8));
  });
});

describe("hasMoves", () => {
  it("looks at the board and at the checkpoints", () => {
    const g = newGame();
    expect(g.hasMoves()).toBe(false);
    g.addCheckpoint();
    expect(g.hasMoves()).toBe(false);
    const [{ board }] = g.checkpoints;
    g.toggleCandidate(A, 1);
    expect(g.hasMoves()).toBe(true);
    g.addCheckpoint();
    g.rollback(board);
    expect(g.hasMoves()).toBe(true);
  });
});
