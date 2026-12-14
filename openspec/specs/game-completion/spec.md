# game-completion Specification

## Purpose

Defines what happens when a puzzle is solved: the result and its label, the
personal best, the completion dialog, the solved panel that stays after it,
and how the player moves on to a new puzzle or plays the same one again.

## Requirements

### Requirement: Solving a puzzle

A puzzle SHALL be solved when every cell holds its correct value. Then the
timer SHALL stop, input SHALL no longer change the board, and the game
SHALL show the completion dialog once.

#### Scenario: Last correct digit

- **GIVEN** one empty cell left
- **WHEN** the player enters its correct digit
- **THEN** the timer stops and the completion dialog shows

### Requirement: Result label

A result SHALL have exactly one label. It SHALL be "replay" when this
puzzle was already solved on this device before this game; otherwise
"assisted" when a Check in this game found a mistake or this game was
started by loading a board; otherwise "clean".

#### Scenario: First clean solve

- **GIVEN** a puzzle never solved on this device, a game not started by
  loading a board, and no Check with mistakes
- **WHEN** the player solves it
- **THEN** the label is "clean"

#### Scenario: Assisted solve

- **GIVEN** a puzzle never solved on this device
- **WHEN** a Check finds a mistake and the player then solves it
- **THEN** the label is "assisted"

#### Scenario: Solving a puzzle again

- **GIVEN** a puzzle already solved on this device
- **WHEN** the player solves it again, by Play again or by opening it anew
- **THEN** the label is "replay"

#### Scenario: Solving a loaded board

- **GIVEN** a puzzle never solved on this device and a game started by
  loading a board of it
- **WHEN** the player solves it with no Check
- **THEN** the label is "assisted" and the personal best does not change

### Requirement: Personal best

The game SHALL keep, per puzzle on this device, the lowest time of a
"clean" result. "assisted" and "replay" results SHALL never change it. The
completion dialog and the solved panel SHALL show it when it exists.

#### Scenario: A replay does not change the best

- **GIVEN** a personal best of 5:00 for a puzzle
- **WHEN** the player solves it again as a replay in 3:00
- **THEN** the personal best is still 5:00

### Requirement: Solved panel

While the shown puzzle is solved, the game SHALL show a solved panel in
place of the keypad, also after a reload. It SHALL show the time, the
label, the personal best if any, and the actions New puzzle, Share result
and Play again.

#### Scenario: Panel after the dialog

- **GIVEN** a puzzle was just solved and the completion dialog is open
- **WHEN** the player closes the dialog
- **THEN** the solved panel shows with its three actions

#### Scenario: Panel after a reload

- **GIVEN** the shown puzzle is solved
- **WHEN** the page is reloaded
- **THEN** the solved panel shows the same time and label, and no keypad shows

### Requirement: No dead controls on a solved puzzle

On a solved puzzle the game SHALL NOT show the keypad digits, Clear, the
Notes button, Undo or Redo, and Pause and Check SHALL be disabled. Keys
that edit the board SHALL change nothing.

#### Scenario: Keyboard on a solved puzzle

- **GIVEN** a solved puzzle and a selected cell
- **WHEN** the player types a digit or presses Backspace
- **THEN** the board does not change

### Requirement: New puzzle from the panel

New puzzle SHALL open a random puzzle of the same level.

#### Scenario: New puzzle

- **GIVEN** a solved Evil puzzle
- **WHEN** the player chooses New puzzle in the solved panel
- **THEN** another Evil puzzle opens with an empty board and the timer runs

### Requirement: Share result from the panel

Share result SHALL copy the same text as from the completion dialog,
including the label, for example
"Sudoku #400017 (Evil) — solved in 12:05, replay" and the puzzle link.

#### Scenario: Share a replay

- **GIVEN** a solved replay
- **WHEN** the player chooses Share result in the solved panel
- **THEN** the copied text ends its first line with "replay"

### Requirement: Play again

Play again SHALL start the same puzzle from its givens, with no player
digits or notes, the timer at zero, and no undo history. That game SHALL be
a replay.

#### Scenario: Play again

- **GIVEN** a solved puzzle
- **WHEN** the player chooses Play again
- **THEN** the board shows only the givens, the timer starts at 0:00, and the keypad shows again

#### Scenario: Reload during a replay

- **GIVEN** the player started Play again and entered some digits
- **WHEN** the page is reloaded
- **THEN** the same replay continues with its digits and time, and it is still a replay

### Requirement: Already-solved puzzles are remembered

The game SHALL remember on this device which puzzles were solved, with any
label. A puzzle with a personal best saved before this requirement existed
SHALL count as already solved.

#### Scenario: Older best time

- **GIVEN** a personal best saved before this change for a puzzle
- **WHEN** the player solves that puzzle again
- **THEN** the label is "replay"
