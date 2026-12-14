import { expect, test } from "@playwright/test";
import { encodeBoard } from "../../web/js/core/board-string.js";
import { cell, fill, firstEmpty, open, openAndLose, puzzle, type } from "./helpers.js";

// The address names X; Y is the unfinished game. They are in different
// levels, so their catalog files can be blocked or delayed one by one.
const X = puzzle(100001);
const Y = puzzle(300001);
const [A, B] = [firstEmpty(Y, 0), firstEmpty(Y, 1)];
const X_FILES = "**/puzzles/level-1-*.json";
const Y_FILES = "**/puzzles/level-3-*.json";

const question = (page) => page.locator("dialog#unfinished");
const info = (page) => page.locator(".info .id");
const savedText = (page) => page.evaluate(() => localStorage.getItem("ws:v1:game"));
const savedGame = async (page) => JSON.parse(await savedText(page));
const delay = (page, files, ms) => page.route(files, async (r) => {
  await new Promise((res) => setTimeout(res, ms));
  await r.continue().catch(() => {});
});

/** Change the auto-save; its newer revision keeps the shown game from saving. */
const patchSave = (page, patch) => page.evaluate((patch) => {
  const g = JSON.parse(localStorage.getItem("ws:v1:game"));
  localStorage.setItem("ws:v1:game", JSON.stringify({ ...g, ...patch, rev: g.rev + 1000 }));
}, patch);

const yBoard = (edit) => {
  const values = [...Y.givens];
  edit?.(values);
  return encodeBoard({ puzzleId: Y.id, values, candidates: new Array(81).fill(0) });
};

/** Start Y, enter a value and a note, and make a checkpoint. */
async function playY(page) {
  await open(page, Y.id);
  await type(page, A, 5);
  await type(page, B, 3, { candidate: true });
  await page.getByRole("button", { name: "Checkpoint", exact: true }).click();
}

async function expectY(page) {
  await expect(info(page)).toHaveText(`#${Y.id}`);
  await expect(page).toHaveURL(new RegExp(`\\?id=${Y.id}$`));
  await expect(cell(page, A)).toHaveText("5");
  await expect(cell(page, B)).toHaveAttribute("data-candidates", "4");
  await expect(page.locator(".checkpoints li")).toHaveCount(1);
}

/** Two tabs: Y goes on in `other`, and `page` shows the question. */
async function asked(page, context) {
  const other = await context.newPage();
  await playY(other);
  await page.goto(`/?id=${X.id}`);
  await expect(question(page)).toBeVisible();
  return other;
}

test.describe("the question comes", () => {
  test("for a link, with no board behind it, and says what is lost", async ({ page }) => {
    await playY(page);
    await patchSave(page, { elapsedMs: 760_000 });
    await page.goto(`/?id=${X.id}`);
    await expect(question(page)).toContainText("Hard #300001, 12:40.");
    await expect(question(page)).toContainText(
      "If you open Easy #100001, the unfinished game and its checkpoints are lost.");
    await expect(page.locator(".cell.given")).toHaveCount(0);
  });

  test("with no word about checkpoints when there are none", async ({ page }) => {
    await open(page, Y.id);
    await type(page, A, 3, { candidate: true });
    await page.goto(`/?id=${X.id}`);
    await expect(question(page)).toContainText("If you open Easy #100001, the unfinished game is lost.");
  });

  test("after the reload of a tab that could not load the newer game", async ({ page, context }) => {
    await open(page, X.id);
    await page.route(Y_FILES, (r) => r.abort());
    const other = await context.newPage();
    await playY(other);
    await expect(page.locator("#message")).toContainText("reload the page");
    await page.unroute(Y_FILES);
    await page.reload();
    await expect(question(page)).toBeVisible();
    await expectY(other);
    await page.click("#continue");
    await expectY(page);
  });

  test("for an old tab that wakes up, and the other tab keeps its game", async ({ page, context }) => {
    await open(page, X.id);
    await page.goto("about:blank");
    const other = await context.newPage();
    await playY(other);
    await page.goto(`/?id=${X.id}`);
    await expect(question(page)).toBeVisible();
    await other.waitForTimeout(300);
    await expectY(other);
    expect((await savedGame(other)).puzzleId).toBe(Y.id);
  });

  test("when only a checkpoint holds moves", async ({ page }) => {
    await open(page, Y.id);
    await patchSave(page, { checkpoints: [{ board: yBoard((v) => { v[A] = 5; }), elapsedMs: 1000 }] });
    await page.goto(`/?id=${X.id}`);
    await expect(question(page)).toBeVisible();
  });

  test("when the saved puzzle cannot load", async ({ page }) => {
    await open(page, Y.id);
    await page.route(Y_FILES, (r) => r.abort());
    await page.goto(`/?id=${X.id}`);
    await expect(question(page)).toBeVisible();
  });
});

