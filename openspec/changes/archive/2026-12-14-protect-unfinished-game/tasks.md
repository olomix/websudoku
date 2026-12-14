# Tasks

## 1. The question and the start-up decision

- [x] 1.1 Add `askUnfinished()` to `web/js/ui/dialogs.js` per design D4; verify `npm run typecheck` is clean
- [x] 1.2 Change `boot()` in `web/js/main.js` per design D1, D2, D3 and D5, and update the comments that describe the old rules: on `loading`, on `boot()` (who wins during start-up) and in `startFallback()` (booting now asks); verify `npm run typecheck` is clean and `npm test` passes
- [x] 1.3 Add `tests/e2e/unfinished-game.spec.js` for every scenario of the spec: a link; the reload of a tab that could not load the newer game; a woken tab (leave the page, play in another tab, load the old address), also that the other tab keeps its game; the same address and no address; nothing entered, moves only in a checkpoint, solved, saved puzzle cannot load, unknown saved puzzle and a save that does not fit its puzzle, also when its puzzle loads only at Continue; the text with and without checkpoints; Enter, Escape and Continue restore cells, time, checkpoints and address; Continue without a connection, also when another tab saved since (the message stays "could not start"), then a reload; a level button during a slow Continue; lose it and open, then a reload; closing the tab on the question; in another tab: a move while the address puzzle loads, the first digit while the save is judged, a digit before Continue, and before losing a digit, only a checkpoint, another puzzle with a digit, and only a later time; Go with moves. Verify it passes in all four projects and that the first three fail on the old `boot()`
- [x] 1.4 Run the whole e2e suite; make each existing test that opens another puzzle by address with moves on the board answer the question through a helper in `tests/e2e/helpers.js`, and change nothing else in them; verify `npx playwright test` passes
- [x] 1.5 Look at the question in the browser in light and dark theme, on desktop and at 320 px width; verify the text and both buttons fit

## 2. Documents

- [x] 2.1 Update `specs/001-sudoku-game/contracts/ui.md` (address table), `contracts/storage.md` ("Starting a new puzzle on purpose") and story 6 scenario 2 in `spec.md`, each with a pointer to `openspec/specs/unfinished-game`; verify no text still says that an address replaces an unfinished game at once

## 3. Integration check

- [x] 3.1 Run the full check as CI does (`npm run typecheck`, `npm test`, `npm run test:catalog`, `CI=1 npx playwright test`), the visual tests on macOS without new baselines, and `openspec validate protect-unfinished-game --strict`; verify all pass

## Workflow follow-up

- Try the question by hand in real Chrome and Safari before the merge, also with a tab that the browser really discarded (`chrome://discards`).
- Archive the change on the branch so `openspec/specs/unfinished-game/spec.md` merges together with the code.
