# Contract: Device Storage

All keys are in `localStorage`. Each value is JSON with a `v` field. A key
that fails to parse, or has an unknown `v`, is deleted and treated as
absent. A failed write never stops the game.

## `ws:v1:game`

```json
{
  "v": 1,
  "puzzleId": 300042,
  "values": [5,3,4,0, "... 81 ints ..."],
  "candidates": [0,0,0,0, "... 81 bit masks ..."],
  "elapsedMs": 461230,
  "status": "playing",
  "pauseReason": null,
  "assisted": false,
  "checkpoints": [{ "board": "ws1.300042.…", "elapsedMs": 242000 }],
  "savedAt": "2026-11-23T10:15:00Z",
  "rev": 17
}
```

- Written after every move, on pause, on page hide, and every 5 s while
  playing in the focused tab.
- On load, an unsolved game is restored as `paused`. It resumes when the
  page is visible, unless it was saved `paused` with `pauseReason: "user"`:
  then it stays paused until the player resumes it (FR-024).
- `rev` increases by one on every save. A tab remembers the `rev` it last
  read or wrote. When the stored `rev` is newer (another tab saved), the tab
  does not write; it loads the newer save instead (on the `storage` event).
  It counts the newer `rev` as read only once that game is in use. If the
  newer save holds the same board, the tab keeps its own game (undo history,
  Check marks, open dialogs) and only takes the longer elapsed time and the
  checkpoints (below).
  Starting a new puzzle on purpose writes regardless, and a newer save that
  arrives while the newest such request loads waits until it ends. The
  address of another puzzle is not such a start: it replaces an unfinished
  game only after a question, and other tabs' saves wait until it is
  decided (OpenSpec capability `unfinished-game`,
  `openspec/specs/unfinished-game/spec.md`). The
  automatic Easy puzzle on a first visit is not on purpose: it never
  overwrites a newer save.
- A tab that cannot load the newer save stays out of date: it ignores
  edits, says so in the message line, and tries again on focus, when the
  page becomes visible, and on the next edit.
- `checkpoints` are the marked points of this game, newest first, at most 8;
  `board` is a board string (see `ws:v1:saves`). The field is optional: an
  older save has none. An entry that does not decode or does not fit the
  puzzle is dropped, and the game is still restored. When a newer save holds
  the same board, the tab takes over its checkpoints too. Owned by the
  OpenSpec capability `board-checkpoints`
  (`openspec/specs/board-checkpoints/spec.md`).
- The 5-second save runs only in the focused tab.
- A restored game is not written back on load.
- Restore is rejected (key deleted) if a given cell in `values` differs from
  the catalog givens.

## `ws:v1:best`

```json
{ "v": 1, "times": { "300042": { "timeMs": 461230, "date": "2026-11-23" } } }
```

## `ws:v1:settings`

```json
{ "v": 1, "theme": "auto", "highlightConflicts": true, "inputMode": "value" }
```

`inputMode` is `"value"` (Notes: off), `"candidate"` (Notes: on) or
`"auto"` (Notes: auto); anything else loads as `"value"`. Input modes are
owned by the OpenSpec capability `cell-input`
(`openspec/specs/cell-input/spec.md`).

## `ws:v1:solved`

```json
{ "v": 1, "results": { "300042": { "label": "replay", "timeMs": 401230, "date": "2026-11-30" } } }
```

The last result per solved puzzle. A puzzle counts as already solved when it
is here or has a `ws:v1:best` entry; the next solve is then a `replay`.
Owned by the OpenSpec capability `game-completion`
(`openspec/specs/game-completion/spec.md`).

## `ws:v1:saves`

```json
{ "v": 1, "saves": [ { "name": "before guess", "board": "ws1.300042.…", "savedAt": "2026-12-01T10:15:00Z" } ] }
```

Boards the player saved under a name, newest first. `board` is the board
string (`ws1.<id>.<cells>.<check>`, puzzle number plus the value or notes of
every cell). Names are trimmed and at most 40 characters; saving a name that
exists replaces it and moves it to the top. An entry whose board string does
not decode is dropped when the list is read. Owned by the OpenSpec
capability `board-saves` (`openspec/specs/board-saves/spec.md`).
