// Solved panel and replays (openspec/changes/solved-panel/specs/game-completion/spec.md).
import { expect, test } from "@playwright/test";
import { cell, fill, firstEmpty, open, puzzle, stubClipboard } from "./helpers.js";

const P = puzzle(100001);
const panel = (page) => page.locator("#solved-panel");
const panelField = (page, f) => panel(page).locator(`[data-field="${f}"]`);

async function solveAndClose(page, skip = []) {
  await fill(page, P, skip);
  await page.locator("dialog#completion").getByRole("button", { name: "Close" }).click();
  await expect(page.locator("dialog#completion")).toHaveCount(0);
}

test("the panel shows after the dialog closes, in place of the keypad", async ({ page }) => {
  await open(page, P.id);
  await solveAndClose(page);
  await expect(panel(page)).toBeVisible();
  await expect(page.locator("#keypad")).toBeHidden();
  await expect(panelField(page, "result")).toHaveText("clean");
  for (const name of ["New puzzle", "Share result", "Play again"]) {
    await expect(panel(page).getByRole("button", { name })).toBeVisible();
  }
});

test("after a reload the panel shows the same time and label, and keys change nothing", async ({ page }) => {
  await open(page, P.id);
  await solveAndClose(page);
  const time = await panelField(page, "time").textContent();
  await page.reload();
  await expect(panel(page)).toBeVisible();
  await expect(page.locator("#keypad")).toBeHidden();
  await expect(panelField(page, "time")).toHaveText(time);
  await expect(panelField(page, "result")).toHaveText("clean");
  await expect(page.getByRole("button", { name: "Pause" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Check" })).toBeDisabled();
  const i = firstEmpty(P);
  const before = await cell(page, i).textContent();
  await cell(page, i).click();
  await page.keyboard.press("Backspace");
  await page.keyboard.press(`Digit${P.solution[i] === 9 ? 1 : 9}`);
  await expect(cell(page, i)).toHaveText(before);
});

test("New puzzle opens another puzzle of the same level", async ({ page }) => {
  await open(page, P.id);
  await solveAndClose(page);
  await panel(page).getByRole("button", { name: "New puzzle" }).click();
  await expect(page).not.toHaveURL(/\?id=100001$/);
  await expect(page).toHaveURL(/\?id=1\d{5}$/);
  await expect(panel(page)).toBeHidden();
  await expect(page.locator("#keypad")).toBeVisible();
  await expect(page.locator(".cell.user")).toHaveCount(0);
  await expect(page.locator(".clock")).not.toHaveText("0:00", { timeout: 3000 });
});

test("Play again resets the board and timer; the next solve is a replay and keeps the best", async ({ page }) => {
  await stubClipboard(page);
  await open(page, P.id);
  await solveAndClose(page);
  const best = await panelField(page, "best").textContent();
  await panel(page).getByRole("button", { name: "Play again" }).click();
  await expect(page).toHaveURL(/\?id=100001$/);
  await expect(page.locator("#keypad")).toBeVisible();
  await expect(panel(page)).toBeHidden();
  await expect(page.locator(".cell.user")).toHaveCount(0);
  await expect(page.locator(".clock")).toHaveText(/^0:0\d$/);
  await solveAndClose(page);
  await expect(panelField(page, "result")).toHaveText("replay");
  await expect(panelField(page, "best")).toHaveText(best);
  await panel(page).getByRole("button", { name: "Share result" }).click();
  const [text] = await page.evaluate(() => window.__copied);
  expect(text.split("\n")[0]).toMatch(/^Sudoku #100001 \(Easy\) — solved in \d+:\d\d, replay$/);
});

test("a reload during a replay keeps it a replay", async ({ page }) => {
  await open(page, P.id);
  await solveAndClose(page);
  await panel(page).getByRole("button", { name: "Play again" }).click();
  const i = firstEmpty(P);
  await cell(page, i).click();
  await page.keyboard.press(`Digit${P.solution[i]}`);
  await page.reload();
  await expect(cell(page, i)).toHaveText(String(P.solution[i]));
  await expect(page.locator("#keypad")).toBeVisible();
  // Cell i already holds its digit; typing it again would clear it.
  await solveAndClose(page, [i]);
  await expect(panelField(page, "result")).toHaveText("replay");
});
