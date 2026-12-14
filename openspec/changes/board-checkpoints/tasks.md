# Tasks

## 1. Undo steps with many cells

- [ ] 1.1 Change `Move` in `web/js/core/game.js` to a list of cell changes per design D2: `undo()` and `redo()` return the changed cells or null, and a move writes all its cells before one test for a solved board; adapt `edit()` in `web/js/main.js` to drop the Check marks of exactly the returned cells; change the four assertions on the old return value to lists (`tests/unit/game.test.js` three times `toEqual([EMPTY])`, `tests/unit/auto-notes.test.js` `toEqual([3])`); verify `npm run typecheck` is clean, all other existing unit tests pass unchanged, and `npx playwright test tests/e2e/solve.spec.js tests/e2e/check.spec.js` passes

## 2. Checkpoints in the game

- [ ] 2.1 Add `checkpoints`, `MAX_CHECKPOINTS`, `currentCheckpoint()`, `addCheckpoint()` and `rollback(board)` to `Game` per design D1; verify `npm run typecheck` is clean
- [ ] 2.2 Add `tests/unit/checkpoints.test.js`: a checkpoint keeps values and notes and changes neither board, time nor history; none on an equal board, also an older equal one; the ninth removes the oldest; a rollback restores every cell, keeps the clock, `assisted` and all checkpoints; it is one undo step, undo and redo work across it and further back; the marked or an unknown checkpoint changes nothing and keeps redo; nothing while paused or solved; two boards that complete each other never solve the puzzle on rollback, undo or redo, once with the missing cell before the wrong cell and once after it, because the order decides which of the three passes through a full correct board (fails when the solved test runs per cell); verify `npm test` passes
- [ ] 2.3 Save and restore checkpoints per design D3 (`toJSON()`, `restore()`); extend the tests with a round trip, a save without the field, a list that is not an array, and one entry each that does not decode, names another puzzle, differs in a given, is the solution, has a bad time or repeats a board, plus a list of more than 8; verify `npm test` passes
- [ ] 2.4 Document the data: `specs/001-sudoku-game/data-model.md` (Game state `checkpoints`, the new `Move`) and `specs/001-sudoku-game/contracts/storage.md` (`ws:v1:game`, also the echo rule of D4), each with a pointer to `openspec/specs/board-checkpoints`; verify the texts are there

## 3. Button, list and rollback

- [ ] 3.1 Draw the Checkpoint button and the list in `web/js/ui/keypad.js` and `web/css/base.css` per design D5; the new names contain "Check" and "Go", which Playwright matches as substrings, so make every `{ name: "Check" }` click in `tests/e2e` exact; verify those spec files pass in all four projects, and look at it in the browser with 0, 1 and 8 checkpoints, in light and dark theme, on desktop and at 320 px width with no sideways page scroll
- [ ] 3.2 Wire them in `web/js/main.js`: make a checkpoint with the stale check of D4 and save; roll back through `edit()`; verify `npm run typecheck` is clean
- [ ] 3.3 Take over checkpoints on the echo path of `adoptSaved()` per design D4; verify `npm run typecheck` is clean
- [ ] 3.4 Let `loadNeedsQuestion()` in `web/js/main.js` also ask for a checkpoint with the player's moves per design D6; verify `npm run typecheck` is clean and `npx playwright test tests/e2e/board-saves.spec.js` passes
- [ ] 3.5 Add `tests/e2e/checkpoints.spec.js`: make and roll back with values and notes, clock running on; label equal to the clock and newest first; mark and button availability through a digit, its undo and a rollback to an older checkpoint; newer checkpoints stay usable; the ninth; undo and redo of a rollback; Check marks of changed cells go and others stay; "clean" after a rollback and "assisted" after a Check and a rollback; paused and solved; reload; another puzzle, Play again and a load start with none; a load asks when only a checkpoint holds moves, Back keeps all checkpoints, and it asks nothing when the only checkpoint is the empty board; an auto-save without checkpoints; a checkpoint from another tab shows, keeps undo, and survives a digit and a reload in the first tab; no sideways page scroll with 8 checkpoints at 320 px; use exact names for Check and Go; verify it passes in all four projects
- [ ] 3.6 Note the button and the list in `specs/001-sudoku-game/contracts/ui.md` (On-screen controls) with a pointer to `openspec/specs/board-checkpoints`, and add them to the "Full keyboard control" list in `TODO.md`; verify both are there

## 4. Integration check

- [ ] 4.1 Run the full check as CI does (`npm run typecheck`, `npm test`, `npm run test:catalog`, `CI=1 npx playwright test`), the visual tests on macOS without new baselines, and `openspec validate board-checkpoints --strict`; verify all pass

## Workflow follow-up

- Try checkpoints by hand in real Chrome and Safari before the merge.
- Archive the change on the branch so `openspec/specs/board-checkpoints/spec.md` merges together with the code.
