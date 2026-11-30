# TODO

Work we will not do now, but must do later. Move an item into a spec
(`/speckit-specify`) when we start it, and remove it from here when it ships.

## Highlight the selected digit in notes too

When a cell with a digit is selected, the same digit is highlighted on the
board, but only in cells where it is a value. Cells with small notes
(candidate marks) that contain the digit get no highlight.

- Highlight the matching small note too, for example with a different color
  or a ring on that one mark, so it is clear in which notes the digit is.
- It must be visible in both themes (light "Soft modern", dark "Dark tiles")
  and must not look the same as the value highlight or a conflict.

## Full keyboard control

Every action must work from the keyboard, without a mouse or touch.

- Add shortcuts for all actions that need a click today: level selection
  (Easy, Moderate, Hard, Evil), the "Puzzle #" field and Go, Check, Copy
  link, Pause/Resume, the theme switch, "Show conflicts", and the buttons in
  dialogs (Share result, New puzzle, Random puzzle, Close).
- Add navigation shortcuts: move between the board, the keypad and the
  header controls, and jump to the first empty cell or the next empty cell.
- Show the key on every button and control (for example "Check (C)"), and in
  its tooltip, so the player can learn the key instead of clicking.
- Keep the existing keys (digits, Shift + digit, arrows, `N`/Space, `P`,
  undo/redo, Backspace/Delete) and avoid keys the browser already uses.
