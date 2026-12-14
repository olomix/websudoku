import { expect, test } from "@playwright/test";
import { decodeBoard, encodeBoard } from "../../web/js/core/board-string.js";
import { cell, fill, firstEmpty, open, openAndLose, puzzle, stubClipboard, type } from "./helpers.js";

const P = puzzle(100001);
const Q = puzzle(100002);
const BAD_BOARD = "This text is not a valid board. Your current game is kept.";

/** A board string of puzzle `p`: its givens, changed by `edit`. */
function boardOf(p, edit) {
  const values = [...p.givens];
  const candidates = new Array(81).fill(0);
  edit?.(values, candidates);
  return encodeBoard({ puzzleId: p.id, values, candidates });
}

/** Value and notes of the 81 cells, in board order. */
const cellsOf = (page) => page.$$eval(".cell", (els) => els
  .map((e) => [Number(e.dataset.i), Number(e.dataset.value), Number(e.dataset.candidates)])
  .sort((a, b) => a[0] - b[0])
  .map(([, v, c]) => [v, v ? 0 : c]));

const savesOf = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("ws:v1:saves") ?? "null")?.saves ?? []);

const undo = (page) => page.getByRole("button", { name: "Undo" });

/**
 * Give the shown game of puzzle `p` some play time: write an auto-save at
 * `ms` and reload. Its newer revision makes the page-hide save skip, so the
 * reload restores it.
 */
async function withPlayTime(page, p, ms) {
  await page.evaluate(({ id, values, ms }) => localStorage.setItem("ws:v1:game", JSON.stringify({
    v: 1, puzzleId: id, values, candidates: new Array(81).fill(0), elapsedMs: ms,
    status: "playing", pauseReason: null, assisted: false, savedAt: new Date().toISOString(), rev: 9999,
  })), { id: p.id, values: p.givens, ms });
  await page.reload();
}

async function saveAs(page, name) {
  await page.click("#save");
  await page.fill("#save-name", name);
  await page.click("#save-confirm");
}

async function loadText(page, text) {
  await page.click("#load");
  await page.fill("#board-text", text);
  await page.click("#load-text");
}

/** Record clipboard writes and answer reads with window.__clip (or refuse). */
async function stubReadClipboard(page, { refuse = false } = {}) {
  await page.addInitScript((refuse) => {
    window.__copied = [];
    window.__clip = "";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (t) => { window.__copied.push(t); },
        readText: async () => {
          if (refuse) throw new DOMException("blocked", "NotAllowedError");
          return window.__clip;
        },
      },
    });
  }, refuse);
}

