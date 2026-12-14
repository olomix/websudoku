# Design

## Context

- `Game` (`web/js/core/game.js`) holds `values`, `candidates`, `history`
  and `future`. A `Move` is one cell: `{ cell, before, after }`. `put()`
  writes one cell and, when the board is solved, ends the game.
- `undo()` and `redo()` return the changed cell; `edit()` in `main.js` uses
  it to drop that cell's Check mark, then saves, renders and reacts to a
  full or solved board. `edit()` also drops a move in a stale tab.
- The auto-save `ws:v1:game` is `Game.toJSON()` plus `rev`, written after
  every edit and every 5 s; `Game.restore()` checks it.
- `adoptSaved()` takes over a newer save from another tab. When
  `sameBoard()` finds the same cells, it treats the save as an echo and
  only marks it read.
- `keypad.js` draws the digits and the tools, and `#keypad` is hidden on a
  solved puzzle. `encodeBoard`/`decodeBoard` turn cells into a 155-character
  string and back.

## Goals / Non-Goals

**Goals:**

- Checkpoints as plain data of `Game`, so save, restore and undo work
  without a second store.
- A rollback that goes through the same path as every other edit.

**Non-Goals:**

- Names for checkpoints, deleting one by hand, or more than 8: a named
  save (`board-saves`) keeps a board for as long as the player wants.
- Keyboard shortcuts; added to the TODO "Full keyboard control" list.
- Keeping undo history across a reload.

## Decisions

### D1. Checkpoints are board strings in the game

`Game.checkpoints` is an array, newest first, of
`{ board: string, elapsedMs: number }`, with `board` from `encodeBoard`.
`MAX_CHECKPOINTS = 8`.

- Equality is string equality, so "the board equals a checkpoint" is
  `encodeBoard(this) === c.board`, and the string is unique in the list and
  identifies a checkpoint for the click, also when another tab changed the
  list in between.
- The codec already checks damage and fixes the packing.
- Alternative: arrays of values and notes. About four times larger in an
  auto-save that is written every 5 s, with a second validation to write.

`Game` gets:

- `currentCheckpoint()`: the board string of the checkpoint that equals the
  board, or null;
- `addCheckpoint()`: false unless playing, or when one equals the board;
  otherwise puts a new one first and cuts the list to 8;
- `rollback(board)`: null unless playing, or when the string is not in the
  list or equals the board; otherwise applies one move and returns the
  changed cells.

### D2. A move is a list of cell changes

`Move` becomes `CellChange[]` with `CellChange = { cell, before, after }`.
A digit, note or clear is a list of one. `undo()`, `redo()` and
`rollback()` return the changed cell numbers or null, and `edit()` drops
the Check marks of exactly those cells.

`apply()`, `undo()` and `redo()` write **all** cells of a move first and
test for a solved board once, after the last. Testing after each cell, as
`put()` does now, can end the game on a mix of two unsolved boards: the
checkpoint lacks only cell A, the current board has A right and cell B
wrong, and writing B before A gives a full correct board for a moment.

A checkpoint is never a solved board, because the game ends when the board
is solved, so a rollback, its undo and its redo never solve the puzzle.

- Alternative: a separate rollback entry kind with two whole boards. Two
  kinds of history entries, each needing its own undo and redo.

### D3. Saved form

`toJSON()` adds `checkpoints: [{ board, elapsedMs }]`. The key and its `v`
stay `1`: the field is optional, so an older save has none, and an older
version of the game ignores it.

`restore()` keeps an entry only when `board` is a string that decodes,
names this puzzle, agrees with its givens and is not the solution, when
`elapsedMs` is a finite number of at least 0, and when the board is not
already in the list; then it keeps the first 8. A bad entry or a bad list
never rejects the saved game.

A new game, also one started by a load, is built without `checkpoints` and
so has none.

### D4. Two tabs

A tab that makes a checkpoint saves the game, which raises `rev`. In the
other tab, `adoptSaved()` sees the same cells and takes the echo path,
which today would mark the save read and drop the new checkpoint at its
next own save. The echo path therefore also takes `saved.checkpoints` into
the game, through the same check as `restore()`, and renders. Nothing else
changes there, so undo history, marks and dialogs stay. When the save has
no `checkpoints` field (a tab still running the older version), this tab
keeps its own.

Making a checkpoint does not go through `edit()`, which would clear a Check
mark and the message, but it does the same stale check first: a stale tab
takes over the newer game and makes no checkpoint.

### D5. Button and list

Below the four tools, `keypad.js` draws a `.checkpoints` block: the button
**Checkpoint** and an ordered list (`ol`, label "Checkpoints") with one
button per checkpoint. Its text is `formatTime(elapsedMs)`; its accessible
name is "Go back to the checkpoint at 12:40". The one that equals the board
gets `aria-current="true"` and the accent outline. Choosing it does
nothing. With no checkpoint the list is hidden.

- Desktop: a column under the tools, newest on top. With 8 checkpoints it
  is taller than the board; the page grows, as it does on phones.
- Phone: one row, the button first, then the list, which scrolls sideways
  by itself so the page does not (FR-031).
- The list is rebuilt only when the checkpoints change, so a button keeps
  keyboard focus while the mark moves.
- Paused: the button and the list buttons are disabled.

Both are inside `#keypad`, so a solved puzzle hides them with the rest.

### D6. The question before a load

`loadNeedsQuestion()` looks only at the board on screen, so after a
rollback to the givens a load would drop checkpoints with the player's
moves and ask nothing. It also asks when the unsolved game on screen has a
checkpoint that is not the empty board, that is, whose string differs from
`encodeBoard` of the givens with no notes. The rules for a tab with no game
and for a stale tab ask for every unsolved auto-save already and stay.
New puzzle and Go never ask and stay that way.

## Risks / Trade-offs

- [The oldest checkpoint goes first, and it is often the one before the
  first guess] → 8 is enough for nested guesses, Undo still goes back step
  by step, and a named save has no limit. Accepted by the player.
- [Two checkpoints can show the same time, when the player makes both
  within a second] → the order and the mark still tell them apart.
- [Two tabs make a checkpoint at the same moment and one is lost] → the
  same race exists for every move between tabs. Accepted.
- [Changing the `Move` shape touches all undo code] → history is never
  saved, so there is no old data; the existing undo tests cover it, with
  only their four assertions on the returned cell changed to a list.
