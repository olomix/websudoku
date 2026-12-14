# Contract: Player-Facing Interface

## Address

| Address | Result |
|---------|--------|
| `/` | Random Easy puzzle; address becomes `/?id=<id>` (replace, no new history entry) |
| `/?id=300042` | Puzzle 300042 (Hard #42) |
| `/?id=<invalid>` | "Puzzle not found" message and a "random puzzle" action; no saved game is lost |
| Saved game exists and `/` is opened | Saved game is restored |
| Saved game exists and `/?id=X` with another ID | When the saved game is unfinished: a question, "Continue" (default) or "Lose it and open". Else puzzle X loads and the saved game is replaced |

The question is owned by the OpenSpec capability `unfinished-game`
(`openspec/specs/unfinished-game/spec.md`).

## Keyboard

Key matching uses the physical key (`code`), so it works on any layout.

| Key | Action |
|-----|--------|
| Arrow keys | Move selection (stops at the edge) |
| `1`–`9` (top row or numpad) | Enter the digit in the current mode |
| Shift + `1`–`9` | Toggle the candidate, whatever the mode |
| `N` or Space | Cycle the mode: off (value) → on (candidate) → auto → off |
| Backspace / Delete | Clear the cell (value and candidates) |
| `0`, letters, other keys | Ignored (spec edge case) |
| Auto-repeat of a held key | Ignored, except arrow keys |
| Cmd/Ctrl + Z | Undo |
| Cmd/Ctrl + Shift + Z, Ctrl + Y | Redo |
| `P` | Pause / resume |

A click or tap on a cell or a keypad button takes keyboard focus away from
any focused field or button, so the next key goes to the board. In an iframe
it also takes the focus from the outer page (see
`openspec/specs/cell-input/spec.md`). A digit key without a
physical key code (on-screen keyboards) is read from its character.

Digit entry rules:

- Value mode, cell empty or holds candidates → set value, clear candidates.
- Value mode, same digit already in the cell → clear the value.
- Candidate mode or Shift → toggle that candidate; ignored if the cell has a
  value.
- Any entry on a given cell → ignored.

## On-screen controls

- Keypad: buttons 1–9, Clear, mode button ("Notes: off / on / auto",
  cycles the three modes), Undo, Redo. Shown while the puzzle is not solved (a solved puzzle
  shows the solved panel instead, see Solved panel); on narrow
  screens it sits below the board.
- Below the keypad tools: Checkpoint and the list of checkpoints, newest
  first, labelled with their game time; choosing one rolls the board back.
  Owned by the OpenSpec capability `board-checkpoints`
  (`openspec/specs/board-checkpoints/spec.md`).
- Input modes, including "Notes: auto", are owned by the OpenSpec capability
  `cell-input` (`openspec/specs/cell-input/spec.md`); the digit entry rules below cover off and on.
- Header: level selector (Easy, Moderate, Hard, Evil), "Puzzle #" field with
  Go, puzzle ID and level label, timer, Pause, Check, Copy link, Save,
  Load, theme switch (Auto / Light / Dark), conflict-highlight switch.
- Save (a named save on this device, or Copy as text) and Load (from the
  list of saves or from a board string) are owned by the OpenSpec capability
  `board-saves` (`openspec/specs/board-saves/spec.md`).

## Check

- Marks each player value that differs from the solution.
- Message: "N mistakes" or "No mistakes so far".
- If N > 0, the game becomes `assisted`.
- Never reveals a value for an empty cell.

## Completion message

Shows: puzzle ID, level, time `m:ss` (or `h:mm:ss`), label `clean` /
`assisted` / `replay`, the personal best for this ID, and actions "Share
result", "New puzzle (same level)".

## Solved panel

While the shown puzzle is solved (live and after a reload), a panel replaces
the keypad: time, label, personal best, and "New puzzle", "Share result"
and "Play again". A second solve of a puzzle on this device is a `replay`
and never changes the personal best. The completion behavior, labels and
panel are owned by the OpenSpec capability `game-completion`
(`openspec/specs/game-completion/spec.md`).

## Share text (clipboard)

```text
Sudoku #300042 (Hard) — solved in 7:42, clean
https://<host>/?id=300042
```

The label at the end of the first line is `clean`, `assisted` or `replay`.

## Copy fallback

When the clipboard is blocked, a dialog shows the text in a selectable
field. Opened from the completion dialog, its button is "Back" and returns
to the completion dialog.

## Load errors

If a level file cannot load, the current board stays and the message line
says the puzzle could not load. "Puzzle not found" is only for IDs that do
not exist. On start-up, a saved game whose level file cannot load is kept,
not replaced by a new puzzle.

## Copy link (clipboard)

`https://<host>/?id=<id>` — the current page origin and path.
