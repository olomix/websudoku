# Tasks

## 1. Board string codec

- [ ] 1.1 Add `web/js/core/board-string.js` with `encodeBoard` and `decodeBoard` per design D1 and D2 (`ws1.<id>.<cells>.<check>`, 10-bit cell codes, base64url, FNV-1a 32-bit check, whitespace trimmed); verify `npm run typecheck` is clean
- [ ] 1.2 Add `tests/unit/board-string.test.js`: round trip of givens, values and notes (including all nine notes and an empty board); a fixed, hard-coded string decodes to known arrays and those arrays encode to the same string, so the D1 packing cannot change unnoticed; a value cell decodes with notes 0; the string matches `^ws1\.[1-4][0-9]{5}\.[A-Za-z0-9_-]{135}\.[0-9a-f]{8}$`; each rejection reason (`format` for garbage, a wrong length and a bad cell code, `version` for `ws2.`, `check` for one changed character); verify `npm test` passes

## 2. Saved boards on the device

- [ ] 2.1 Add `ws:v1:saves` to `web/js/storage.js` per design D3: `listSaves()` (newest first, drops entries whose board does not decode), `findSave(name)`, `putSave(name, board)` (trim, 40-character limit, replace moves to the top) and `deleteSave(name)`, both returning the boolean result of the write; verify `npm run typecheck` is clean
- [ ] 2.2 Add tests to `tests/unit/storage.test.js` for the order, replace, delete, name trimming and limit, a corrupt entry being dropped, a corrupt key being deleted, and `putSave` returning false when the write fails; verify `npm test` passes
- [ ] 2.3 Document `ws:v1:saves` in `specs/001-sudoku-game/contracts/storage.md` with a pointer to `openspec/specs/board-saves`; verify the section is there
- [ ] 2.4 Update the meaning of `assisted` in feature 001: in `specs/001-sudoku-game/data-model.md` (Game state, `assisted`) add "or the game was started by loading a board", and add the same to the FR-027 note in `specs/001-sudoku-game/spec.md`, each with a pointer to `openspec/specs/board-saves`; verify both are there

## 3. Save dialog and Copy as text

- [ ] 3.1 Add a Save button to header row 2 in `web/js/ui/header.js` and the Save dialog to `web/js/ui/dialogs.js` per design D5 (name field, Save disabled while blank, Enter saves, Copy as text, Cancel, replace question with Replace and Back); style it in `web/css/base.css`; verify in the browser in light and dark theme and at 320 px width
- [ ] 3.2 Wire Save in `web/js/main.js`: `encodeBoard(game)`, `putSave`, the message "Saved as <name>." only when it returns true, otherwise the failure text of design D5 with the dialog kept open; Save and Copy as text disabled while no game exists; Copy as text uses `copyText` with `showCopyFallback`, and neither action changes the game, timer or undo history; verify `npm run typecheck` is clean
- [ ] 3.3 Add `tests/e2e/board-saves.spec.js` tests for: save with a new name (listed, board, time and undo unchanged); a name that exists asks and Back keeps the old save; Save unavailable for a blank name while Copy as text works; Copy as text puts the decodable string of the board on a stubbed clipboard; a blocked clipboard shows the fallback; save while paused and while solved; a failed write (stubbed `localStorage.setItem` that throws) keeps the dialog open with the failure text and adds nothing to the list; verify `npx playwright test tests/e2e/board-saves.spec.js` passes in all four projects

## 4. Load dialog and the load flow

- [ ] 4.1 Add `readText()` next to `copyText` in `web/js/core/share.js` per design D6 (returns null on any error); verify `npm run typecheck` is clean
- [ ] 4.2 Add a Load button to header row 2 and the Load dialog to `web/js/ui/dialogs.js` per design D5 (list newest first with name, level, number and date, Load and Delete per row, empty-list text, text field, Paste from clipboard, Load, Close) and the "Replace the current board?" question; style them in `web/css/base.css`; verify in the browser in light and dark theme and at 320 px width
- [ ] 4.3 Implement the load in `web/js/main.js` per design D4: `playerRequest` ticket on submit, then decode, progress question, `getPuzzle`, `Game.restore` with `elapsedMs: 0`, `status: "solved"` when the values equal the solution and `"playing"` otherwise, `assisted: true`, `start(p, saved, { loaded: true })` (force-save, clear selection and Check marks, update the address), `complete()` when the restored game is solved; the progress question only for an unsolved board on screen; while no game exists, it is asked whenever `storage.peekGame()` returns a save that is not solved, and skipped for no save or a solved one; in a stale tab (`storage.isStale()`) the same `peekGame()` rule is applied as well (design D5); each failure gives its message and keeps the current game; verify `npm run typecheck` is clean and `npm test` passes
- [ ] 4.4 Add e2e tests to `tests/e2e/board-saves.spec.js` for: round trip of a board with values and notes through Copy as text and the text field; settings not changed by a load; load from the list of the same puzzle (cells exact, timer 0:00, Undo empty); load of another puzzle (board and `?id=` change); reload keeps the loaded cells, and solving the board after the reload gives "assisted"; a full correct board of a puzzle never solved here is solved at once as "assisted" with no best time, shows the solved panel instead of the keypad, keeps the timer at 0:00, and is still solved after a reload; Load works while no game exists (start-up stubbed to fail), asks before replacing an unsolved auto-save, and asks nothing when there is no auto-save or a solved one (catalog stubbed to fail as well, so no givens are known); no question when the board on screen is solved; a stale tab whose own board has only givens still asks when the newer auto-save of another tab is unsolved (two pages, the second with the chunk request blocked); a changed character, an unknown puzzle (499999) and changed givens are refused with the board, time and undo kept; Paste from clipboard with a stubbed `readText`, and with a refused one (message, hand paste still loads); the progress question and Back; a malformed string submitted while a Go is still loading keeps its rejection message and the Go board does not replace the current one (catalog request delayed); no question on a board with only givens; delete from the list survives a reload; newest first; verify `npx playwright test tests/e2e/board-saves.spec.js` passes in all four projects
- [ ] 4.5 Add a test to `tests/e2e/result.spec.js` that solving a loaded board with no Check gives "assisted" and leaves the personal best unchanged; verify it passes in all four projects
- [ ] 4.6 Note the Save and Load controls in `specs/001-sudoku-game/contracts/ui.md` (On-screen controls) with a pointer to `openspec/specs/board-saves`; verify the note is there
- [ ] 4.7 Add Save, Load and the new dialog buttons (Save, Copy as text, Replace, Back, Paste from clipboard, Load and Delete on each row, Close) to the "Full keyboard control" list in `TODO.md`; verify they are listed

## 5. Integration check

- [ ] 5.1 Run the full check as CI does (`npm run typecheck`, `npm test`, `npm run test:catalog`, `CI=1 npx playwright test`), run the visual tests on macOS without updating baselines, and run `openspec validate save-load-board --strict`; verify all pass
- [ ] 5.2 Try Save, Copy as text, Paste from clipboard and Load by hand in real Chrome and Safari, including the clipboard permission prompts; verify both browsers load a string copied in the other

## Workflow follow-up

- Verify the change, then archive it on the branch so `openspec/specs/board-saves/spec.md` and the `game-completion` change merge together with the code.
- Open a pull request; its `check` job must pass before merge.
