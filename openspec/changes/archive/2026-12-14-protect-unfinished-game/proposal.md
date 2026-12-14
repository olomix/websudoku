# Proposal

## Why

The game keeps one auto-save. When a page starts with another puzzle in its
address, that puzzle replaces the auto-save without a question, so an
unfinished game is deleted. Reproduced in Chromium and WebKit on the live
code (2026-12-14) in three ways: reloading a tab that says "reload the
page"; a background tab that the browser put to sleep and that loads its
old address again while the player went on in another tab; and opening a
link to another puzzle.

## What Changes

- When the address names another puzzle than an unfinished saved game, the
  page asks before it starts anything: **Continue** the unfinished game or
  **Lose it and open** the puzzle from the address. The question names both
  games and says what is lost.
- Continue is the default: Enter, Escape and any other close choose it.
- Nothing is written before the answer. A save that another tab makes while
  the question is open is never lost without a question either.
- There is no question when nothing would be lost: no saved game, a solved
  one, or one without a digit, note or checkpoint of the player.
- **BREAKING** for the address rule of feature 001: a link to another
  puzzle no longer replaces an unfinished game at once.
- Unchanged: Go, the level buttons, New puzzle and Play again start a
  puzzle at once, because the player chooses it in the game.

## Capabilities

### New Capabilities

- `unfinished-game`: what counts as an unfinished game at start-up, the
  question before an address replaces it, and what each answer does.

### Modified Capabilities

None. `board-saves` has its own question before a load and keeps it.

## Impact

- `web/js/main.js`: the start-up decision (`boot`).
- `web/js/ui/dialogs.js`: the question.
- `specs/001-sudoku-game/contracts/ui.md` (address table),
  `contracts/storage.md` (who may replace the auto-save) and the note on
  story 6 in `spec.md`.
- E2E tests in all four projects. Existing tests that switch puzzles by
  address with moves on the board must answer the question.
