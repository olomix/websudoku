# Proposal

## Why

When a cell with a digit is selected, the board highlights every other cell
that holds the same digit as a value, but a cell whose small notes contain
that digit gets nothing. The player cannot see at a glance where the digit
is still a candidate, which is the main reason to look for it. This is the
first item on `TODO.md`.

## What Changes

- When the selected cell holds a value, every note cell whose notes contain
  that digit gets the same highlight as a value cell with that digit: the
  same background in the light theme ("Soft modern") and the same ring in
  the dark theme ("Dark tiles"). No new color.
- Nothing else changes: an empty or notes-only selected cell still
  highlights nothing, and the selected cell itself keeps its own look.
- This replaces the TODO wording that the note highlight "must not look the
  same as the value highlight": the distinct designs listed in `design.md`
  (marks on the matching note, separate backgrounds, a new dark fill) were
  tried and rejected in favour of one highlight for "this digit is here or
  may be here".
- Not breaking: no saved data and no setting changes.

## Capabilities

### New Capabilities

- `board-highlight`: which cells the board highlights in relation to the
  selected cell — the same-digit highlight for values and, new, for notes.
  It also records the existing same-digit rule from feature 001, which no
  OpenSpec spec covers yet. Peer and conflict highlighting stay where they
  are documented today and can move here later.

### Modified Capabilities

None. `cell-input` refers to "the same-digit highlight" only to say that an
auto value counts for it; that statement stays true.

## Impact

- `web/js/ui/board.js`: add the `same` class to note cells that contain the
  selected value.
- No CSS change: `.cell.same` already uses `--same-bg` and `--same-ring`
  from both theme files.
- E2E tests in Chromium and WebKit, desktop and phone. The visual baselines
  select an empty cell, so they do not change.
- `TODO.md`: remove the item when the change ships.
