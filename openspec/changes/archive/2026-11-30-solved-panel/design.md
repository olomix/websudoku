# Design

## Context

See proposal.md (Why) and specs/game-completion/spec.md for the behavior.

Today:

- `web/js/main.js` `edit()` → `afterEdit()` → `complete()` when
  `game.status` becomes `"solved"`: `buildResult(game)` (label `clean` or
  `assisted` from `game.assisted`), `storage.recordBest(result)`, a message
  "Solved in m:ss" and `dialogs.showCompletion(...)` with Share result, New
  puzzle and Close.
- `start(p, saved)` restores a saved solved game with status `solved` and
  only sets the message; `complete()` does not run again, so no dialog and
  no actions appear after a reload.
- `render()` always renders the keypad (`web/js/ui/keypad.js`); only Undo
  and Redo turn disabled on a solved game. Pause and Check are disabled in
  `web/js/ui/header.js`.
- `web/js/storage.js` keys: `ws:v1:game` (one current game), `ws:v1:best`
  (`times[id] = { timeMs, date }`, clean results only), `ws:v1:settings`.
- `Game` ignores edits unless `status === "playing"`, so the board itself is
  already safe; the problem is only what the page shows.

## Goals / Non-Goals

**Goals:**

- One place decides the result label, at the moment of solving.
- The solved state is shown from stored data, identically live and after a
  reload.
- No change to the saved game format (`ws:v1:game`).

**Non-Goals:**

- A "restart" for a game that is not solved yet.
- Showing the completion dialog again after a reload (option B, rejected in
  the exploration).
- Highlighting digits in notes or keyboard shortcuts for the panel actions
  (TODO.md items).

## Decisions

### D1. A solved list in storage: `ws:v1:solved`

New key `ws:v1:solved` = `{ v: 1, results: { "<id>": { label, timeMs, date } } }`
holding the **last** result per puzzle. `hasSolved(id)` is true when
`results[id]` exists **or** `ws:v1:best` has `times[id]`; the second part
covers best times saved before this change (spec: "Already-solved puzzles
are remembered"). The best-time key keeps its format.

*Alternative:* add `solved` to `ws:v1:best`. Rejected: that key means
"clean best times"; mixing labels into it blurs a contract that tests and
the catalog of results rely on.

### D2. The label is decided once, in `complete()`

Order in `complete()`: `replay = storage.hasSolved(id)` (read **before**
recording this result) → `buildResult(game, { replay })` with label
`replay` > `assisted` > `clean` → `recordBest(result)` (unchanged: only
`clean` counts) → `recordSolved(result)` → dialog and panel.

Play again needs no flag on the game. Before it starts, it makes sure the
puzzle is in the solved list: a solved game saved before this change (for
example an assisted one, which has no best time) is not, so Play again
records the shown result first. The same rule then labels the new game
`replay`, also after a reload in the middle of the replay.

*Alternative:* a `replay` flag saved in `ws:v1:game`. Rejected: it changes
the saved game format and duplicates what the solved list already says.

### D3. The panel reads the stored result

A new `web/js/ui/solved-panel.js` renders time, label, personal best and the
three buttons from `storage.getSolved(id)` and `storage.getBest(id)`.
`render()` shows the panel and hides `#keypad` when `game.status ===
"solved"`, and the reverse otherwise. A solved game saved before this change
has no stored result: the panel then derives the label from `game.assisted`
and the time from `game.elapsedMs`.

*Alternative:* derive the label every time from the solved list. Rejected:
after the first solve the puzzle is in the list, so a reload would show
"replay" for the player's first, clean solve.

### D4. Actions reuse existing paths

- New puzzle → `openRandom(game.level)` (same as the dialog).
- Share result → the existing `copy(shareText(result, link))` with its
  fallback dialog; the panel is not a dialog, so no "Back" is needed.
- Play again → a player request (like New puzzle, so a pending load cannot
  replace it) that calls `start(puzzle)` without a saved game: a new `Game`
  from the givens, timer at zero, empty history, force-saved like any started
  game. The address stays the same.

### D5. Tests

- Unit: label precedence and `hasSolved` with old best times
  (`tests/unit/share.test.js`, `tests/unit/storage.test.js`); a replay never
  changes the best.
- E2E (`tests/e2e/solved-panel.spec.js`, all four projects): panel after
  closing the dialog; panel after a reload with the same label; no keypad
  and board unchanged by keys; New puzzle; Share result text with
  "replay"; Play again resets board and timer and labels the next solve
  "replay"; reload in the middle of a replay keeps it a replay; the old
  workaround (another puzzle, then back) also gives "replay".
- Update tests that relied on a replay being "clean" or setting a new best
  (`tests/e2e/result.spec.js` "solving the same ID again shows the personal
  best").

## Risks / Trade-offs

- [A player clears site data, then replays: the device no longer knows the
  puzzle was solved, so the replay is "clean"] → accepted; results are
  local and labelled honestly for what the device knows.
- [Two tabs solve the same new puzzle at about the same time: both can be
  "clean"] → accepted; very rare and only affects a local label.
- [The solved list grows with every puzzle solved] → about 60 bytes per
  puzzle; even 10,000 solved puzzles stay far below storage limits.
- [Feature 001 documents describe two labels and no panel] → add pointers
  to `game-completion` in `data-model.md`, `contracts/ui.md` and
  `contracts/storage.md`.

## Migration Plan

No data migration: `ws:v1:solved` starts empty, and old best times count as
solved through `hasSolved`. Deploy is the normal merge to `main`. Rollback:
revert the merge; the extra key is then ignored.
