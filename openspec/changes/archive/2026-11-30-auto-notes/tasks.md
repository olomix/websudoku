# Tasks

## 1. Game rule for auto mode

- [x] 1.1 Add `Game.toggleAuto(i, d)` to `web/js/core/game.js` per design D2 (derive the digit set from value or notes, toggle the digit, write one value, notes or empty through `apply`; ignore givens and non-playing games); verify with new unit tests in `tests/unit/auto-notes.test.js` covering the spec scenarios "One digit, then two, then one again", "More notes", "Remove the last digit", "Continue from notes made in Notes: on" and "Auto continues from a single note", run with `npm test`
- [x] 1.2 Extend `tests/unit/auto-notes.test.js` with givens unchanged, one undo step across the value/notes boundary, `isFull`/`isSolved`/`check` seeing an auto value, and completion through `toggleAuto`; verify `npm test` passes and `npm run typecheck` is clean

## 2. Saved mode setting

- [x] 2.1 Accept `"auto"` in `loadSettings` and the `Settings` type in `web/js/storage.js` per design D1, keeping `"value"`/`"candidate"` and the fallback to `"value"`; verify with tests in `tests/unit/storage.test.js` that `"auto"` round-trips, old values load unchanged and an unknown value loads as `"value"`
- [x] 2.2 Note in `specs/001-sudoku-game/contracts/storage.md` that `inputMode` may also be `"auto"` and that `openspec/specs/cell-input` owns input modes; verify the note is there

## 3. Input and mode control

- [x] 3.1 In `web/js/main.js`, dispatch `enterDigit` by mode per design D3 (Shift → `toggleCandidate`; `value` → `setValue`; `candidate` → `toggleCandidate`; `auto` → `toggleAuto`) and turn `toggleMode` into the cycle value → candidate → auto → value; verify `npm run typecheck` is clean
- [x] 3.2 In `web/js/ui/keypad.js` and `web/css/base.css`, render the mode button from the mode per design D4 (label "Notes: off/on/auto", `data-mode`, `aria-pressed` true for on and auto, an `auto` class with an accent outline; digits shrink only in candidate mode); verify in the browser (light and dark theme) that the three labels and looks differ
- [x] 3.3 Update `tests/e2e/candidates.spec.js` so returning to off takes two presses of `N`, and add `tests/e2e/auto-notes.spec.js` covering: cycle labels by button, `N` and Space; reload keeps auto; 4 → 7 → 4 → 7 in one cell; Shift + digit in auto gives a single small note; a single note stays small after switching to auto; Check marks a wrong auto value; Backspace clears; undo across the boundary; verify `npx playwright test` passes in all four projects
- [x] 3.4 Note in `specs/001-sudoku-game/contracts/ui.md` (Keyboard and On-screen controls) that `N`/Space and the Notes button cycle three modes and that `openspec/specs/cell-input` owns input modes; verify the note is there

## 4. Integration check

- [x] 4.1 Run the full local check as CI does (`npm run typecheck`, `npm test`, `npm run test:catalog`, `CI=1 npx playwright test`) and `openspec validate auto-notes --strict`; verify all pass

## Workflow follow-up

- Open a pull request; its `check` job must pass before merge.
- After merge, try auto mode on https://alek.ws/websudoku/ in Chrome and Safari.
- Archive the change (`openspec archive auto-notes`), which creates `openspec/specs/cell-input/spec.md`.
