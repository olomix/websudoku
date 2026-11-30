import { expect, test } from "@playwright/test";
import { cell, open, puzzle, type } from "./helpers.js";

const P = puzzle(100001);

const row = (i) => Math.floor(i / 9);
const col = (i) => i % 9;
const box = (i) => Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3);
const arePeers = (a, b) => a !== b && (row(a) === row(b) || col(a) === col(b) || box(a) === box(b));

// SEL is a given; OTHER holds the same digit, so it is outside SEL's units.
const SEL = P.givens.findIndex((g) => g !== 0);
const D = P.givens[SEL];
const OTHER = P.givens.findIndex((g, i) => g === D && i !== SEL);
const empties = P.givens.map((g, i) => (g ? -1 : i)).filter((i) => i >= 0);
const [NOTE, NOTE_WITHOUT, NOTES_ONLY] = empties.filter((i) => !arePeers(i, SEL));
const PEER = empties.find((i) => row(i) === row(SEL));
// An empty cell whose answer is D, so entering D there makes no conflict.
const ENTERED = empties.find((i) => P.solution[i] === D && !arePeers(i, SEL) && i !== NOTE);
const OTHER_DIGIT = (D % 9) + 1;

const SAME = /\bsame\b/;

async function addNotes(page, i, digits) {
  for (const d of digits) await type(page, i, d, { candidate: true });
}

/** Computed background and ring, the two things the same-digit look sets. */
const look = (page, i) => cell(page, i).evaluate((el) => {
  const s = getComputedStyle(el);
  return { background: s.backgroundColor, ring: s.boxShadow };
});

/** Color and size of the cell's first visible note. */
const noteStyle = (page, i) => cell(page, i).locator(".cands span").filter({ hasText: /\d/ }).first()
  .evaluate((el) => {
    const s = getComputedStyle(el);
    return { color: s.color, size: s.fontSize, weight: s.fontWeight };
  });

test("value cells with the selected digit get the highlight, others do not", async ({ page }) => {
  await open(page, P.id);
  const another = P.givens.findIndex((g) => g !== 0 && g !== D);
  await type(page, ENTERED, D);
  await cell(page, SEL).click();
  await expect(cell(page, OTHER)).toHaveClass(SAME);
  await expect(cell(page, ENTERED)).toHaveClass(SAME);
  await expect(cell(page, another)).not.toHaveClass(SAME);
  await expect(cell(page, SEL)).not.toHaveClass(SAME);
});

test("a matching value in conflict shows the conflict background", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, P.id);
  await type(page, PEER, D);
  await cell(page, SEL).click();
  await expect(cell(page, PEER)).toHaveClass(/\bconflict\b/);
  await expect(cell(page, PEER)).toHaveCSS("background-color", "rgb(253, 232, 232)");
});

test("note cells with the selected digit get the highlight", async ({ page }) => {
  await open(page, P.id);
  await addNotes(page, NOTE, [OTHER_DIGIT, D]);
  await addNotes(page, NOTE_WITHOUT, [OTHER_DIGIT]);
  await addNotes(page, PEER, [D, OTHER_DIGIT]);
  await cell(page, SEL).click();
  await expect(cell(page, NOTE)).toHaveClass(SAME);
  await expect(cell(page, NOTE_WITHOUT)).not.toHaveClass(SAME);
  await expect(cell(page, PEER)).toHaveClass(SAME);
  // The peer cell keeps its `peer` class; the same-digit look must still win.
  expect(await look(page, PEER)).toEqual(await look(page, NOTE));
});

test("the highlight follows the notes on undo", async ({ page }) => {
  await open(page, P.id);
  await addNotes(page, NOTE, [OTHER_DIGIT, D]);
  await cell(page, SEL).click();
  await expect(cell(page, NOTE)).toHaveClass(SAME);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(cell(page, NOTE)).toHaveAttribute("data-candidates", String(1 << (OTHER_DIGIT - 1)));
  await expect(cell(page, SEL)).toHaveClass(/\bsel\b/);
  await expect(cell(page, NOTE)).not.toHaveClass(SAME);
});

test("no highlight when the selected cell has no value", async ({ page }) => {
  await open(page, P.id);
  await addNotes(page, NOTE, [D]);
  await addNotes(page, NOTES_ONLY, [D, OTHER_DIGIT]);
  await expect(page.locator(".cell.same")).toHaveCount(0);
  await cell(page, NOTE_WITHOUT).click();
  await expect(page.locator(".cell.same")).toHaveCount(0);
});

for (const scheme of ["light", "dark"]) {
  test(`a note cell looks like a value cell in the ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page, P.id);
    await addNotes(page, NOTE, [D]);
    await addNotes(page, NOTE_WITHOUT, [OTHER_DIGIT]);
    await cell(page, SEL).click();
    await expect(cell(page, NOTE)).toHaveClass(SAME);
    await expect(cell(page, OTHER)).toHaveClass(SAME);
    expect(await look(page, NOTE)).toEqual(await look(page, OTHER));
    await expect(cell(page, NOTE_WITHOUT)).not.toHaveClass(SAME);
    expect(await noteStyle(page, NOTE)).toEqual(await noteStyle(page, NOTE_WITHOUT));
  });
}
