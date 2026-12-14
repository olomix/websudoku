# Proposal

## Why

The game keeps exactly one board: the auto-saved game on screen. A player
cannot keep a board aside to come back to it, cannot go back to a point
before a guess, and cannot give a board to another person or keep it in a
file. A board state as a short text string solves all three, and named
saves on the device make the common case one click.

## What Changes

- A **board string**: the puzzle number plus the value or notes of every
  cell, in a compact, versioned, checksummed text of 155 characters.
  It holds no button or setting state (notes mode, theme, conflicts switch,
  pause) and no timer, Check result or undo history.
- A **Save** control opens a dialog with a name field and two actions:
  **Save** stores the board string under that name on the device;
  **Copy as text** puts the board string on the clipboard (with the
  existing fallback when the clipboard is blocked).
- A **Load** control opens a dialog with the list of named saves (newest
  first, with level, puzzle number and date; each can be loaded or
  deleted) and a text field with **Paste from clipboard** and **Load** to
  load any board string, also one from another person or a file.
- Loading starts a **new game** of that puzzle with exactly the saved
  cells: the timer starts at 0:00 and the game counts as "assisted" (or
  "replay" for a puzzle solved here before), so a loaded board never gives
  a clean result or a best time. A board string
  that does not decode, fails its checksum, names an unknown puzzle or
  does not match the puzzle's givens is refused with a message, and the
  current board stays.
- Assumed defaults, open to review: loading asks before replacing a board
  that has the player's moves; a saved name that exists is replaced only
  after a question; an empty name disables Save but not Copy as text; a
  full, correct board loads as solved at once; Save works while paused or
  solved.
- Not breaking: the auto-saved game, best times, the solved list and the
  settings keep their keys and format. Saves use a new key.

## Capabilities

### New Capabilities

- `board-saves`: the board string (what it holds and how it is checked),
  saving a board under a name, copying it as text, the list of named saves,
  loading from the list or from text, and the game a load starts.

### Modified Capabilities

- `game-completion`: the requirement "Result label" adds a second reason
  for "assisted": the game was started by loading a board string.

## Impact

- New `web/js/core/board-string.js`: encode and decode the board string,
  with no DOM and no storage, so unit tests cover it fully.
- `web/js/storage.js`: a new key `ws:v1:saves` with list, save, replace and
  delete.
- `web/js/ui/dialogs.js`: the Save dialog, the Load dialog and the replace
  questions; `web/js/ui/header.js`: Save and Load buttons;
  `web/css/base.css`: the saves list and fields.
- `web/js/main.js`: the load flow (fetch the puzzle, restore through
  `Game.restore`, mark assisted, save the new game).
- `web/js/core/share.js`: a clipboard read helper next to `copyText`.
- Feature 001 documents: `contracts/storage.md` gets `ws:v1:saves`,
  `contracts/ui.md` the two controls, and `data-model.md` and the FR-027
  note the new meaning of `assisted`, each with a pointer to
  `openspec/specs/board-saves`.
- Unit tests for the string and the storage key; e2e tests in Chromium and
  WebKit, desktop and phone.
