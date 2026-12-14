# TODO

Work we will not do now, but must do later. Move an item into a spec
(`/speckit-specify`) when we start it, and remove it from here when it ships.

## Full keyboard control

Every action must work from the keyboard, without a mouse or touch.

- Add shortcuts for all actions that need a click today: level selection
  (Easy, Moderate, Hard, Evil), the "Puzzle #" field and Go, Check, Copy
  link, Save, Load, Checkpoint and the checkpoint list, Pause/Resume, the
  theme switch, "Show conflicts", and the buttons in dialogs (Share result,
  New puzzle, Random puzzle, Close; in the Save and Load dialogs: Save, Copy
  as text, Replace, Back, Paste from clipboard, Load and Delete on each saved
  board, Close).
- `Tab` / `Shift`+`Tab` move to the next / previous cell, not to the next
  button. Buttons get their own keys instead.
- Select a checkpoint from the list with a key, to roll back to it.
- Add navigation shortcuts: move between the board, the keypad and the
  header controls, and jump to the first empty cell or the next empty cell.
- Show the key on every button and control (for example "Check (C)"), and in
  its tooltip, so the player can learn the key instead of clicking.
- Keep the existing keys (digits, Shift + digit, arrows, `N`/Space, `P`,
  undo/redo, Backspace/Delete) and avoid keys the browser already uses.

## Set a cell with notes to one digit in "Notes: auto"

In "Notes: auto", a digit press on a cell with several notes adds or removes
that one note. When the player knows the value, there is no single press
that sets it and drops the other notes. Today it takes two: Clear
(Backspace), then the digit, which are also two undo steps.

- Add one action that makes the pressed digit the value of the cell, from
  any notes, as one undo step.
- `Shift` + digit is the first idea, but it already edits notes in every
  mode (`cell-input` spec). In "Notes: auto" a plain digit does almost the
  same, so it could get the new meaning in that mode only.
- The keypad needs a way too, for phones: for example a long press on a
  digit.
