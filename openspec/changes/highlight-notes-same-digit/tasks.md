# Tasks

## 1. Note cells get the same-digit highlight

- [ ] 1.1 In `web/js/ui/board.js` `render()`, add `same` to a cell that has no value, is not the selected cell, and whose candidate mask has the bit of the selected value, per design "A note cell matches by its candidate bit"; verify `npm run typecheck` is clean and `npm test` passes
- [ ] 1.2 Add `tests/e2e/highlight.spec.js` covering the `board-highlight` scenarios: value cells with the selected digit get `same` and a cell with another value does not; a conflicting 5 in the selected cell's row shows the conflict background; a note cell with the digit gets `same` and one without it does not; a peer note cell gets `same`; Undo of an added note 5 removes `same` while the 5 stays selected; selecting a notes-only cell or an empty cell gives no `same` anywhere; verify `npx playwright test tests/e2e/highlight.spec.js` passes in all four projects
- [ ] 1.3 In the same spec file, check in light and dark theme that a highlighted note cell has the same computed `background-color` and `box-shadow` as a highlighted value cell outside the selected cell's row, column and box (so it has no conflict); verify it passes in Chromium and WebKit
- [ ] 1.4 In `specs/001-sudoku-game/spec.md`, add an italic pointer under FR-035 and FR-036, like the ones under FR-010 and FR-027: the same-digit highlight also covers note cells and is owned by the OpenSpec capability `board-highlight` (`openspec/specs/board-highlight/spec.md`); verify both pointers are there

## 2. Integration check

- [ ] 2.1 Run the full check as CI does (`npm run typecheck`, `npm test`, `npm run test:catalog`, `CI=1 npx playwright test`), run the visual tests on macOS without updating baselines, and run `openspec validate highlight-notes-same-digit --strict`; verify all pass
- [ ] 2.2 Remove the "Highlight the selected digit in notes too" item from `TODO.md`; verify only the keyboard item is left

## Workflow follow-up

- Verify the change, then archive it on the branch so `openspec/specs/board-highlight/spec.md` merges together with the code.
- Open a pull request; its `check` job must pass before merge.
- After merge, try the highlight on https://alek.ws/websudoku/ in Chrome and Safari, in both themes.
