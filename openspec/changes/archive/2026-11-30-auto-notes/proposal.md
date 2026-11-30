# Proposal

## Why

Players switch between "Notes: off" and "Notes: on" all the time while they
work out a cell: one press to write a guess as a value, another to keep two
options as notes. A third mode, "Notes: auto", lets the number of digits in
the cell decide: one digit is a value, two or more are notes. No mode switch
is needed while thinking about a cell.

This change was first specified with spec-kit as `specs/003-auto-notes`
(2026-11-24) and is migrated here unchanged in meaning.

## What Changes

- Add a third input mode, "Notes: auto". In it, a digit toggles that digit
  in the cell; one digit left shows big and is the cell's value, two or more
  show as small notes and the cell counts as empty, none leaves it empty.
- The Notes button, `N` and Space cycle off → on → auto → off (today they
  toggle between two modes). The button label names the active mode.
- The chosen mode is saved on the device as today; the default stays off.
- Changing the mode never changes a cell; auto mode continues from what the
  cell holds (a value counts as one digit, notes as their digits).
- Shift + digit keeps adding or removing a small note in every mode.
- A big digit made in auto mode is a real value: it counts for conflicts,
  Check, the same-digit highlight and completion, like "Notes: off".
- Each press in auto mode that changes a cell is one undo step; a press
  that changes nothing leaves the undo history as it is.
- Not breaking: saved games and settings from before this change load as
  before.

## Capabilities

### New Capabilities

- `cell-input`: how a digit typed into a player cell becomes a value or a
  note — the input modes (off, on, auto), how the mode is chosen and saved,
  Shift + digit, clearing, and undo steps. It also records the existing off
  and on behavior, which no OpenSpec spec covers yet.

### Modified Capabilities

None (no specs exist in `openspec/specs/` yet).

## Impact

- `web/js/core/game.js`: a toggle-in-auto-mode operation on the cell's
  digit set, one undo step per press that changes the cell.
- `web/js/main.js`, `web/js/ui/input.js`, `web/js/ui/keypad.js`: three-way
  mode cycle, button label and look.
- `web/js/storage.js`: `inputMode` accepts `auto`; old values still load.
- Feature 001 documents (`specs/001-sudoku-game/spec.md` FR-010,
  `contracts/ui.md`, `contracts/storage.md`, `data-model.md` Settings) name
  two modes; they need a note that `cell-input` now owns this behavior.
- Unit and e2e tests for the new mode in Chromium and WebKit, desktop and
  phone.
