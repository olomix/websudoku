import { expect, test } from "@playwright/test";
import { encodeBoard } from "../../web/js/core/board-string.js";
import { cell, fill, firstEmpty, open, puzzle, type } from "./helpers.js";

const P = puzzle(100001);
const Q = puzzle(100002);
const [A, B, C, D] = [0, 1, 2, 3].map((n) => firstEmpty(P, n));
const wrongDigit = (i) => (P.solution[i] % 9) + 1;

// Exact names: "Checkpoint" and "Go back to…" contain "Check" and "Go".
const button = (page, name) => page.getByRole("button", { name, exact: true });
const make = (page) => button(page, "Checkpoint");
const list = (page) => page.getByRole("list", { name: "Checkpoints" }).getByRole("button");
const undo = (page) => button(page, "Undo");
const redo = (page) => button(page, "Redo");
const marked = (page) => page.locator('.checkpoints [aria-current="true"]');

const cellsOf = (page) => page.$$eval(".cell", (els) => els
  .map((e) => [Number(e.dataset.i), Number(e.dataset.value), Number(e.dataset.candidates)])
  .sort((a, b) => a[0] - b[0])
  .map(([, v, c]) => [v, v ? 0 : c]));

const savedGame = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("ws:v1:game")));

/**
 * Change the auto-save and reload. Its newer revision makes the page-hide
 * save skip, so the reload restores the change.
 */
async function patchSave(page, patch) {
  await page.evaluate((patch) => {
    const g = JSON.parse(localStorage.getItem("ws:v1:game"));
    localStorage.setItem("ws:v1:game", JSON.stringify({ ...g, ...patch, rev: g.rev + 1000 }));
  }, patch);
  await page.reload();
  await expect(page.locator(".info .id")).toHaveText(/^#\d{6}$/);
}

const boardOf = (p, edit) => {
  const values = [...p.givens];
  edit?.(values);
  return encodeBoard({ puzzleId: p.id, values, candidates: new Array(81).fill(0) });
};

async function loadText(page, text) {
  await page.click("#load");
  await page.fill("#board-text", text);
  await page.click("#load-text");
}

test("a checkpoint takes back a failed guess, and the clock runs on", async ({ page }) => {
  await open(page, P.id);
  await patchSave(page, { elapsedMs: 242_000 });
  await type(page, A, P.solution[A]);
  await type(page, B, 2, { candidate: true });
  await type(page, B, 7, { candidate: true });
  const before = await cellsOf(page);
  await make(page).click();
  await expect(list(page)).toHaveText([/^4:0\d$/]);
  expect(await cellsOf(page)).toEqual(before);
  const label = await list(page).first().textContent();
  expect((await savedGame(page)).checkpoints).toHaveLength(1);

  await patchSave(page, { elapsedMs: 570_000 });
  await expect(list(page)).toHaveText([label]);
  await type(page, A, wrongDigit(A));
  await type(page, B, wrongDigit(B));
  await type(page, C, 5, { candidate: true });
  await list(page).first().click();
  expect(await cellsOf(page)).toEqual(before);
  await expect(page.locator(".clock")).toHaveText(/^9:3\d$/);
  await expect(cell(page, C)).toHaveClass(/\bsel\b/);
});

test("newest first; the mark follows the board and gates the button", async ({ page }) => {
  await open(page, P.id);
  await patchSave(page, { elapsedMs: 60_000 });
  await make(page).click();
  await expect(make(page)).toBeDisabled();
  await expect(marked(page)).toHaveText(/^1:0\d$/);
  await type(page, A, 1);
  await expect(make(page)).toBeEnabled();
  await expect(marked(page)).toHaveCount(0);
  await undo(page).click();
  await expect(marked(page)).toHaveText(/^1:0\d$/);
  await expect(make(page)).toBeDisabled();

  await patchSave(page, { elapsedMs: 120_000 });
  await type(page, A, 1);
  await make(page).click();
  await expect(list(page)).toHaveText([/^2:0\d$/, /^1:0\d$/]);
  await list(page).nth(1).click();
  await expect(cell(page, A)).toHaveAttribute("data-value", "0");
  await expect(marked(page)).toHaveText(/^1:0\d$/);
  await expect(make(page)).toBeDisabled();
  // The newer one stays and still works.
  await list(page).first().click();
  await expect(cell(page, A)).toHaveText("1");
  await expect(list(page)).toHaveCount(2);
});

test("the ninth checkpoint removes the oldest; 8 fit a 320 px screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, P.id);
  await patchSave(page, {
    elapsedMs: 600_000,
    checkpoints: [8, 7, 6, 5, 4, 3, 2, 1].map((n) => ({
      board: boardOf(P, (v) => { v[A] = n; }), elapsedMs: n * 60_000,
    })),
  });
  await expect(list(page)).toHaveText(["8:00", "7:00", "6:00", "5:00", "4:00", "3:00", "2:00", "1:00"]);
  await list(page).last().scrollIntoViewIfNeeded();
  await type(page, B, 1);
  await make(page).click();
  await expect(list(page)).toHaveCount(8);
  await expect(list(page).first()).toHaveText(/^10:0\d$/);
  await expect(list(page).last()).toHaveText("2:00");
  await expect(list(page).first()).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a rollback is one undo step", async ({ page }) => {
  await open(page, P.id);
  await make(page).click();
  const start = await cellsOf(page);
  await type(page, A, 1);
  await type(page, B, 2);
  await type(page, C, 3, { candidate: true });
  const before = await cellsOf(page);
  await list(page).first().click();
  expect(await cellsOf(page)).toEqual(start);
  await undo(page).click();
  expect(await cellsOf(page)).toEqual(before);
  await redo(page).click();
  expect(await cellsOf(page)).toEqual(start);
  for (let n = 0; n < 4; n++) await undo(page).click();
  expect(await cellsOf(page)).toEqual(start);
  await expect(undo(page)).toBeDisabled();
});

