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
  await expect(page.getByRole("button", { name: "Check", exact: true })).toBeDisabled();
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
  // A fresh game: no history to undo, and the saved time starts from zero
  // (well below the first solve, which took seconds of typing).
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  const times = await page.evaluate(() => ({
    replay: JSON.parse(localStorage.getItem("ws:v1:game")).elapsedMs,
    first: JSON.parse(localStorage.getItem("ws:v1:solved")).results["100001"].timeMs,
  }));
  expect(times.replay).toBeLessThan(1000);
  expect(times.first).toBeGreaterThan(times.replay);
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

// Data saved before the solved list existed (game-completion: "Already-solved
// puzzles are remembered"). addInitScript runs on every load, so seed once.
async function seedOnce(page, entries) {
  await page.addInitScript((entries) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, JSON.stringify(v));
  }, entries);
}

test("an older best time makes the next solve a replay that keeps the best", async ({ page }) => {
  await seedOnce(page, { "ws:v1:best": { v: 1, times: { 100001: { timeMs: 999_000, date: "2026-11-01" } } } });
  await open(page, P.id);
  await solveAndClose(page);
  await expect(panelField(page, "result")).toHaveText("replay");
  await expect(panelField(page, "best")).toHaveText("16:39");
});

test("an older assisted solved game shows its panel, and Play again is a replay", async ({ page }) => {
  await seedOnce(page, {
    "ws:v1:game": {
      v: 1, puzzleId: P.id, values: P.solution, candidates: new Array(81).fill(0),
      elapsedMs: 61_000, status: "solved", pauseReason: null, assisted: true,
      savedAt: "2026-11-01T10:00:00Z", rev: 1,
    },
  });
  await open(page, P.id);
  await expect(panel(page)).toBeVisible();
  await expect(page.locator("#keypad")).toBeHidden();
  await expect(panelField(page, "time")).toHaveText("1:01");
  await expect(panelField(page, "result")).toHaveText("assisted");
  await expect(panelField(page, "best")).toBeHidden();
  await panel(page).getByRole("button", { name: "Play again" }).click();
  await expect(page.locator(".cell.user")).toHaveCount(0);
  await solveAndClose(page);
  await expect(panelField(page, "result")).toHaveText("replay");
  await expect(panelField(page, "best")).toBeHidden();
});
