// @ts-check
// Draw the link-preview image and the PNG icons into web/ (npm run images).
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { arePeers } from "../web/js/core/grid.js";
import { solve } from "../web/js/core/solver.js";

const PORT = "8099";
const PUZZLE = 200001;
const web = (/** @type {string} */ name) => fileURLToPath(new URL(`../web/${name}`, import.meta.url));

/** @param {import("@playwright/test").Browser} browser */
async function drawPreview(browser) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "light" });
  await page.goto(`http://localhost:${PORT}/?id=${PUZZLE}`);
  await page.locator(".cell.given").first().waitFor();

  const givens = await page.locator(".cell").evaluateAll((cells) => {
    /** @type {number[]} */
    const values = new Array(81).fill(0);
    for (const c of /** @type {HTMLElement[]} */ (cells)) values[Number(c.dataset.i)] = Number(c.dataset.value);
    return values;
  });
  const solution = solve(givens);
  if (!solution) throw new Error(`puzzle ${PUZZLE} has no solution`);
  const empty = givens.flatMap((g, i) => (g ? [] : [i]));
  const select = (/** @type {number} */ i) => page.locator(`.cell[data-i="${i}"]`).click();

  // A started game: some digits, some notes and a selected digit.
  const board = [...givens];
  for (const n of [3, 9, 14, 20, 31]) {
    await select(empty[n]);
    board[empty[n]] = solution[empty[n]];
    await page.keyboard.press(`Digit${solution[empty[n]]}`);
  }
  for (const n of [5, 17, 26, 38]) {
    await select(empty[n]);
    const possible = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) =>
      !board.some((v, i) => v === d && arePeers(i, empty[n])));
    for (const d of possible.slice(0, 3)) await page.keyboard.press(`Shift+Digit${d}`);
  }
  await select(empty[20]);

  await page.evaluate(() => {
    const board = /** @type {HTMLElement} */ (document.querySelector(".board-wrap"));
    const name = document.createElement("div");
    name.textContent = "Sudoku";
    name.style.cssText = "font-size: 124px; font-weight: 700; letter-spacing: -0.03em";
    board.style.width = "540px";
    document.body.replaceChildren(name, board);
    document.body.style.cssText =
      "height: 630px; display: flex; align-items: center; justify-content: space-evenly";
  });
  await page.screenshot({ path: web("og.png") });
  await page.close();
}

/**
 * @param {import("@playwright/test").Browser} browser
 * @param {string} name
 * @param {number} size
 * @param {string} background "transparent" keeps the rounded corners clear
 */
async function drawIcon(browser, name, size, background) {
  const svg = await readFile(web("favicon.svg"), "utf8");
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>
    body { margin: 0; background: ${background} }
    svg { display: block; width: 100vw; height: 100vh }
  </style>${svg}`);
  await page.screenshot({ path: web(name), omitBackground: background === "transparent" });
  await page.close();
}

const server = spawn(process.execPath, [fileURLToPath(new URL("serve.js", import.meta.url)), web(""), PORT],
  { stdio: ["ignore", "pipe", "inherit"] });
try {
  const ready = await Promise.race([
    once(server.stdout, "data").then(() => true),
    once(server, "exit").then(() => false),
  ]);
  if (!ready) throw new Error("the server did not start");
  const browser = await chromium.launch();
  try {
    await drawPreview(browser);
    await drawIcon(browser, "favicon-32.png", 32, "transparent");
    // iOS rounds the corners itself and fills transparent parts with black.
    await drawIcon(browser, "apple-touch-icon.png", 180, "#3d4a5c");
  } finally {
    await browser.close();
  }
} finally {
  server.kill();
}
