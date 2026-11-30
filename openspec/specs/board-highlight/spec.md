# board-highlight Specification

## Purpose

Defines which cells the board highlights in relation to the selected cell,
so the player can see at a glance where the selected digit is placed and
where it is still a candidate.

## Requirements

### Requirement: Same-digit highlight for values

When the selected cell holds a value (given or entered), every other cell
whose value is that digit SHALL show the same-digit highlight. When conflict
highlighting is on and such a cell is in conflict, the conflict background
SHALL replace the same-digit background.

#### Scenario: Other cells with the selected value

- **GIVEN** a given 5 and an entered 5, both outside the row, column and box
  of a third cell that holds 5
- **WHEN** the player selects the third cell
- **THEN** the given 5 and the entered 5 show the same-digit highlight

#### Scenario: Cell with another value

- **GIVEN** a cell that holds 3
- **WHEN** the player selects a cell that holds 5
- **THEN** the cell with 3 shows no same-digit highlight

#### Scenario: Matching cell in conflict

- **GIVEN** conflict highlighting is on and two 5s in one row
- **WHEN** the player selects one of them
- **THEN** the other 5 shows the conflict background, not the same-digit
  background

### Requirement: Same-digit highlight for notes

When the selected cell holds a value, every cell without a value whose
notes contain that digit SHALL show the same-digit highlight. Such a note
cell in the selected cell's row, column or box SHALL show it instead of the
peer highlight. Notes never take part in conflicts.

#### Scenario: Note cell that contains the digit

- **GIVEN** a cell with notes 1, 5 and 7
- **WHEN** the player selects a cell that holds 5
- **THEN** the note cell shows the same-digit highlight

#### Scenario: Note cell without the digit

- **GIVEN** a cell with notes 2 and 4
- **WHEN** the player selects a cell that holds 5
- **THEN** the note cell shows no same-digit highlight

#### Scenario: Note cell that is a peer

- **GIVEN** a cell with notes 5 and 9 in the same row as the selected cell
- **WHEN** the selected cell holds 5
- **THEN** the note cell shows the same-digit highlight, not the peer
  highlight

#### Scenario: Highlight follows the notes

- **GIVEN** the player added the note 5 to a cell with the note 9, then
  selected a cell that holds 5, so the note cell shows the same-digit
  highlight
- **WHEN** the player uses Undo, which removes the note 5 and keeps the
  selection
- **THEN** the note cell no longer shows the same-digit highlight

### Requirement: One look for the same-digit highlight

A note cell with the same-digit highlight SHALL look exactly like a value
cell with the same-digit highlight and no conflict in each theme: the same
background in the light theme and the same ring in the dark theme. The
notes inside it SHALL keep their usual color and size.

#### Scenario: Light theme

- **GIVEN** the light theme and a selected cell that holds 5
- **WHEN** a cell outside its row, column and box holds 5 and a third cell
  has the note 5
- **THEN** the second and third cells have the same background

#### Scenario: Dark theme

- **GIVEN** the dark theme and a selected cell that holds 5
- **WHEN** a cell outside its row, column and box holds 5 and a third cell
  has the note 5
- **THEN** the second and third cells have the same ring

### Requirement: No same-digit highlight without a selected value

When no cell is selected, or the selected cell is empty or has only notes,
no cell SHALL show the same-digit highlight.

#### Scenario: Selected cell with notes only

- **GIVEN** a cell with notes 5 and 9 and another cell with the note 5
- **WHEN** the player selects the cell with notes 5 and 9
- **THEN** no cell shows the same-digit highlight

#### Scenario: Selected cell is empty

- **GIVEN** a cell that holds 5 and a cell with the note 5
- **WHEN** the player selects an empty cell
- **THEN** no cell shows the same-digit highlight
