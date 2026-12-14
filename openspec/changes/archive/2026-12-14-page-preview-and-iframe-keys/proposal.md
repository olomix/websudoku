# Proposal

## Why

The game moved to `https://sudoku.alek.ws/` and its link will go to game
catalogs. The page has no description, preview image or icon, so a catalog
or a chat shows a bare link. Some catalogs also run games in an iframe, and
there the keyboard is dead after a click on a cell or the keypad (reproduced
in Chromium and WebKit, 2026-12-14).

## What Changes

- The page gets a plain description, link-preview (OpenGraph and Twitter)
  tags and icons. The name stays just "Sudoku", without a slogan.
- New images: a 1200×630 preview with a real board in the light theme and
  the word "Sudoku", and icons with a small grid and one digit.
- The page names no canonical address: it would be the one without `?id=`,
  and apps that share it would send a friend to another puzzle.
- Keys work after a press on a cell or a keypad button when another site
  shows the game in an iframe.
- A press on the keypad takes the focus out of a field or button, as a press
  on a cell already does. Today a key typed after it can land in the
  "Puzzle #" field, also on the normal page.
- Unchanged: the look of the game screen.

Out of scope: a preview per puzzle (the site is static), the layout in
small frames, and the clipboard in iframes, where the existing "Copy this
text" dialog already helps.

## Capabilities

### New Capabilities

- `page-preview`: how the game presents itself outside its own page: name,
  description, preview image and icons, and shared puzzle links.

### Modified Capabilities

- `cell-input`: adds that keys reach the game after a press on the board or
  the keypad, also inside an iframe.

## Impact

- `web/index.html` (head only); new `web/og.png`, `web/favicon.svg`,
  `web/favicon-32.png`, `web/apple-touch-icon.png`.
- `web/js/ui/input.js`, `web/js/ui/board.js`, `web/js/ui/keypad.js`: where
  the focus goes after a press.
- `tools/`: a script that draws the PNG files; `README.md` documents it.
- `specs/001-sudoku-game/contracts/ui.md`: the focus rule.
- New unit and e2e tests. No new dependency.