test("choosing the marked checkpoint changes nothing, redo stays", async ({ page }) => {
  await open(page, P.id);
  await make(page).click();
  await type(page, A, 1);
  await undo(page).click();
  await list(page).first().click();
  await expect(redo(page)).toBeEnabled();
  await redo(page).click();
  await expect(cell(page, A)).toHaveText("1");
});

test("Check marks: a checkpoint keeps them, a rollback clears only changed cells", async ({ page }) => {
  await open(page, P.id);
  await type(page, A, wrongDigit(A));
  await make(page).click();
  await type(page, B, wrongDigit(B));
  await button(page, "Check").click();
  await expect(page.locator(".cell.wrong")).toHaveCount(2);
  await type(page, C, 1, { candidate: true });
  await make(page).click();
  await expect(page.locator(".cell.wrong")).toHaveCount(2);
  await list(page).last().click();
  await expect(cell(page, A)).toHaveClass(/\bwrong\b/);
  await expect(page.locator(".cell.wrong")).toHaveCount(1);
  await undo(page).click();
  await button(page, "Check").click();
  await expect(page.locator(".cell.wrong")).toHaveCount(2);
  await redo(page).click();
  await expect(cell(page, A)).toHaveClass(/\bwrong\b/);
  await expect(page.locator(".cell.wrong")).toHaveCount(1);
});

test("a rollback keeps a clean result clean", async ({ page }) => {
  await open(page, P.id);
  await make(page).click();
  await type(page, A, wrongDigit(A));
  await list(page).first().click();
  await fill(page, P);
  await expect(page.locator('dialog#completion [data-field="result"]')).toHaveText("clean");
  await page.locator("dialog#completion").getByRole("button", { name: "Close" }).click();
  await expect(make(page)).toBeHidden();
  await expect(page.locator(".checkpoints")).toBeHidden();
  // Play again is a new game.
  await page.locator("#solved-panel").getByRole("button", { name: "Play again" }).click();
  await expect(make(page)).toBeEnabled();
  await expect(list(page)).toHaveCount(0);
});

test("a rollback does not take back an assisted result", async ({ page }) => {
  await open(page, P.id);
  await make(page).click();
  await type(page, A, wrongDigit(A));
  await button(page, "Check").click();
  await list(page).first().click();
  await fill(page, P);
  await expect(page.locator('dialog#completion [data-field="result"]')).toHaveText("assisted");
});

