# cell-input Specification

## Purpose

Defines how a digit the player types into a cell becomes the cell's value
or a small note (candidate mark), across the three input modes, and how the
player chooses and keeps a mode.

## Requirements

### Requirement: Three input modes

The game SHALL offer three input modes: "Notes: off", "Notes: on" and
"Notes: auto". The Notes button, `N` and Space SHALL cycle them in the
order off → on → auto → off. The Notes button label SHALL name the active
mode, and "on" and "auto" SHALL look different from "off".

#### Scenario: Cycle through the modes

- **GIVEN** the mode is "Notes: off"
- **WHEN** the player presses the Notes button three times
- **THEN** the label shows "Notes: on", then "Notes: auto", then "Notes: off"

#### Scenario: Keyboard cycles the same way

- **GIVEN** the mode is "Notes: on" and focus is not on a button or field
- **WHEN** the player presses `N`
- **THEN** the mode is "Notes: auto"

### Requirement: Mode is kept on the device

The game SHALL save the chosen mode on the device and restore it on the
next visit. A new player SHALL start in "Notes: off". A saved mode from
before auto mode existed SHALL load unchanged.

#### Scenario: Auto mode survives a reload

- **GIVEN** the player chose "Notes: auto"
- **WHEN** the page is reloaded
- **THEN** the mode is "Notes: auto"

#### Scenario: Default for a new player

- **GIVEN** no saved settings
- **WHEN** the game starts
- **THEN** the mode is "Notes: off"

### Requirement: Digit entry in "Notes: off"

In "Notes: off", a digit typed into a player cell SHALL set it as the
cell's value and remove the cell's notes; typing the digit the cell already
holds SHALL clear the value.

#### Scenario: Set and clear a value

- **GIVEN** "Notes: off" and an empty cell
- **WHEN** the player types 4, then 4 again
- **THEN** the cell first shows a big 4, then is empty

### Requirement: Digit entry in "Notes: on"

In "Notes: on", a digit typed into a player cell without a value SHALL add
that digit as a small note, or remove it if present. On a cell with a value
it SHALL change nothing.

#### Scenario: Toggle notes

- **GIVEN** "Notes: on" and an empty cell
- **WHEN** the player types 2, 5, then 2
- **THEN** the cell shows only a small 5

#### Scenario: A value is not changed by notes

- **GIVEN** "Notes: on" and a cell with the value 4
- **WHEN** the player types 7
- **THEN** the cell still shows a big 4

### Requirement: Digit entry in "Notes: auto"

In "Notes: auto", a digit typed into a player cell SHALL toggle that digit
in the cell's digit set (a value counts as a set of one, notes as their
digits). One digit left SHALL be the cell's value; two or more SHALL be
small notes and the cell counts as empty; none SHALL leave it empty.

#### Scenario: One digit, then two, then one again

- **GIVEN** "Notes: auto" and an empty cell
- **WHEN** the player types 4, then 7, then 4
- **THEN** the cell shows a big 4, then small 4 and 7, then a big 7

#### Scenario: More notes

- **GIVEN** "Notes: auto" and a cell with small 4 and 7
- **WHEN** the player types 9
- **THEN** the cell shows small 4, 7 and 9

#### Scenario: Remove the last digit

- **GIVEN** "Notes: auto" and a cell with a big 7
- **WHEN** the player types 7
- **THEN** the cell is empty

#### Scenario: Continue from notes made in "Notes: on"

- **GIVEN** a cell with small 2 and 5 made in "Notes: on"
- **WHEN** the player switches to "Notes: auto" and types 5
- **THEN** the cell shows a big 2

### Requirement: Auto values are real values

A big digit made in "Notes: auto" SHALL count exactly like a value typed in
"Notes: off": for conflict highlighting, the same-digit highlight, Check,
the "grid is full" message and puzzle completion.

#### Scenario: Completion through auto mode

- **GIVEN** "Notes: auto" and one empty cell left
- **WHEN** the player types its correct digit
- **THEN** the puzzle is solved and the completion message shows

#### Scenario: Check sees an auto value

- **GIVEN** "Notes: auto" and a wrong single digit in a cell
- **WHEN** the player uses Check
- **THEN** that cell is marked wrong

### Requirement: Changing the mode changes no cell

Switching between modes SHALL NOT change any cell. A cell keeps its value
or notes until the player types in it.

#### Scenario: A single note stays small

- **GIVEN** a cell with one small note 3 made in "Notes: on"
- **WHEN** the player switches to "Notes: auto"
- **THEN** the cell still shows a small 3

#### Scenario: Auto continues from a single note

- **GIVEN** a cell with one small note 3 and "Notes: auto"
- **WHEN** the player types 6
- **THEN** the cell shows small 3 and 6

### Requirement: Shift + digit always edits notes

Shift + digit SHALL add or remove a small note in every mode, including
"Notes: auto", and SHALL never set a value. On a cell with a value it SHALL
change nothing.

#### Scenario: Shift in auto mode

- **GIVEN** "Notes: auto" and an empty cell
- **WHEN** the player presses Shift + 4
- **THEN** the cell shows a small 4

### Requirement: Givens and clearing

A given cell SHALL never change in any mode. Clear (Backspace, Delete or
the Clear button) SHALL empty a player cell in every mode.

#### Scenario: Given cell ignores input

- **GIVEN** any mode and a selected given cell
- **WHEN** the player types a digit
- **THEN** the cell is unchanged

#### Scenario: Clear in auto mode

- **GIVEN** "Notes: auto" and a cell with small 4 and 7
- **WHEN** the player presses Backspace
- **THEN** the cell is empty

### Requirement: One undo step per press

Each digit press, Shift + digit press or clear that changes a cell SHALL be
exactly one undo step in every mode, also when a press in "Notes: auto"
turns a value into notes or notes into a value. A press that changes no
cell SHALL leave the undo and redo history unchanged.

#### Scenario: Undo across the value/notes boundary

- **GIVEN** "Notes: auto" and a cell with a big 4
- **WHEN** the player types 7 and then undoes once
- **THEN** the cell shows a big 4 again

#### Scenario: An ignored press keeps the history

- **GIVEN** a move that can be redone, and a selected given cell
- **WHEN** the player types a digit
- **THEN** nothing changes, and the move can still be redone

### Requirement: Keys work after a press on the game

After a press on a cell or a keypad button, by mouse or touch, the next key
SHALL go to the game, also when a field or button of the game had the keyboard
focus before, or another site that shows the game in an iframe.

#### Scenario: Cell, then a digit, in an iframe

- **GIVEN** "Notes: off", another site shows the game in an iframe, and an element of that site has the keyboard focus
- **WHEN** the player presses an empty cell and then types 5
- **THEN** the cell shows 5

#### Scenario: Keypad, then a key, in an iframe

- **GIVEN** "Notes: off", another site shows the game in an iframe, an empty cell is selected, and an element of that site has the keyboard focus
- **WHEN** the player presses 7 on the keypad and then types 4
- **THEN** the cell first shows 7, then 4

#### Scenario: Keypad, then a key, with a field in focus

- **GIVEN** "Notes: off", an empty cell is selected, and the "Puzzle #" field has the keyboard focus
- **WHEN** the player presses 7 on the keypad and then types 4
- **THEN** the cell first shows 7, then 4, and the field stays empty

#### Scenario: A press selects no text

- **WHEN** the player presses a cell and drags over other cells
- **THEN** no text on the page is selected
