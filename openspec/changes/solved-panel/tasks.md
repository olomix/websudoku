# Tasks

## 1. Result label and solved list

- [ ] 1.1 Add the `ws:v1:solved` key with `getSolved(id)`, `recordSolved(result)` and `hasSolved(id)` (true for a stored result or an existing best time) to `web/js/storage.js` per design D1; verify with tests in `tests/unit/storage.test.js` for round trip, an old best time counting as solved, and corrupt data being ignored, run with `npm test`
- [ ] 1.2 Add the `replay` label to `buildResult` in `web/js/core/share.js` with precedence replay > assisted > clean per design D2; verify with tests in `tests/unit/share.test.js` for all three labels, the precedence, and the share text ending in "replay"
- [ ] 1.3 Add a unit test in `tests/unit/share.test.js` (or `storage.test.js`) that a replay result never changes the personal best through `recordBest`; verify `npm test` passes

## 2. Completion flow

- [ ] 2.1 In `web/js/main.js` `complete()`, decide `replay` with `hasSolved` before recording, then `recordBest`, then `recordSolved`, and pass the label to the completion dialog per design D2; verify `npm run typecheck` is clean and the existing completion e2e tests still pass
- [ ] 2.2 Note in `specs/001-sudoku-game/data-model.md` (Result, Personal best) and `specs/001-sudoku-game/contracts/storage.md` the `replay` label and the `ws:v1:solved` key, with a pointer to `openspec/specs/game-completion`; verify the notes are there

## 3. Solved panel

- [ ] 3.1 Add `web/js/ui/solved-panel.js`, a slot in `web/index.html` and styles in `web/css/base.css` (both themes, phone width) that show time, label, personal best and the buttons New puzzle, Share result and Play again per design D3; verify in the browser in light and dark theme and at 320 px width
- [ ] 3.2 In `web/js/main.js` `render()`, show the panel and hide `#keypad` while the game is solved (live and after a reload, with the fallback for a solved game saved before this change), and wire New puzzle, Share result and Play again per design D4; verify `npm run typecheck` is clean
- [ ] 3.3 Add `tests/e2e/solved-panel.spec.js` covering: panel after closing the dialog; panel after a reload with the same time and label; no keypad and keys do not change the board; New puzzle opens another puzzle of the same level; Share result copies text ending in "replay" for a replay; Play again shows only givens, timer 0:00 and the keypad; the next solve is "replay" and keeps the best; a reload during a replay keeps it a replay; the workaround (another puzzle, then back) also gives "replay"; update `tests/e2e/result.spec.js` where it expected a replay to set a new best; verify `npx playwright test` passes in all four projects
- [ ] 3.4 Note in `specs/001-sudoku-game/contracts/ui.md` (Completion message, Share text, On-screen controls) the replay label and the solved panel, with a pointer to `openspec/specs/game-completion`; verify the note is there

## 4. Integration check

- [ ] 4.1 Run the full check as CI does (`npm run typecheck`, `npm test`, `npm run test:catalog`, `CI=1 npx playwright test`) and `openspec validate solved-panel --strict`; verify all pass

## Workflow follow-up

- Verify the change, then archive it on the branch so `openspec/specs/game-completion/spec.md` merges together with the code.
- Open a pull request; its `check` job must pass before merge.
- After merge, try the solved panel on https://alek.ws/websudoku/ in Chrome and Safari, including a reload of a solved puzzle.