test.describe("save", () => {
  test("saves under a new name and leaves the game as it was", async ({ page }) => {
    await open(page, P.id);
    const [a, b] = [firstEmpty(P, 0), firstEmpty(P, 1)];
    await type(page, a, 8);
    await type(page, b, 3, { candidate: true });
    await page.waitForTimeout(1100);
    const before = await cellsOf(page);
    await saveAs(page, "before guess");
    await expect(page.locator("#message")).toHaveText("Saved as before guess.");
    const saves = await savesOf(page);
    expect(saves.map((s) => s.name)).toEqual(["before guess"]);
    const d = decodeBoard(saves[0].board);
    expect(d.ok && d.values.map((v, i) => [v, d.candidates[i]])).toEqual(before);
    expect(await cellsOf(page)).toEqual(before);
    await expect(page.locator(".clock")).not.toHaveText("0:00");
    await undo(page).click();
    await expect(cell(page, b)).toHaveAttribute("data-candidates", "0");
  });

  test("a name that exists asks, and Back keeps the old save", async ({ page }) => {
    await open(page, P.id);
    await saveAs(page, "lunch");
    const [old] = await savesOf(page);
    await type(page, firstEmpty(P), 8);
    await saveAs(page, "lunch");
    await expect(page.locator("dialog#replace-save")).toContainText("lunch");
    await page.click("dialog#replace-save #back");
    await expect(page.locator("#save-name")).toHaveValue("lunch");
    await page.keyboard.press("Escape");
    expect(await savesOf(page)).toEqual([old]);
  });

  test("a take-over during the replace question does not reopen Save", async ({ page, context }) => {
    await open(page, P.id);
    await saveAs(page, "lunch");
    const [old] = await savesOf(page);
    await type(page, firstEmpty(P, 0), 8);
    await saveAs(page, "lunch");
    await expect(page.locator("dialog#replace-save")).toBeVisible();
    const other = await context.newPage();
    await open(other, P.id);
    await type(other, firstEmpty(P, 1), 7);
    await expect(cell(page, firstEmpty(P, 1))).toHaveText("7");
    await expect(page.locator("dialog#replace-save")).toHaveCount(0);
    await page.waitForTimeout(300);
    await expect(page.locator("dialog#save-dialog")).toHaveCount(0);
    expect(await savesOf(page)).toEqual([old]);
  });

  test("a new game from a pending Go closes Save and its question", async ({ page }) => {
    await open(page, P.id);
    await saveAs(page, "lunch");
    const [old] = await savesOf(page);
    await type(page, firstEmpty(P), 8);
    await page.route("**/puzzles/level-2-*.json", async (r) => {
      await new Promise((res) => setTimeout(res, 1500));
      await r.continue().catch(() => {});
    });
    await page.fill(".goto input", "200001");
    await page.press(".goto input", "Enter");
    await saveAs(page, "lunch");
    await expect(page.locator("dialog#replace-save")).toBeVisible();
    await expect(page.locator(".info .id")).toHaveText("#200001");
    await expect(page.locator("dialog#replace-save")).toHaveCount(0);
    await page.waitForTimeout(300);
    await expect(page.locator("dialog#save-dialog")).toHaveCount(0);
    expect(await savesOf(page)).toEqual([old]);
  });

  test("a new game during start-up keeps the not-found message", async ({ page }) => {
    await open(page, P.id);
    await type(page, firstEmpty(P), 8);
    await page.route("**/puzzles/level-1-*.json", async (r) => {
      await new Promise((res) => setTimeout(res, 1000));
      await r.continue().catch(() => {});
    });
    await page.goto("/");
    await page.fill(".goto input", "999");
    await page.press(".goto input", "Enter");
    await expect(page.locator("dialog#not-found")).toBeVisible();
    await expect(page.locator(".info .id")).toHaveText(`#${P.id}`);
    await expect(page.locator("dialog#not-found")).toBeVisible();
  });

  test("Replace stores the new board under the name", async ({ page }) => {
    await open(page, P.id);
    await saveAs(page, "lunch");
    const a = firstEmpty(P);
    await type(page, a, 8);
    await saveAs(page, "lunch");
    await page.click("dialog#replace-save #replace");
    await expect(page.locator("#message")).toHaveText("Saved as lunch.");
    const saves = await savesOf(page);
    expect(saves).toHaveLength(1);
    const d = decodeBoard(saves[0].board);
    expect(d.ok && d.values[a]).toBe(8);
  });

  test("Save is unavailable for a blank name, Copy as text still works", async ({ page }) => {
    await stubClipboard(page);
    await open(page, P.id);
    const a = firstEmpty(P);
    await type(page, a, 8);
    await page.click("#save");
    await expect(page.locator("#save-confirm")).toBeDisabled();
    await page.fill("#save-name", "   ");
    await expect(page.locator("#save-confirm")).toBeDisabled();
    await page.click("#copy-board");
    await expect(page.locator("#message")).toHaveText("Board copied as text.");
    const [text] = await page.evaluate(() => window.__copied);
    const d = decodeBoard(text);
    expect(d.ok && d.puzzleId).toBe(P.id);
    expect(d.ok && d.values[a]).toBe(8);
    expect(await savesOf(page)).toEqual([]);
  });

  test("a blocked clipboard shows the board text to copy by hand", async ({ page }) => {
    await stubClipboard(page, { fail: true });
    await open(page, P.id);
    await page.click("#save");
    await page.click("#copy-board");
    const text = await page.locator("dialog#copy-fallback textarea").inputValue();
    expect(decodeBoard(text).ok).toBe(true);
  });

  test("saving works while paused and while solved", async ({ page }) => {
    await open(page, P.id);
    await page.click("#pause");
    await saveAs(page, "paused");
    await expect(page.locator("#message")).toHaveText("Saved as paused.");
    await page.click("#resume");
    await fill(page, P);
    await page.locator("dialog#completion").getByRole("button", { name: "Close" }).click();
    await saveAs(page, "solved");
    const [solved] = await savesOf(page);
    const d = decodeBoard(solved.board);
    expect(d.ok && d.values).toEqual(P.solution);
  });

  test("a failed write keeps the dialog open and adds nothing", async ({ page }) => {
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === "ws:v1:saves") throw new DOMException("full", "QuotaExceededError");
        return set.call(this, k, v);
      };
    });
    await open(page, P.id);
    await saveAs(page, "lunch");
    await expect(page.locator("dialog#save-dialog .error")).toContainText("could not be saved");
    await expect(page.locator("#save-name")).toHaveValue("lunch");
    expect(await savesOf(page)).toEqual([]);
  });
});

