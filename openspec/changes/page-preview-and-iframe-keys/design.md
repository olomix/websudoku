# Design

## Context

- `web/` is served as it is by GitHub Pages: no build step, no server code.
  The tags in `index.html` are the same for every `?id=`.
- `board.js` and `keypad.js` cancel `pointerdown`. That stops text selection
  and keeps focus off the keypad buttons, but in an iframe it also stops the
  browser from moving keyboard focus into the frame.
- Playwright is already a dev dependency; `tools/serve.js` serves PNG and
  SVG with the right types.

## Goals / Non-Goals

**Goals:**

- Previews and icons from static files, with no runtime code.
- The same keyboard behavior on the normal page as before.

**Non-Goals:**

- Image files that are identical on every machine: the board uses the
  system font. The committed files are the result; CI does not redraw them.
- A web app manifest or offline use.

## Decisions

### D1. `window.focus()` next to the existing `preventDefault()`

Both `pointerdown` handlers call `window.focus()`. On the normal page the
window already has focus, so the call changes nothing.

Tried in Chromium and WebKit, mouse and touch, in a cross-site sandboxed
iframe. Alternative: remove `preventDefault()` from the board. It fails with
touch in WebKit, and the keypad needs `preventDefault()` anyway.

When the frame gets focus, the existing `focus` listener takes over a newer
game from another tab, the same as a click into a normal window.

### D2. Tags

`description`, `og:type`, `og:title`, `og:description`, `og:image` with
width, height and alt, and `twitter:card` = `summary_large_image`. Twitter
reads the rest from the `og:` tags, so they are not repeated.

`og:image` must be absolute, so the domain is in `index.html`. Every other
link stays relative, and the game still runs from any path.

No `og:url` and no `rel="canonical"`. Alternative: set them from JavaScript.
Preview readers mostly run no scripts, so they would still see a wrong or
missing value.

### D3. Icons

- `favicon.svg`, drawn by hand: a 3×3 grid in the board's line color with
  one digit in the accent color. The digit is a path, not text, so it does
  not depend on fonts. It has its own light background, so it is readable on
  dark tab bars.
- `favicon-32.png`, for browsers that do not show SVG icons.
- `apple-touch-icon.png`, 180×180, opaque, because iOS fills transparent
  parts with black.

### D4. The PNG files come from a script

`tools/images.js` (`npm run images`) starts `tools/serve.js` on its own
port, opens the game with Playwright's Chromium in the light theme, and
lays out the real board next to the word "Sudoku" for `og.png`. The two PNG
icons are screenshots of `favicon.svg`. The board shows a few entered digits
and notes, so the image looks like a game and not like a blank form.

Alternative: draw them by hand. They would not follow a later change of the
board's look.

### D5. Tests

- Unit (`tests/unit/page-preview.test.js`): reads `index.html`, the catalog
  index and the PNG headers. No browser is needed.
- E2E (`tests/e2e/iframe.spec.js`), all four projects: a parent page at
  `http://127.0.0.1:8080`, answered by a Playwright route, holds a sandboxed
  iframe of `http://localhost:8080`. The two hosts are different sites.

## Risks / Trade-offs

- [The domain in `og:image` is wrong after another move] → README names the
  tag next to the game's address.
- [Apps keep old previews for days] → accepted; the first version goes out
  before the link is shared.
- [Playwright's WebKit is not Safari] → a check in real Safari is in the
  workflow follow-up.
