// Notes: auto (openspec/changes/auto-notes/specs/cell-input/spec.md).
import { expect, test } from "@playwright/test";
import { cell, fill, firstEmpty, open, puzzle, type } from "./helpers.js";

const P = puzzle(100001);
const modeButton = (page) => page.locator(".keypad .mode");
const marks = (page, i) => cell(page, i).locator(".cands span");
const only = (d) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => (d.includes(k) ? String(k) : ""));

async function auto(page) {
  await modeButton(page).click();
  await modeButton(page).click();
  await expect(modeButton(page)).toHaveText("Notes: auto");
}

test("the Notes button, N and Space cycle off → on → auto → off", async ({ page }) => {
  await open(page, P.id);
  await expect(modeButton(page)).toHaveText("Notes: off");
  for (const label of ["Notes: on", "Notes: auto", "Notes: off"]) {
    await modeButton(page).click();
    await expect(modeButton(page)).toHaveText(label);
  }
  await cell(page, firstEmpty(P)).click();
  for (const [key, label] of [["KeyN", "Notes: on"], ["Space", "Notes: auto"], ["KeyN", "Notes: off"]]) {
    await page.keyboard.press(key);
    await expect(modeButton(page)).toHaveText(label);
  }
});

test("auto mode is kept after a reload", async ({ page }) => {
  await open(page, P.id);
  await auto(page);
  await page.reload();
  await expect(modeButton(page)).toHaveText("Notes: auto");
});

test("one digit is big, two are notes, one left is big again, none is empty", async ({ page }) => {
  await open(page, P.id);
  await auto(page);
  const i = firstEmpty(P);
  await type(page, i, 4);
  await expect(cell(page, i)).toHaveText("4");
  await expect(cell(page, i)).toHaveClass(/\buser\b/);
  await type(page, i, 7);
  await expect(marks(page, i)).toHaveText(only([4, 7]));
  await type(page, i, 4);
  await expect(cell(page, i)).toHaveText("7");
  await type(page, i, 7);
  await expect(cell(page, i)).toHaveAttribute("data-value", "0");
  await expect(cell(page, i)).toHaveAttribute("data-candidates", "0");
});

test("Shift + digit in auto mode gives a single small note", async ({ page }) => {
  await open(page, P.id);
  await auto(page);
  const i = firstEmpty(P);
  await type(page, i, 4, { candidate: true });
  await expect(marks(page, i)).toHaveText(only([4]));
});

test("switching to auto changes no cell; auto continues from a single note", async ({ page }) => {
  await open(page, P.id);
  const i = firstEmpty(P);
  await modeButton(page).click(); // on
  await type(page, i, 3);
  await modeButton(page).click(); // auto
  await expect(marks(page, i)).toHaveText(only([3]));
  await type(page, i, 6);
  await expect(marks(page, i)).toHaveText(only([3, 6]));
});

test("Check marks a wrong digit entered in auto mode", async ({ page }) => {
  await open(page, P.id);
  await auto(page);
  const i = firstEmpty(P);
  await type(page, i, P.solution[i] === 9 ? 1 : 9);
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.locator("#message")).toHaveText("1 mistake.");
  await expect(cell(page, i)).toHaveClass(/\bwrong\b/);
});

test("Backspace clears and undo crosses the value/notes boundary", async ({ page }) => {
  await open(page, P.id);
  await auto(page);
  const i = firstEmpty(P);
  await type(page, i, 4);
  await type(page, i, 7);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(cell(page, i)).toHaveText("4");
  await type(page, i, 7);
  await page.keyboard.press("Backspace");
  await expect(cell(page, i)).toHaveAttribute("data-value", "0");
  await expect(cell(page, i)).toHaveAttribute("data-candidates", "0");
});

test("the keypad enters auto digits too", async ({ page }) => {
  await open(page, P.id);
  await auto(page);
  const i = firstEmpty(P);
  await cell(page, i).click();
  await page.locator('.keypad [data-digit="2"]').click();
  await expect(cell(page, i)).toHaveText("2");
  await page.locator('.keypad [data-digit="5"]').click();
  await expect(marks(page, i)).toHaveText(only([2, 5]));
});

test("solving the puzzle in auto mode shows the completion message", async ({ page }) => {
  await open(page, P.id);
  await auto(page);
  // In an empty cell, one digit in auto mode is the value.
  await fill(page, P);
  const dlg = page.locator("dialog#completion");
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('[data-field="puzzle"]')).toHaveText(`#${P.id}`);
  await expect(dlg.locator('[data-field="result"]')).toHaveText("clean");
});