test.describe("no question", () => {
  const opensX = async (page) => {
    await page.goto(`/?id=${X.id}`);
    await expect(info(page)).toHaveText(`#${X.id}`);
    await expect(question(page)).toHaveCount(0);
  };

  test("for the address of the unfinished game, or none", async ({ page }) => {
    await playY(page);
    for (const address of [`/?id=${Y.id}`, "/"]) {
      await page.goto(address);
      await expectY(page);
      await expect(question(page)).toHaveCount(0);
    }
  });

  test("when nothing was entered", async ({ page }) => {
    await open(page, Y.id);
    await page.getByRole("button", { name: "Checkpoint", exact: true }).click();
    await opensX(page);
  });

  test("when the saved game is solved", async ({ page }) => {
    await open(page, Y.id);
    await fill(page, Y);
    await expect(page.locator("dialog#completion")).toBeVisible();
    await opensX(page);
  });

  test("when the saved puzzle does not exist", async ({ page }) => {
    await playY(page);
    await patchSave(page, { puzzleId: 399_999 });
    await opensX(page);
  });

  test("when the save does not fit its puzzle", async ({ page }) => {
    await playY(page);
    const given = Y.givens.findIndex((g) => g !== 0);
    const { values } = await savedGame(page);
    values[given] = (values[given] % 9) + 1;
    await patchSave(page, { values });
    await opensX(page);
  });

  test("for a puzzle chosen with Go", async ({ page }) => {
    await playY(page);
    await page.fill(".goto input", String(X.id));
    await page.press(".goto input", "Enter");
    await expect(info(page)).toHaveText(`#${X.id}`);
    await expect(question(page)).toHaveCount(0);
  });
});

test.describe("the answer", () => {
  for (const [name, answer] of /** @type {const} */ ([
    ["Continue", (page) => page.click("#continue")],
    ["Escape", (page) => page.keyboard.press("Escape")],
    ["Enter", (page) => page.keyboard.press("Enter")],
  ])) {
    test(`${name} restores the unfinished game`, async ({ page }) => {
      await playY(page);
      await patchSave(page, { elapsedMs: 760_000 });
      await page.goto(`/?id=${X.id}`);
      await expect(page.locator("#continue")).toBeFocused();
      await answer(page);
      await expectY(page);
      await expect(page.locator(".clock")).toHaveText(/^12:4\d$/);
      // The restored game saves again.
      await type(page, B, 4, { candidate: true });
      await page.reload();
      await expect(cell(page, B)).toHaveAttribute("data-candidates", "12");
    });
  }

  test("Lose it opens the puzzle of the address, also after a reload", async ({ page }) => {
    await playY(page);
    await openAndLose(page, X.id);
    await expect(page.locator(".cell.user")).toHaveCount(0);
    await expect(page.locator(".checkpoints li")).toHaveCount(0);
    await expect(page.locator(".clock")).toHaveText(/^0:0\d$/);
    await page.goto("/");
    await expect(info(page)).toHaveText(`#${X.id}`);
  });

  test("a tab closed on the question changes nothing", async ({ page, context }) => {
    await playY(page);
    await page.goto(`/?id=${X.id}`);
    await expect(question(page)).toBeVisible();
    const before = await savedText(page);
    // close() may skip the handlers that save a game, so run them first.
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("pagehide"));
    });
    await page.close();
    const next = await context.newPage();
    await next.goto("/puzzles/index.json");
    expect(await savedText(next)).toBe(before);
    await next.goto("/");
    await expectY(next);
  });

  test("Continue without a connection keeps the game for later", async ({ page, context }) => {
    const other = await context.newPage();
    await playY(other);
    await page.route(Y_FILES, (r) => r.abort());
    await page.goto(`/?id=${X.id}`);
    await expect(question(page)).toBeVisible();
    await other.click("#pause"); // a newer save: this tab is stale now
    await other.close();
    await page.click("#continue");
    await expect(page.locator("#message")).toContainText("could not start");
    await page.waitForTimeout(500);
    await expect(page.locator("#message")).toContainText("could not start");
    await page.unroute(Y_FILES);
    await page.reload();
    await page.click("#continue");
    await expect(info(page)).toHaveText(`#${Y.id}`);
    await page.click("#resume");
    await expectY(page);
  });

  test("Continue on a save that turns out not to fit opens the address", async ({ page }) => {
    await playY(page);
    const given = Y.givens.findIndex((g) => g !== 0);
    const { values } = await savedGame(page);
    values[given] = (values[given] % 9) + 1;
    await patchSave(page, { values });
    await page.route(Y_FILES, (r) => r.abort());
    await page.goto(`/?id=${X.id}`);
    await expect(question(page)).toBeVisible();
    await page.unroute(Y_FILES);
    await page.click("#continue");
    await expect(info(page)).toHaveText(`#${X.id}`);
  });

  test("a level chosen while Continue loads wins", async ({ page }) => {
    await playY(page);
    await page.route(Y_FILES, (r) => r.abort());
    await page.goto(`/?id=${X.id}`);
    await expect(question(page)).toBeVisible();
    await page.unroute(Y_FILES);
    await delay(page, Y_FILES, 1500);
    await page.click("#continue");
    await page.locator(".levels button", { hasText: "Moderate" }).click();
    await expect(info(page)).toHaveText(/^#2\d{5}$/);
    await page.waitForTimeout(2000);
    await expect(info(page)).toHaveText(/^#2\d{5}$/);
    expect(String((await savedGame(page)).puzzleId)).toMatch(/^2/);
  });
});

