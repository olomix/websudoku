// Auto notes mode (openspec/changes/auto-notes/specs/cell-input/spec.md).
import { describe, expect, it } from "vitest";
import { EMPTY, SOLUTION, newGame } from "./helpers.js";

const bit = (d) => 1 << (d - 1);
const state = (g, i) => ({ value: g.values[i], candidates: g.candidates[i] });

describe("Digit entry in Notes: auto", () => {
  it("one digit, then two, then one again", () => {
    const g = newGame();
    g.toggleAuto(EMPTY, 4);
    expect(state(g, EMPTY)).toEqual({ value: 4, candidates: 0 });
    g.toggleAuto(EMPTY, 7);
    expect(state(g, EMPTY)).toEqual({ value: 0, candidates: bit(4) | bit(7) });
    g.toggleAuto(EMPTY, 4);
    expect(state(g, EMPTY)).toEqual({ value: 7, candidates: 0 });
  });

  it("more notes", () => {
    const g = newGame();
    for (const d of [4, 7, 9]) g.toggleAuto(EMPTY, d);
    expect(state(g, EMPTY)).toEqual({ value: 0, candidates: bit(4) | bit(7) | bit(9) });
  });

  it("removing the last digit empties the cell", () => {
    const g = newGame();
    g.toggleAuto(EMPTY, 7);
    g.toggleAuto(EMPTY, 7);
    expect(state(g, EMPTY)).toEqual({ value: 0, candidates: 0 });
  });

  it("continues from notes made in Notes: on", () => {
    const g = newGame();
    g.toggleCandidate(EMPTY, 2);
    g.toggleCandidate(EMPTY, 5);
    g.toggleAuto(EMPTY, 5);
    expect(state(g, EMPTY)).toEqual({ value: 2, candidates: 0 });
  });

  it("continues from a single note", () => {
    const g = newGame();
    g.toggleCandidate(EMPTY, 3);
    g.toggleAuto(EMPTY, 6);
    expect(state(g, EMPTY)).toEqual({ value: 0, candidates: bit(3) | bit(6) });
  });

  it("all nine digits give nine notes", () => {
    const g = newGame();
    for (let d = 1; d <= 9; d++) g.toggleAuto(EMPTY, d);
    expect(state(g, EMPTY)).toEqual({ value: 0, candidates: 0x1ff });
  });

  it("ignores digits out of range", () => {
    const g = newGame();
    expect(g.toggleAuto(EMPTY, 0)).toBe(false);
    expect(g.toggleAuto(EMPTY, 10)).toBe(false);
  });
});

describe("Auto mode with givens, undo and solving", () => {
  it("never changes a given cell", () => {
    const g = newGame();
    expect(g.toggleAuto(0, 1)).toBe(false);
    expect(g.values[0]).toBe(5);
  });

  it("is one undo step across the value/notes boundary", () => {
    const g = newGame();
    g.toggleAuto(EMPTY, 4);
    g.toggleAuto(EMPTY, 7);
    expect(g.history).toHaveLength(2);
    g.undo();
    expect(state(g, EMPTY)).toEqual({ value: 4, candidates: 0 });
    g.undo();
    expect(state(g, EMPTY)).toEqual({ value: 0, candidates: 0 });
    g.redo();
    expect(state(g, EMPTY)).toEqual({ value: 4, candidates: 0 });
  });

  it("an auto value counts for Check, conflicts and fullness", () => {
    const g = newGame();
    g.toggleAuto(EMPTY, 5); // the 5 at index 0 shares row and box
    expect(g.conflicts().has(EMPTY)).toBe(true);
    expect(g.check()).toEqual([EMPTY]);
    g.toggleAuto(EMPTY, 5);
    g.toggleAuto(EMPTY, SOLUTION[EMPTY]);
    expect(g.check()).toEqual([]);
  });

  it("notes made in auto mode count as empty", () => {
    const k = newGame();
    SOLUTION.forEach((d, i) => { if (!k.isGiven(i) && i !== EMPTY) k.toggleAuto(i, d); });
    k.toggleAuto(EMPTY, 1);
    k.toggleAuto(EMPTY, 2);
    expect(k.isFull()).toBe(false);
    expect(k.status).toBe("playing");
  });

  it("completes the puzzle through auto values", () => {
    const g = newGame();
    SOLUTION.forEach((d, i) => { if (!g.isGiven(i)) g.toggleAuto(i, d); });
    expect(g.isSolved()).toBe(true);
    expect(g.toggleAuto(EMPTY, 1)).toBe(false);
  });

  it("an ignored press keeps the undo and redo history", () => {
    const g = newGame();
    g.toggleAuto(EMPTY, 4);
    g.toggleAuto(3, 6);
    g.undo();
    expect(g.future).toHaveLength(1);
    expect(g.toggleAuto(0, 1)).toBe(false); // given cell
    expect(g.toggleCandidate(EMPTY, 2)).toBe(false); // Shift + digit on a value
    expect(g.history).toHaveLength(1);
    expect(g.redo()).toEqual([3]);
    expect(g.values[3]).toBe(6);
  });

  it("does nothing while paused", () => {
    const g = newGame();
    g.pause("user");
    expect(g.toggleAuto(EMPTY, 4)).toBe(false);
  });
});
