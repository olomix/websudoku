# Design

## Context

See proposal.md (Why) and specs/cell-input/spec.md for the behavior.

Today (feature 001):

- `settings.inputMode` is `"value"` or `"candidate"`, saved under
  `ws:v1:settings` by `web/js/storage.js` (`loadSettings` maps anything else
  to `"value"`).
- `web/js/main.js` `enterDigit(d, asCandidate)` calls `game.setValue` or
  `game.toggleCandidate`; Shift + digit forces `toggleCandidate`.
  `toggleMode()` flips between the two modes and saves the setting.
- `web/js/core/game.js` keeps per cell a `value` (0–9) and a `candidates`
  bit mask; the invariant is "a value or notes, never both". Every change
  goes through `apply(i, after)`, which records exactly one undo move, or
  nothing (and keeps redo) when the cell does not change.
- `web/js/ui/keypad.js` renders the mode button from a `candidateMode`
  boolean (`aria-pressed`, label "Notes: on/off") and shrinks the keypad
  digits in candidate mode.
- `tests/e2e/candidates.spec.js` ("N switches to candidate mode and back")
  assumes a second `N` returns to value mode.

## Goals / Non-Goals

**Goals:**

- Auto mode as one pure game operation, so the rule is unit-tested once and
  the UI only chooses which operation to call.
- No change to the saved game format and no settings migration.

**Non-Goals:**

- Highlighting the selected digit inside notes (TODO.md item).
- New keys or keyboard navigation (TODO.md item).
- Changing how values or notes look on the board.

## Decisions

### D1. A third setting value `"auto"`

`settings.inputMode` becomes `"value" | "candidate" | "auto"`.
`loadSettings` accepts `"auto"`; `"value"` and `"candidate"` keep their
names, so settings saved before this change load unchanged (spec: "Mode is
kept on the device"). Anything unknown still falls back to `"value"`.

*Alternative:* rename to `"off" | "on" | "auto"` to match the labels.
Rejected: it needs a migration of saved settings for a cosmetic gain.

### D2. `Game.toggleAuto(i, d)` builds on the existing cell state

The cell's digit set is derived, not stored:
`set = value ? bit(value) : candidates`. Toggle `bit(d)`; then one bit →
`{ value: d', candidates: 0 }`, two or more → `{ value: 0, candidates: set }`,
none → `{ value: 0, candidates: 0 }`. The result goes through `apply`, so
a press that changes the cell is one undo move (a no-op press records
nothing), completion and `isSolved` work unchanged, and
the "value or notes, never both" invariant holds. Like the other edits it
does nothing on givens or when the game is not playing.

*Alternative:* store a per-cell "auto" flag. Rejected: it would change the
saved game format and the invariant, and the spec says the mode changes no
cell — the digit set is enough.

### D3. One dispatch point in `main.js`

`enterDigit(d, asCandidate)`: Shift (`asCandidate`) → `toggleCandidate`;
otherwise by mode: `value` → `setValue`, `candidate` → `toggleCandidate`,
`auto` → `toggleAuto`. Keypad digits and keyboard digits both call it, so
they cannot diverge.

### D4. Three-step cycle and the mode button

`toggleMode()` becomes a cycle `value → candidate → auto → value` (still
bound to the Notes button, `N` and Space). The keypad gets the mode instead
of a boolean: label "Notes: off | on | auto", `data-mode` attribute,
`aria-pressed="true"` for on and auto (both differ from off), and an extra
`auto` class styled with an accent outline so auto and on look different.
Keypad digits shrink only in `candidate` mode; in auto they look as in off,
because a single press there gives a value.

*Alternative:* a separate "Auto" toggle next to the Notes button. Rejected:
two controls for one setting, and the spec keeps one control.

### D5. Tests

- Unit (`tests/unit/candidates.test.js` or a new `auto-notes.test.js`):
  every spec scenario of "Digit entry in Notes: auto", givens, the undo
  boundary, and completion through `toggleAuto`.
- Unit (`tests/unit/storage.test.js`): `"auto"` round-trips; old values
  load.
- E2E (`tests/e2e/auto-notes.spec.js`, all four projects): cycle labels,
  reload keeps auto, 4 → 7 → 4 on the board, Shift + digit in auto, Check
  sees an auto value, mode switch changes no cell.
- Update `tests/e2e/candidates.spec.js`: returning to off now takes two
  presses of `N`.

## Risks / Trade-offs

- [Players used to `N` as a two-way switch press it once and land in "on"
  where they expected off] → the label always names the mode, and the cycle
  order puts "on" first, so the old one-press behavior from off is
  unchanged.
- [In auto mode a single digit is a real value, so it can show a conflict or
  complete the puzzle where a player meant a note] → by design (spec "Auto
  values are real values"); Shift + digit stays available for a single note.
- [Feature 001 documents still describe two modes] → add a short pointer in
  `specs/001-sudoku-game/contracts/ui.md` and `contracts/storage.md` that
  `cell-input` now owns input modes.

## Migration Plan

No data migration. Deploy is the normal merge to `main` (Pages workflow).
Rollback: revert the merge; a saved `inputMode: "auto"` then loads as
`"value"` through the existing fallback, which is safe.