test.describe("another tab saves before the decision", () => {
  test("while the address puzzle loads: the page still asks", async ({ page, context }) => {
    const other = await context.newPage();
    await open(other, Y.id);
    await delay(page, X_FILES, 1500);
    await page.goto(`/?id=${X.id}`);
    await type(other, A, 5);
    await expect(question(page)).toBeVisible();
    await page.click("#continue");
    await expect(cell(page, A)).toHaveText("5");
  });

  test("the first digit while the save is judged is not lost", async ({ page, context }) => {
    const other = await context.newPage();
    await open(other, Y.id);
    await delay(page, Y_FILES, 1500);
    const judged = page.waitForRequest(Y_FILES);
    await page.goto(`/?id=${X.id}`);
    await judged;
    await type(other, A, 5);
    await expect(question(page)).toBeVisible();
    expect((await savedGame(other)).values[A]).toBe(5);
  });

  test("a digit before Continue is on the restored board", async ({ page, context }) => {
    const other = await asked(page, context);
    const c = firstEmpty(Y, 2);
    await type(other, c, 7);
    await expect(question(page)).toBeVisible();
    await page.click("#continue");
    await expectY(page);
    await expect(cell(page, c)).toHaveText("7");
  });

  test("a digit before losing the game asks again", async ({ page, context }) => {
    const other = await asked(page, context);
    const c = firstEmpty(Y, 2);
    await type(other, c, 7);
    await page.click("#lose");
    await expect(question(page)).toBeVisible();
    expect((await savedGame(page)).values[c]).toBe(7);
    await page.click("#lose");
    await expect(info(page)).toHaveText(`#${X.id}`);
  });

  test("only a checkpoint before losing the game asks again", async ({ page, context }) => {
    const other = await context.newPage();
    await open(other, Y.id);
    await type(other, A, 5);
    await page.goto(`/?id=${X.id}`);
    await expect(question(page)).toContainText("the unfinished game is lost");
    await other.getByRole("button", { name: "Checkpoint", exact: true }).click();
    await page.click("#lose");
    await expect(question(page)).toContainText("and its checkpoints are lost");
  });

  test("another game before losing the game asks about that one", async ({ page, context }) => {
    const other = await asked(page, context);
    const Z = puzzle(200001);
    await other.fill(".goto input", String(Z.id));
    await other.press(".goto input", "Enter");
    await expect(info(other)).toHaveText(`#${Z.id}`);
    await type(other, firstEmpty(Z), 7);
    await page.click("#lose");
    await expect(question(page)).toContainText(`Moderate #${Z.id}`);
    expect((await savedGame(page)).puzzleId).toBe(Z.id);
  });

  test("only a later time does not ask again", async ({ page, context }) => {
    const other = await asked(page, context);
    await other.click("#pause");
    await page.click("#lose");
    await expect(info(page)).toHaveText(`#${X.id}`);
    await expect(question(page)).toHaveCount(0);
  });
});
