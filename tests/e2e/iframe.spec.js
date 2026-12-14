import { createServer } from "node:http";
import { expect, test as base } from "@playwright/test";
import { cell, firstEmpty, open, puzzle } from "./helpers.js";

const P = puzzle(100001);
const A = firstEmpty(P, 0);
const B = firstEmpty(P, 1);

const test = base.extend({
  // A catalog page on another site. It comes from a real server: Chromium
  // blocks a local frame in a page that a Playwright route answered.
  embedUrl: async ({ baseURL }, use) => {
    const server = createServer((_req, res) => {
      res.writeHead(200, { "content-type": "text/html" }).end(`<!DOCTYPE html>
        <meta name="viewport" content="width=device-width">
        <input id="outer">
        <iframe sandbox="allow-scripts allow-same-origin allow-forms"
          style="width: 100%; height: 900px; border: 0" src="${baseURL}/?id=${P.id}"></iframe>`);
    });
    await new Promise((done) => server.listen(0, "127.0.0.1", () => done()));
    const { port } = /** @type {import("node:net").AddressInfo} */ (server.address());
    await use(`http://127.0.0.1:${port}/`);
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  },
  /** Press with the pointer the project uses. */
  press: async ({ hasTouch }, use) => {
    await use((target) => (hasTouch ? target.tap() : target.click()));
  },
});

const digit = (page, d) => page.locator(`#keypad [data-digit="${d}"]`);

async function openEmbedded(page, url) {
  await page.goto(url);
  const game = page.frameLocator("iframe");
  await expect(game.locator(".info .id")).toHaveText(`#${P.id}`);
  return game;
}

/** Give the focus to the outer page, as if the player typed there. */
async function focusOuter(page, press) {
  await press(page.locator("#outer"));
  await expect(page.locator("#outer")).toBeFocused();
}

test("a key goes to the cell pressed in an iframe", async ({ page, embedUrl, press }) => {
  const game = await openEmbedded(page, embedUrl);
  await focusOuter(page, press);
  await press(cell(game, A));
  await page.keyboard.press("Digit5");
  await expect(cell(game, A)).toHaveAttribute("data-value", "5");
  await expect(page.locator("#outer")).toHaveValue("");
});

test("a key goes to the game after a keypad press in an iframe", async ({ page, embedUrl, press }) => {
  const game = await openEmbedded(page, embedUrl);
  await press(cell(game, A));
  await focusOuter(page, press);
  await press(digit(game, 7));
  await expect(cell(game, A)).toHaveAttribute("data-value", "7");
  await page.keyboard.press("Digit4");
  await expect(cell(game, A)).toHaveAttribute("data-value", "4");
  await expect(page.locator("#outer")).toHaveValue("");
});

test("a keypad press takes the focus out of the puzzle number field", async ({ page, press }) => {
  await open(page, P.id);
  await press(cell(page, A));
  const field = page.locator('input[name="puzzle"]');
  await press(field);
  await expect(field).toBeFocused();
  await press(digit(page, 7));
  await expect(cell(page, A)).toHaveAttribute("data-value", "7");
  await page.keyboard.press("Digit4");
  await expect(cell(page, A)).toHaveAttribute("data-value", "4");
  await expect(field).toHaveValue("");
});

test("a drag over cells selects no text", async ({ page }) => {
  await open(page, P.id);
  await cell(page, A).hover();
  await page.mouse.down();
  await cell(page, B).hover();
  await cell(page, 80).hover();
  await page.mouse.up();
  expect(await page.evaluate(() => String(getSelection()))).toBe("");
});