test("nothing is available while paused", async ({ page }) => {
  await open(page, P.id);
  await make(page).click();
  await type(page, A, 1);
  await page.click("#pause");
  await expect(make(page)).toBeDisabled();
  await expect(list(page).first()).toBeDisabled();
  await page.click("#resume");
  await expect(make(page)).toBeEnabled();
  await list(page).first().click();
  await expect(cell(page, A)).toHaveAttribute("data-value", "0");
});

test("checkpoints survive a reload; another puzzle starts with none", async ({ page }) => {
  await open(page, P.id);
  await make(page).click();
  await type(page, A, 1);
  await make(page).click();
  const labels = await list(page).allTextContents();
  await page.reload();
  await expect(list(page)).toHaveText(labels);
  await list(page).last().click();
  await expect(cell(page, A)).toHaveAttribute("data-value", "0");
  await page.fill(".goto input", String(Q.id));
  await page.press(".goto input", "Enter");
  await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
  await expect(list(page)).toHaveCount(0);
});

test("an auto-save without checkpoints, or with a damaged one, still loads", async ({ page }) => {
  await open(page, P.id);
  await type(page, A, 1);
  await patchSave(page, { checkpoints: undefined });
  await expect(cell(page, A)).toHaveText("1");
  await expect(list(page)).toHaveCount(0);
  await patchSave(page, {
    checkpoints: [{ board: "ws1.damaged", elapsedMs: 5 }, { board: boardOf(P), elapsedMs: 61_000 }],
  });
  await expect(cell(page, A)).toHaveText("1");
  await expect(list(page)).toHaveText(["1:01"]);
});

test.describe("load", () => {
  test("asks when only a checkpoint holds moves, and drops all after Replace", async ({ page }) => {
    await open(page, P.id);
    await make(page).click();
    await type(page, A, 1);
    await make(page).click();
    await list(page).last().click();
    const start = await cellsOf(page);
    await loadText(page, boardOf(Q));
    await page.click("dialog#replace-board #back");
    await expect(page.locator("dialog#load-dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(list(page)).toHaveCount(2);
    expect(await cellsOf(page)).toEqual(start);
    await loadText(page, boardOf(Q));
    await page.click("dialog#replace-board #replace");
    await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
    await expect(list(page)).toHaveCount(0);
  });

  test("asks nothing when the only checkpoint is the empty board", async ({ page }) => {
    await open(page, P.id);
    await make(page).click();
    await loadText(page, boardOf(Q));
    await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
    await expect(page.locator("dialog#replace-board")).toHaveCount(0);
  });
});

test("a checkpoint of the same board from another tab shows its own time", async ({ page, context }) => {
  await open(page, P.id);
  await patchSave(page, { checkpoints: [{ board: boardOf(P), elapsedMs: 242_000 }] });
  await expect(list(page)).toHaveText(["4:02"]);
  const other = await context.newPage();
  await open(other, P.id);
  await other.evaluate((board) => {
    const g = JSON.parse(localStorage.getItem("ws:v1:game"));
    localStorage.setItem("ws:v1:game", JSON.stringify({
      ...g, checkpoints: [{ board, elapsedMs: 5000 }], rev: g.rev + 1000,
    }));
  }, boardOf(P));
  await expect(list(page)).toHaveText(["0:05"]);
  await expect(list(page).first()).toHaveAccessibleName("Go back to the checkpoint at 0:05");
});

test("a checkpoint from another tab shows up, keeps undo, and is not lost", async ({ page, context }) => {
  await open(page, P.id);
  await type(page, D, 8);
  const other = await context.newPage();
  await open(other, P.id);
  await expect(cell(other, D)).toHaveText("8");
  await page.click("#save");
  await make(other).click();
  await expect(page.locator(".checkpoints li")).toHaveCount(1);
  await expect(page.locator("dialog#save-dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(undo(page)).toBeEnabled();
  await other.close();
  await type(page, A, 1);
  await page.reload();
  await expect(cell(page, A)).toHaveText("1");
  await expect(list(page)).toHaveCount(1);
  await list(page).first().click();
  await expect(cell(page, A)).toHaveAttribute("data-value", "0");
  await expect(cell(page, D)).toHaveText("8");
});
