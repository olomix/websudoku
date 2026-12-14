# Design

## Context

- The game state lives in `Game` (`web/js/core/game.js`): `values` (81
  digits, givens included) and `candidates` (81 nine-bit masks, 0 when the
  cell has a value). `Game.toJSON()` and `Game.restore()` already write and
  check the auto-save `ws:v1:game`; `restore` rejects arrays of the wrong
  size or range and a given that differs from the catalog.
- `storage.js` wraps `localStorage` with a `{ v: 1, ... }` envelope and
  deletes values it cannot read. Settings (the "button state") already live
  in their own key.
- `main.js` owns the flow: `getPuzzle(id)` fetches a catalog puzzle,
  `start(p, saved)` builds or restores a game, `playerRequest` makes the
  newest player request win, and `saveGame(game, { force })` handles tabs.
- `dialogs.js` shows one modal `<dialog>` at a time; `copyText` and
  `showCopyFallback` already cover clipboard writes. Keys typed inside a
  dialog do not reach the board (`input.js`).

## Goals / Non-Goals

**Goals:**

- One board string format for the clipboard, files, messages and the
  device list, decoded by one function.
- Loading reuses `Game.restore` and the normal start path.

**Non-Goals:**

- A link that opens a board (`?id=…#s=…`); the string is URL-safe so it
  can come later.
- Keyboard shortcuts for Save, Load and their dialog buttons; they are
  added to the TODO "Full keyboard control" list (task 4.7).
- Export or import of the whole list as one file.
- Protection against a deliberately forged string: the check catches
  damage, not intent, and a loaded game can never give a best time anyway.

## Decisions

### D1. String format `ws1.<id>.<cells>.<check>`

```
ws1 . 300042 . <135 chars base64url> . <8 hex>
 |      |            |                     +-- FNV-1a 32-bit of "ws1.<id>.<cells>"
 |      |            +-- 81 cells x 10 bits, cell code:
 |      |                  0..511  = notes mask (0 = empty cell)
 |      |                  512+v   = value v (1..9), givens included
 |      +-- puzzle number, as in the address
 +-- format version
```

Always 155 characters, one line, only `[A-Za-z0-9._-]`, so it survives
chat apps and URLs. Decoding trims surrounding whitespace and rejects
anything else.

The packing is part of the contract once strings are shared: cells 0..80
in row order, each 10-bit code most significant bit first, all codes in
one 810-bit stream. The stream is read 6 bits at a time, most significant
bit first, giving exactly 135 characters of the base64url alphabet of
RFC 4648 section 5; no padding bits and no `=` are needed. The check is
FNV-1a 32-bit over the UTF-8 bytes of `ws1.<id>.<cells>`, written as 8
lowercase hex digits.

- Givens are included so a string is checked against the catalog by the
  existing `restore` rule, not trusted.
- Alternatives: a readable 81-character grid with a notes section (longer,
  breaks across lines in messages); JSON (long, not URL-safe); only the
  non-given cells (shorter, but decoding then needs the puzzle first and
  cannot check givens).

### D2. A pure codec module

`web/js/core/board-string.js` exports `encodeBoard({ puzzleId, values,
candidates })` and `decodeBoard(text)`. `decodeBoard` returns `{ ok: true,
puzzleId, values, candidates }` or `{ ok: false, reason }` with `reason`
one of `"format"`, `"version"`, `"check"`. It does no DOM, storage or
catalog work, so unit tests cover every rejection path. A cell with a
value always decodes with notes 0, as `Game` keeps it.

### D3. Device list in `ws:v1:saves`

```json
{ "v": 1, "saves": [ { "name": "before guess", "board": "ws1.…", "savedAt": "2026-12-01T10:15:00Z" } ] }
```

- Stored newest first; replacing a name moves it to the top.
- Names are trimmed, at most 40 characters, and compared exactly.
- Each entry keeps the board string, not arrays, so the list and the
  clipboard share D2. The level and number in the list come from the
  string's `<id>`; an entry whose string no longer decodes is dropped when
  read.
- The list is read when the Load dialog opens, so other tabs' saves show
  without a `storage` event.

### D4. Load = start a new game through `restore`

```
submit --> playerRequest ticket (a pending Go or level pick is superseded)
     |
decodeBoard --fail--> message (format/version/check), keep game
     | ok
progress question (D5) --Back, Escape or close--> keep game, request ends
     | Replace or no question
getPuzzle(id) --null--> "Puzzle not found", keep game
     | puzzle (network error: LOAD_ERROR, keep game)
Game.restore({ puzzleId, values, candidates, elapsedMs: 0,
               status: solved ? "solved" : "playing",
               assisted: true }, puzzle)
     (solved = values equal the puzzle solution)
     | null (givens differ) --> "does not match", keep game
     v
start(p, saved, { loaded: true }) --> force-save ws:v1:game, ?id=,
     resume when visible; if game.status is "solved" -> complete()
```

