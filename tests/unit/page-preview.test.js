import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = new URL("../../", import.meta.url);
const text = (path) => readFileSync(new URL(path, root), "utf8");

/** Attributes of every `tag` element in the page. */
const html = text("web/index.html").replace(/<!--[\s\S]*?-->/g, "");
const elements = (tag) => [...html.matchAll(new RegExp(`<${tag}\\s([^>]*)>`, "g"))]
  .map(([, attrs]) => Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])));
const meta = (key) => elements("meta").find((m) => m.name === key || m.property === key)?.content;
const links = (rel) => elements("link").filter((l) => l.rel === rel);

/** Size and color type from the header of a PNG file in web/. */
function png(name) {
  const b = readFileSync(new URL(`web/${name}`, root));
  expect(b.subarray(1, 4).toString()).toBe("PNG");
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), colorType: b[25] };
}

describe("page preview", () => {
  it("has the same plain name and description everywhere", () => {
    expect(html).toContain("<title>Sudoku</title>");
    expect(meta("og:title")).toBe("Sudoku");
    expect(meta("description")).toBe("Free Sudoku in the browser. Four levels, " +
      "40,000 numbered puzzles, notes and checkpoints. No ads, no sign-up.");
    expect(meta("og:description")).toBe(meta("description"));
  });

  it("describes the catalog truthfully", () => {
    const { levels } = JSON.parse(text("web/puzzles/index.json"));
    const stated = Number(/([\d,]+) numbered puzzles/.exec(meta("description") ?? "")?.[1].replaceAll(",", ""));
    const counts = Object.values(levels);
    expect(counts).toHaveLength(4);
    expect(counts.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(stated);
  });

  it("offers a large preview image on the game's own domain", () => {
    const home = /Play it at \*\*(\S+?)\*\*/.exec(text("README.md"))?.[1];
    const image = new URL(meta("og:image") ?? "");
    expect(image.protocol).toBe("https:");
    expect(image.origin).toBe(new URL(home ?? "").origin);
    expect(png(image.pathname.slice(1))).toMatchObject({ width: 1200, height: 630 });
    expect(meta("og:image:width")).toBe("1200");
    expect(meta("og:image:height")).toBe("630");
    expect(meta("og:image:alt")).toBeTruthy();
    expect(meta("twitter:card")).toBe("summary_large_image");
  });

  it("offers tab icons and an opaque touch icon", () => {
    const icons = links("icon");
    expect(icons.map((l) => l.type).sort()).toEqual(["image/png", "image/svg+xml"]);
    for (const l of icons) expect(existsSync(new URL(`web/${l.href}`, root)), l.href).toBe(true);
    const bitmap = icons.find((l) => l.type === "image/png");
    const { width, height } = png(bitmap.href);
    expect(`${width}x${height}`).toBe(bitmap.sizes);

    const [touch] = links("apple-touch-icon");
    // Color type 2 is RGB without an alpha channel.
    expect(png(touch.href)).toEqual({ width: 180, height: 180, colorType: 2 });
  });

  it("names no address of its own, so shared links keep ?id=", () => {
    expect(meta("og:url")).toBeUndefined();
    expect(links("canonical")).toEqual([]);
  });
});