test.describe("load", () => {
  test("a board round-trips through Copy as text and the text field", async ({ page }) => {
    await stubClipboard(page);
    await open(page, P.id);
    await type(page, firstEmpty(P, 0), 8);
    await type(page, firstEmpty(P, 1), 2, { candidate: true });
    await type(page, firstEmpty(P, 1), 7, { candidate: true });
    const before = await cellsOf(page);
    await page.click("#save");
    await page.click("#copy-board");
    const [text] = await page.evaluate(() => window.__copied);
    await openAndLose(page, Q.id);
    await loadText(page, text);
    await expect(page.locator(".info .id")).toHaveText(`#${P.id}`);
    expect(await cellsOf(page)).toEqual(before);
  });

  test("a load does not change the settings", async ({ page }) => {
    await open(page, P.id);
    await page.keyboard.press("n");
    await page.selectOption("#theme", "dark");
    await page.uncheck("#conflicts");
    const mode = await page.locator(".keypad .mode").textContent();
    await loadText(page, boardOf(P, (v) => { v[firstEmpty(P)] = 8; }));
    await expect(cell(page, firstEmpty(P))).toHaveText("8");
    await expect(page.locator(".keypad .mode")).toHaveText(mode);
    await expect(page.locator("#theme")).toHaveValue("dark");
    await expect(page.locator("#conflicts")).not.toBeChecked();
  });

  test("loading a save of the same puzzle starts a new game with its cells", async ({ page }) => {
    await open(page, P.id);
    await withPlayTime(page, P, 125_000);
    await expect(page.locator(".clock")).toHaveText(/^2:0\d$/);
    const [a, b, c] = [0, 1, 2].map((n) => firstEmpty(P, n));
    for (const i of [a, b, c]) await type(page, i, P.solution[i]);
    await saveAs(page, "three");
    const saved = await cellsOf(page);
    await type(page, firstEmpty(P, 3), 8);
    await page.click("#load");
    await page.locator('#saves li[data-name="three"] .load-save').click();
    await page.click("dialog#replace-board #replace");
    await expect(cell(page, firstEmpty(P, 3))).toHaveAttribute("data-value", "0");
    expect(await cellsOf(page)).toEqual(saved);
    await expect(page.locator(".clock")).toHaveText(/^0:0[01]$/);
    await expect(undo(page)).toBeDisabled();
  });

  test("loading a board of another puzzle opens that puzzle", async ({ page }) => {
    await open(page, P.id);
    await loadText(page, boardOf(Q, (v) => { v[firstEmpty(Q)] = 8; }));
    await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
    await expect(page).toHaveURL(new RegExp(`\\?id=${Q.id}$`));
    await expect(cell(page, firstEmpty(Q))).toHaveText("8");
  });

  test("a loaded game keeps its cells after a reload and solves as assisted", async ({ page }) => {
    await open(page, P.id);
    const a = firstEmpty(P);
    await loadText(page, boardOf(P, (v) => { v[a] = P.solution[a]; }));
    await expect(cell(page, a)).toHaveText(String(P.solution[a]));
    await page.reload();
    await expect(cell(page, a)).toHaveText(String(P.solution[a]));
    await fill(page, P, [a]);
    await expect(page.locator('dialog#completion [data-field="result"]')).toHaveText("assisted");
  });

  test("a full correct board is solved at once as assisted, also after a reload", async ({ page }) => {
    await open(page, P.id);
    await loadText(page, boardOf(P, (v) => { v.splice(0, 81, ...P.solution); }));
    const dlg = page.locator("dialog#completion");
    await expect(dlg.locator('[data-field="result"]')).toHaveText("assisted");
    await expect(dlg.locator('[data-field="time"]')).toHaveText("0:00");
    await expect(dlg.locator('[data-field="your-best"]')).toHaveCount(0);
    await dlg.getByRole("button", { name: "Close" }).click();
    await expect(page.locator("#solved-panel")).toBeVisible();
    await expect(page.locator("#keypad")).toBeHidden();
    await expect(page.locator(".clock")).toHaveText("0:00");
    await page.waitForTimeout(1100);
    await expect(page.locator(".clock")).toHaveText("0:00");
    expect(await page.evaluate(() => localStorage.getItem("ws:v1:best"))).toBeNull();
    await page.reload();
    await expect(page.locator("#solved-panel")).toBeVisible();
    await expect(page.locator("#keypad")).toBeHidden();
  });

  test.describe("while no game is shown", () => {
    test("asks before replacing an unsolved auto-save", async ({ page }) => {
      await open(page, P.id);
      await type(page, firstEmpty(P), 8);
      await page.route("**/puzzles/**", (r) => r.abort());
      await page.goto("/");
      await expect(page.locator("#message")).toContainText("could not start");
      await expect(page.locator("#save")).toBeDisabled();
      await page.unroute("**/puzzles/**");
      await loadText(page, boardOf(Q));
      await expect(page.locator("dialog#replace-board")).toBeVisible();
      await page.click("dialog#replace-board #replace");
      await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
    });

    test("asks nothing when there is no auto-save", async ({ page }) => {
      await page.route("**/puzzles/**", (r) => r.abort());
      await page.goto("/");
      await expect(page.locator("#message")).toContainText("could not start");
      await page.unroute("**/puzzles/**");
      await loadText(page, boardOf(Q));
      await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
      await expect(page.locator("dialog#replace-board")).toHaveCount(0);
    });

    test("asks nothing when the auto-save is solved", async ({ page }) => {
      await open(page, P.id);
      await fill(page, P);
      await page.route("**/puzzles/**", (r) => r.abort());
      await page.goto("/");
      await expect(page.locator("#message")).toContainText("could not start");
      await page.unroute("**/puzzles/**");
      await loadText(page, boardOf(Q));
      await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
      await expect(page.locator("dialog#replace-board")).toHaveCount(0);
    });
  });

  test("a load declined during start-up takes over another tab's newer game", async ({ page, context }) => {
    await open(page, P.id);
    await type(page, firstEmpty(P), 8);
    await page.route("**/puzzles/level-1-*.json", async (r) => {
      await new Promise((res) => setTimeout(res, 3000));
      await r.continue().catch(() => {});
    });
    await page.goto(`/?id=${P.id}`);
    await loadText(page, boardOf(Q));
    await expect(page.locator("dialog#replace-board")).toBeVisible();
    const other = await context.newPage();
    const R = puzzle(300001);
    await openAndLose(other, R.id);
    const a = firstEmpty(R);
    await type(other, a, 8);
    await page.click("dialog#replace-board #back");
    await expect(page.locator(".info .id")).toHaveText(`#${R.id}`);
    await expect(cell(page, a)).toHaveText("8");
    await page.waitForTimeout(3500);
    await expect(cell(other, a)).toHaveText("8");
    expect(await other.evaluate(() => JSON.parse(localStorage.getItem("ws:v1:game")).puzzleId)).toBe(R.id);
  });

  test("no question when the board on screen is solved", async ({ page }) => {
    await open(page, P.id);
    await fill(page, P);
    await page.locator("dialog#completion").getByRole("button", { name: "Close" }).click();
    await loadText(page, boardOf(Q));
    await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
    await expect(page.locator("dialog#replace-board")).toHaveCount(0);
  });

  test("no question on a board with only givens", async ({ page }) => {
    await open(page, P.id);
    await loadText(page, boardOf(Q));
    await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
    await expect(page.locator("dialog#replace-board")).toHaveCount(0);
  });

  test("an out-of-date tab asks before replacing another tab's newer game", async ({ page, context }) => {
    await open(page, P.id);
    await page.route("**/puzzles/level-3-*.json", (r) => r.abort());
    const other = await context.newPage();
    const R = puzzle(300001);
    await open(other, R.id);
    await type(other, firstEmpty(R), 8);
    await expect(page.locator("#message")).toContainText("changed in another tab");
    await loadText(page, boardOf(P));
    await expect(page.locator("dialog#replace-board")).toBeVisible();
  });

  test("refused strings keep the board, the time and the undo history", async ({ page }) => {
    await open(page, P.id);
    const a = firstEmpty(P);
    await type(page, a, 8);
    const keep = async (text) => {
      await expect(page.locator("#message")).toHaveText(text);
      await expect(page.locator(".info .id")).toHaveText(`#${P.id}`);
      await expect(cell(page, a)).toHaveText("8");
      await expect(undo(page)).toBeEnabled();
      await expect(page.locator(".clock")).not.toHaveText("0:00");
    };
    await page.waitForTimeout(1100);
    const good = boardOf(P);
    await loadText(page, good.slice(0, 20) + (good[20] === "A" ? "B" : "A") + good.slice(21));
    await keep(BAD_BOARD);

    const unknown = encodeBoard({ puzzleId: 499999, values: new Array(81).fill(0), candidates: new Array(81).fill(0) });
    await loadText(page, unknown);
    await page.click("dialog#replace-board #replace");
    await keep("Puzzle #499999 was not found. Your current game is kept.");

    const given = P.givens.findIndex((g) => g !== 0);
    await loadText(page, boardOf(P, (v) => { v[given] = (v[given] % 9) + 1; }));
    await page.click("dialog#replace-board #replace");
    await keep(`This board does not match puzzle #${P.id}. Your current game is kept.`);
  });

  test("a board from a newer version is refused with its own message", async ({ page }) => {
    await open(page, P.id);
    const a = firstEmpty(P);
    await type(page, a, 8);
    await loadText(page, boardOf(P).replace(/^ws1\./, "ws2."));
    await expect(page.locator("#message")).toHaveText(
      "This board was saved by a newer version of the game. Your current game is kept.");
    await expect(cell(page, a)).toHaveText("8");
    await expect(undo(page)).toBeEnabled();
  });

  test("a load clears the marks of an earlier Check", async ({ page }) => {
    await open(page, P.id);
    const a = firstEmpty(P);
    await type(page, a, P.solution[a] === 9 ? 1 : 9);
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.locator(".cell.wrong")).toHaveCount(1);
    await loadText(page, boardOf(P, (v) => { v[a] = P.solution[a] === 9 ? 1 : 9; }));
    await page.click("dialog#replace-board #replace");
    await expect(page.locator(".clock")).toHaveText(/^0:0[01]$/);
    await expect(cell(page, a)).toHaveAttribute("data-value", String(P.solution[a] === 9 ? 1 : 9));
    await expect(page.locator(".cell.wrong")).toHaveCount(0);
  });

  test("a save made in another tab is listed", async ({ page, context }) => {
    await open(page, P.id);
    const other = await context.newPage();
    await open(other, P.id);
    await saveAs(other, "from the other tab");
    await other.close();
    await page.click("#load");
    await expect(page.locator("#saves li .save-name")).toHaveText(["from the other tab"]);
  });

  test("Paste from clipboard fills the field", async ({ page }) => {
    await stubReadClipboard(page);
    await open(page, P.id);
    const text = boardOf(Q);
    await page.evaluate((t) => { window.__clip = `  ${t}\n`; }, text);
    await page.click("#load");
    await page.click("#paste-board");
    await expect(page.locator("#board-text")).toHaveValue(text);
    await page.click("#load-text");
    await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
  });

  test("a refused clipboard read asks for a paste by hand, which still loads", async ({ page }) => {
    await stubReadClipboard(page, { refuse: true });
    await open(page, P.id);
    await page.click("#load");
    await page.click("#paste-board");
    await expect(page.locator("#load-note")).toContainText("Paste into the field");
    await expect(page.locator("#board-text")).toBeFocused();
    await page.fill("#board-text", boardOf(Q));
    await page.click("#load-text");
    await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
  });

  test("Back on the progress question keeps the game and reopens Load", async ({ page }) => {
    await open(page, P.id);
    const a = firstEmpty(P);
    await type(page, a, 8);
    const text = boardOf(Q);
    await loadText(page, text);
    await page.click("dialog#replace-board #back");
    await expect(page.locator("#board-text")).toHaveValue(text);
    await page.keyboard.press("Escape");
    await expect(page.locator(".info .id")).toHaveText(`#${P.id}`);
    await expect(cell(page, a)).toHaveText("8");
    await expect(undo(page)).toBeEnabled();
  });

  test("Escape on the progress question ends the load like Back", async ({ page, context }) => {
    await open(page, P.id);
    const [a, b] = [firstEmpty(P, 0), firstEmpty(P, 1)];
    await type(page, a, 8);
    await loadText(page, boardOf(Q));
    await expect(page.locator("dialog#replace-board")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog#load-dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(cell(page, a)).toHaveText("8");
    // The request ended: another tab's newer save is still taken over...
    const other = await context.newPage();
    await open(other, P.id);
    await type(other, b, 7);
    await expect(cell(page, b)).toHaveText("7");
    await other.close();
    // ...and a later Go still starts.
    await page.fill(".goto input", String(Q.id));
    await page.press(".goto input", "Enter");
    await expect(page.locator(".info .id")).toHaveText(`#${Q.id}`);
  });

  test("a refused string supersedes a Go that is still loading", async ({ page }) => {
    await open(page, P.id);
    await page.route("**/puzzles/level-2-*.json", async (r) => {
      await new Promise((res) => setTimeout(res, 1500));
      await r.continue();
    });
    await page.fill(".goto input", "200001");
    await page.press(".goto input", "Enter");
    await loadText(page, "not a board");
    await expect(page.locator("#message")).toHaveText(BAD_BOARD);
    await page.waitForTimeout(2000);
    await expect(page.locator(".info .id")).toHaveText(`#${P.id}`);
    await expect(page.locator("#message")).toHaveText(BAD_BOARD);
  });

  test("the list is newest first, and a delete survives a reload", async ({ page }) => {
    await open(page, P.id);
    await saveAs(page, "a");
    await saveAs(page, "b");
    await page.click("#load");
    await expect(page.locator("#saves li .save-name")).toHaveText(["b", "a"]);
    await expect(page.locator('#saves li[data-name="a"] .save-info')).toContainText(`Easy #${P.id}`);
    await page.locator('#saves li[data-name="a"] .delete-save').click();
    await expect(page.locator("#saves li .save-name")).toHaveText(["b"]);
    await page.keyboard.press("Escape");
    await page.reload();
    await page.click("#load");
    await expect(page.locator("#saves li .save-name")).toHaveText(["b"]);
    await page.locator('#saves li[data-name="b"] .delete-save').click();
    await expect(page.locator("#no-saves")).toBeVisible();
  });
});
