import { describe, expect, it } from "vitest";
import { decodeBoard, encodeBoard } from "../../web/js/core/board-string.js";
import { parseGrid } from "../../web/js/core/grid.js";
import { EASY } from "./fixtures.js";

const SHAPE = /^ws1\.[1-4][0-9]{5}\.[A-Za-z0-9_-]{135}\.[0-9a-f]{8}$/;

function board() {
  const values = parseGrid(EASY);
  values[2] = 4;
  const candidates = new Array(81).fill(0);
  candidates[3] = 0b000100010; // notes 2 and 6
  candidates[78] = 0b111111111; // all nine notes
  return { puzzleId: 100001, values, candidates };
}

// Pinned by hand: cells 0..2 are values 5, 3, 4 = codes 517, 515, 516, which
// read MSB first as "gWA4". A change to the D1 packing breaks this test.
const FIXED = "ws1.100001.gWA4ECKBwAAAAAAgYAAAgGCYFAAAAAACCYIAAAAAACBgAggAAAACBgAAAAIDgQAAAggAIDAAAIBgcAAAACAgAAAAIGACBgAAAAAAgKCAAAAAAAgSAYJAAAIFAAAAAACCAAf-B4J.cac36ff8";

/** Change one character of the cells part to another valid one. */
function damage(s) {
  const i = 20;
  return s.slice(0, i) + (s[i] === "A" ? "B" : "A") + s.slice(i + 1);
}

describe("board string", () => {
  it("round-trips givens, values and notes", () => {
    const b = board();
    const s = encodeBoard(b);
    expect(s).toMatch(SHAPE);
    expect(s).toHaveLength(155);
    expect(decodeBoard(s)).toEqual({ ok: true, ...b });
  });

  it("round-trips an empty board", () => {
    const b = { puzzleId: 400123, values: new Array(81).fill(0), candidates: new Array(81).fill(0) };
    expect(decodeBoard(encodeBoard(b))).toEqual({ ok: true, ...b });
  });

  it("keeps the D1 packing: a fixed string decodes to known arrays and back", () => {
    expect(decodeBoard(FIXED)).toEqual({ ok: true, ...board() });
    expect(encodeBoard(board())).toBe(FIXED);
  });

  it("decodes a value cell with no notes", () => {
    const b = board();
    b.candidates[2] = 0b11; // notes on a cell that holds a value are not kept
    const d = decodeBoard(encodeBoard(b));
    expect(d.ok && d.values[2]).toBe(4);
    expect(d.ok && d.candidates[2]).toBe(0);
  });

  it("ignores surrounding whitespace", () => {
    expect(decodeBoard(`  ${FIXED}\n`).ok).toBe(true);
  });

  it("refuses garbage, a wrong length and a bad cell code as format", () => {
    expect(decodeBoard("hello")).toEqual({ ok: false, reason: "format" });
    expect(decodeBoard(FIXED.replace(".gWA4", ".gWA"))).toEqual({ ok: false, reason: "format" });
    expect(decodeBoard(`${FIXED} x`)).toEqual({ ok: false, reason: "format" });
    expect(decodeBoard(null)).toEqual({ ok: false, reason: "format" });
    // Code 1023 is neither notes nor a value 1..9; give it a valid check.
    const bad = `ws1.100001.${"_".repeat(135)}`;
    const sum = encodeCheck(bad);
    expect(decodeBoard(`${bad}.${sum}`)).toEqual({ ok: false, reason: "format" });
  });

  it("refuses another format version as version", () => {
    expect(decodeBoard(FIXED.replace(/^ws1/, "ws2"))).toEqual({ ok: false, reason: "version" });
  });

  it("refuses one changed character as check", () => {
    expect(decodeBoard(damage(FIXED))).toEqual({ ok: false, reason: "check" });
  });
});

/** FNV-1a 32-bit, written out here so the test does not trust the codec. */
function encodeCheck(s) {
  let h = 0x811c9dc5;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}
