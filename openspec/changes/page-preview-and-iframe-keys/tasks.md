# Tasks

## 1. Keyboard focus

- [ ] 1.1 Add `tests/e2e/iframe.spec.js` per design D5 for the `cell-input` scenarios, with taps on the mobile projects; the field scenario and the selection scenario run on the normal page; verify that the game loads in the frame and that the two iframe scenarios and the field scenario fail on the current code in all four projects, at the key and not at the load
- [ ] 1.2 Add the focus helper to `web/js/ui/input.js` per design D1, with a short comment on the reason, and use it in the `pointerdown` handlers of `web/js/ui/board.js` (in place of its own blur) and `web/js/ui/keypad.js`; verify 1.1 passes in all four projects and `npm run typecheck` is clean
- [ ] 1.3 Extend the focus paragraph in the Keyboard section of `specs/001-sudoku-game/contracts/ui.md` to keypad presses and the iframe, with a pointer to `openspec/specs/cell-input/spec.md`; verify no text there still limits the rule to cells

## 2. Images

- [ ] 2.1 Draw `web/favicon.svg` per design D3; verify by eye at 16, 32 and 180 pixels on a light and a dark background
- [ ] 2.2 Add `tools/images.js` and the `images` script per design D4, run it, and commit `og.png`, `favicon-32.png` and `apple-touch-icon.png`; verify by eye that `og.png` shows a real board in the light theme and no text but "Sudoku", and that `npm run typecheck` is clean
- [ ] 2.3 Describe `npm run images` in `README.md`, and that `og:image` in `web/index.html` holds the domain; verify the command runs as written

## 3. Page head

- [ ] 3.1 Add `tests/unit/page-preview.test.js` for the `page-preview` scenarios: name and description are equal in all places, the description is true for the catalog index, `og:image` is an HTTPS address on the domain of the game's address in `README.md`, its file is in `web/` with the stated size, `og:image:alt` is not empty, `twitter:card` is `summary_large_image`, every icon file exists with its stated size, the touch icon is opaque, and there is no `og:url` and no canonical link; verify it fails on the current page
- [ ] 3.2 Add the tags and icon links to `web/index.html` per design D2 and D3; verify 3.1 passes

## 4. Integration check

- [ ] 4.1 Run the full check as CI does (`npm run typecheck`, `npm test`, `npm run test:catalog`, `CI=1 npx playwright test`), the visual tests on macOS without new baselines, and `openspec validate page-preview-and-iframe-keys --strict`; verify all pass

## Workflow follow-up

- Try the keyboard in an iframe, and the tab icon, by hand in real Chrome and Safari before the merge.
- Archive the change on the branch, so the specs merge together with the code.
- After the deploy, check the preview of `https://sudoku.alek.ws/?id=300042` in one chat app, then submit the link to browse.games.
