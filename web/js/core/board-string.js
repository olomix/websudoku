// @ts-check
/**
 * The board string: a short, copyable form of the cells of one board
 * (board-saves spec; design D1). `ws1.<id>.<cells>.<check>`, always 155
 * characters. No DOM, storage or catalog work here.
 */
import { CELLS } from "./grid.js";

const VERSION = "ws1";
// RFC 4648 section 5 (base64url).
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const CODE_BITS = 10;
const CHAR_BITS = 6;
// 81 cells x 10 bits = 810 bits, exactly 135 characters: no padding.
const CELL_CHARS = (CELLS * CODE_BITS) / CHAR_BITS;
// Codes 0..511 are a notes mask (0 = empty); VALUE + v is the value v.
const VALUE = 512;

const SHAPE = new RegExp(
  `^([a-z]+[0-9]+)\\.([1-4][0-9]{5})\\.([A-Za-z0-9_-]{${CELL_CHARS}})\\.([0-9a-f]{8})$`);

/**
 * FNV-1a 32-bit of an ASCII string, as 8 lowercase hex digits. Not a
 * signature: it only finds a string that was damaged on the way.
 * @param {string} s
 */
function check(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * @param {{ puzzleId: number, values: number[], candidates: number[] }} board
 * @returns {string}
 */
export function encodeBoard({ puzzleId, values, candidates }) {
  let out = "";
  let acc = 0;
  let bits = 0;
  for (let i = 0; i < CELLS; i++) {
    const code = values[i] ? VALUE + values[i] : candidates[i];
    acc = (acc << CODE_BITS) | code;
    bits += CODE_BITS;
    while (bits >= CHAR_BITS) {
      bits -= CHAR_BITS;
      out += ALPHABET[(acc >> bits) & 63];
      acc &= (1 << bits) - 1;
    }
  }
  const body = `${VERSION}.${puzzleId}.${out}`;
  return `${body}.${check(body)}`;
}

/**
 * @typedef {{ ok: true, puzzleId: number, values: number[], candidates: number[] }
 *   | { ok: false, reason: "format" | "version" | "check" }} Decoded
 */

/**
 * Read a board string. Surrounding whitespace is ignored; anything else
 * that does not fit the format is refused with the reason.
 * @param {unknown} text
 * @returns {Decoded}
 */
export function decodeBoard(text) {
  const m = SHAPE.exec(String(text ?? "").trim());
  if (!m) return { ok: false, reason: "format" };
  const [, version, id, cells, sum] = m;
  if (version !== VERSION) return { ok: false, reason: "version" };
  if (check(`${version}.${id}.${cells}`) !== sum) return { ok: false, reason: "check" };

  const values = [];
  const candidates = [];
  let acc = 0;
  let bits = 0;
  for (const ch of cells) {
    acc = (acc << CHAR_BITS) | ALPHABET.indexOf(ch);
    bits += CHAR_BITS;
    if (bits < CODE_BITS) continue;
    bits -= CODE_BITS;
    const code = (acc >> bits) & 1023;
    acc &= (1 << bits) - 1;
    if (code < VALUE) {
      values.push(0);
      candidates.push(code);
    } else if (code > VALUE && code <= VALUE + 9) {
      values.push(code - VALUE);
      candidates.push(0);
    } else {
      return { ok: false, reason: "format" };
    }
  }
  return { ok: true, puzzleId: Number(id), values, candidates };
}
