# Proposal

## Why

Hard puzzles often need a guess. When the guess fails, the player must
undo move by move and remember where the guess began. Save and Load does
not serve this: a load starts a new game at 0:00 with the result
"assisted". The player needs to mark a point in the current game and come
back to it with one click, without leaving the game.

## What Changes

- A **Checkpoint** button by the keypad keeps the current cells (values
  and notes) as a checkpoint of this game.
- Next to it, the **checkpoint list** shows the checkpoints newest first,
  each labelled with the game time at which it was made, for example
  `12:40`. Choosing one rolls the board back to it.
- A rollback stays in the same game: the clock runs on and the result label
  does not change. It is one undo step, so a wrong click is undone with
  Undo and no question is asked.
- A rollback keeps every checkpoint, also newer ones, so the player can
  move between attempts. The checkpoint that equals the board is marked,
  and while there is one, the Checkpoint button is unavailable.
- A game keeps at most 8 checkpoints; a new one then replaces the oldest.
- Checkpoints survive a reload as part of the auto-saved game. A new game
  (another puzzle, Play again, a load) starts with none.
- Not breaking: an auto-save written before this change loads with no
  checkpoints.

## Capabilities

### New Capabilities

- `board-checkpoints`: making checkpoints in the current game, the list
  and its limit, rolling back, and how long checkpoints live.

### Modified Capabilities

- `board-saves`: "Confirm before a load replaces progress" also asks when
  only a checkpoint, and not the board on screen, holds the player's moves,
  because a load drops the checkpoints.

`cell-input` (undo per press) and `game-completion` (no keypad on a solved
puzzle, Play again) keep their rules; `board-checkpoints` says what they
mean for checkpoints.

## Impact

- `web/js/core/game.js`: checkpoints in the game and its saved form; an
  undo step can change many cells.
- `web/js/ui/keypad.js`, `web/css/base.css`: the button and the list.
- `web/js/main.js`: make and roll back, Check marks, taking over
  checkpoints another tab made, and the question before a load.
- `web/js/core/board-string.js` is reused as it is.
- Feature 001 documents: `data-model.md`, `contracts/storage.md`,
  `contracts/ui.md`; `TODO.md` (keyboard list).
- Unit tests, and e2e tests in Chromium and WebKit, desktop and phone.
