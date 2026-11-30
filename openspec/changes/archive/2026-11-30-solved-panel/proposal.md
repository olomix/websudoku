# Proposal

## Why

A solved puzzle is a dead end once its completion dialog is closed: after a
reload the player sees only "Solved in m:ss", the keypad digits and Clear
still look active but do nothing, and there is no visible way to a new
puzzle or to play the same one again. Found while testing puzzle 408457 on
the live site (2026-11-30).

Replaying is already possible through a workaround (open another puzzle,
then come back), and such a replay counts as a "clean" result that can
become the personal best although the player knows the answer.

## What Changes

- When a puzzle is solved, the keypad area is replaced by a solved panel
  that stays, also after a reload: time, result label, personal best, and
  the actions **New puzzle**, **Share result** and **Play again**.
- On a solved puzzle no control that cannot act looks active: the keypad
  (digits, Clear, Notes, Undo, Redo) is not shown.
- **Play again** starts the same puzzle from its givens with the timer at
  zero.
- A solve of a puzzle that was already solved on this device is labelled
  **replay** — by Play again or by any other route. A replay never becomes
  the personal best; the share text says "replay".
- The completion dialog stays as it is for the moment of solving and shows
  the new label when it applies.
- Not breaking: games and best times saved before this change load as
  before; a puzzle with a stored best time counts as already solved.

## Capabilities

### New Capabilities

- `game-completion`: what happens when the last correct digit is placed —
  the result and its label (clean, assisted, replay), the personal best,
  the completion dialog, the solved panel and its actions, and how a solved
  game looks after a reload. It also records the existing completion
  behavior from feature 001, which no OpenSpec spec covers yet.

### Modified Capabilities

None. `cell-input` already says what typing does; a solved game shows no
keypad, so its rules need no change.

## Impact

- `web/js/main.js`: render the solved panel instead of the keypad; Play
  again; replay detection; result building on completion.
- New `web/js/ui/solved-panel.js`; `web/index.html` slot; `web/css/base.css`.
- `web/js/core/share.js`: label `replay` (decided at completion from the
  solved list; the saved game format does not change).
- `web/js/storage.js`: a new `ws:v1:solved` key with the last result per
  solved puzzle; best times unchanged.
- Feature 001 documents (`data-model.md` Result and Game state,
  `contracts/ui.md` completion message and share text,
  `contracts/storage.md`) need a pointer to `game-completion`.
- Unit and e2e tests in Chromium and WebKit, desktop and phone.