- Runs through `playerRequest`, like Go, so a newer player request wins
  and a pending start-up cannot overwrite it. As in `openById`, the ticket
  is taken on submit, before decoding, so even a rejected string supersedes
  an earlier pending Go and its message is not replaced by that Go's
  board.
- The progress question runs inside that request, so every way out of it
  must end the request: Replace continues; Back, Escape and any other
  close of the dialog decline the load and let the request callback
  return, so `playerRequest` cleanup runs (start-up fallback, adoption of
  another tab's save). `dialogs.js` runs no action on Escape today, so the
  question resolves on its `close` event, not only on its buttons.
- `start` gets a `loaded` option: a restored game is normally not written
  back (it would echo to other tabs), but a loaded one is new, so it is
  saved with `force`, and selection and Check marks are cleared.
- `assisted: true` is stored in the auto-save, so a reload keeps the
  flag. The final label still follows game-completion "Result label":
  "replay" wins when this device solved the puzzle before.
- A full, correct board: `restore` only sets "solved" when the saved
  status says so (and `complete()` never sets it), so the load passes
  `status: "solved"` exactly when the decoded values equal the solution.
  `restore` then returns a solved game with the timer stopped at 0:00,
  `start` saves it as solved, and `complete()` only records the result and
  shows the dialog once. Passing "playing" would leave a solved board
  editable with the timer running.

### D5. Dialogs and controls

- Header row 2 gets **Save** and **Load** next to Check and Copy link.
- Save dialog: name field (`maxlength=40`), **Save** (disabled while the
  trimmed name is empty), **Copy as text**, **Cancel**. Enter in the field
  saves. A name that exists opens a replace question with **Replace** and
  **Back**; Escape or any other close counts as Back, as for every
  question in this change.
- Load dialog: the list (name, level, number, date; **Load** and
  **Delete** per row, or "No saved boards yet"), a one-line text field,
  **Paste from clipboard**, **Load** for the field, **Close**.
- Progress question: before a load, if the board on screen is unsolved
  and any non-given cell has a value or a note, a question "Replace the
  current board?" with **Replace** and
  **Back** (back reopens the Load dialog).
- Messages after a load go to the existing message line.
- A dialog belongs to the board it was opened for: every new game (Go, a
  level, a take-over, a load) closes any open dialog except "Puzzle not
  found", which belongs to no board, so Save, Copy as
  text and Replace can never act on a board that replaced the one the
  player saw. A question closed this way counts as Back, and Back reopens
  Save only while the same game is shown.
- No game yet (start-up still loading, or a start that failed): Save and
  Copy as text are disabled; Load works. The auto-save `ws:v1:game` can
  still hold the player's game then, and the load force-saves over it, so
  the progress question uses `storage.peekGame()` instead of `game`: it is
  asked whenever that save exists and its status is not "solved", and
  skipped when there is no save or a solved one. The auto-save holds no
  givens, and the catalog fetch that would give them is the one still
  pending or failed, so the rule does not try to tell moves from givens:
  it may also ask for a fresh game with only givens, which is harmless.
- Stale tab (`storage.isStale()`: another tab saved a newer game that this
  tab could not load): the board on screen is not what the load replaces,
  so the same `peekGame()` rule applies as with no game, in addition to the
  on-screen rule.
- A named save whose write fails (storage full or blocked): `putSave`
  returns false, the Save dialog stays open with the name, and says the
  board could not be saved on this device and Copy as text still works.

### D6. Reading the clipboard

`readText()` in `share.js` calls `navigator.clipboard.readText()` inside
the click handler and returns `null` on any error. Browsers differ: Chrome
asks for permission once, Safari and Firefox show a paste confirmation each
time. On `null` the field gets focus and the dialog says to paste with the
keyboard. The field is always present, so loading never depends on the
clipboard API.

## Risks / Trade-offs

- [Two tabs save at the same moment and one entry is lost] → rare; the
  list is one key with read-modify-write. Accepted.
- [The FNV check is not a signature] → it detects damage only; a forged
  board loads as "assisted" and gives no best time.
- [The string format becomes a contract once strings are shared] → the
  `ws1` prefix lets a later format be added while `ws1` strings still
  load.
- [The header gets two more buttons on a 320 px phone] → row 2 already
  wraps; check the layout at 320 px.
