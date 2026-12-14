# board-checkpoints Specification

## Purpose

Lets the player mark points in the current game and return to any of them
with one action, to try a guess and take it back without leaving the game.

## Requirements

### Requirement: Make a checkpoint

While a game is being played, a Checkpoint action SHALL keep the value or
the notes of every cell, and the game time, as a checkpoint of this game.
Making a checkpoint SHALL NOT change the board, the time, the selection,
the Check marks or the undo and redo history.

#### Scenario: A checkpoint before a guess

- **GIVEN** a game at 4:02 with entered values and notes
- **WHEN** the player makes a checkpoint
- **THEN** the list shows a checkpoint labelled "4:02", and the board and
  what Undo and Redo would do are unchanged

### Requirement: No duplicate checkpoints

While the board equals any checkpoint in the list, the Checkpoint action
SHALL be unavailable.

#### Scenario: Nothing changed since the checkpoint

- **GIVEN** a checkpoint just made
- **WHEN** the player has not changed the board
- **THEN** the Checkpoint action is unavailable

#### Scenario: Back on an older checkpoint

- **GIVEN** checkpoints at 4:02 and 9:15
- **WHEN** the player rolls back to 4:02
- **THEN** the Checkpoint action is unavailable until the board changes

### Requirement: Checkpoint list

The game SHALL list its checkpoints next to the Checkpoint action, newest
first, each labelled with the game time at which it was made, in the format
of the clock. The checkpoint that equals the board SHALL be marked, also
for assistive technology; when none does, none SHALL be marked.

#### Scenario: Newest first

- **GIVEN** checkpoints made at 4:02 and then at 9:15
- **WHEN** the player looks at the list
- **THEN** it shows "9:15" above or before "4:02"

#### Scenario: The mark follows the board

- **GIVEN** a marked checkpoint
- **WHEN** the player enters a digit and then undoes it
- **THEN** the mark disappears with the digit and returns with the undo

### Requirement: At most 8 checkpoints

A game SHALL keep at most 8 checkpoints. Making another one SHALL remove
the oldest.

#### Scenario: The ninth checkpoint

- **GIVEN** 8 checkpoints
- **WHEN** the player makes another one on a changed board
- **THEN** the list has 8 checkpoints: the new one first, and the oldest
  one is gone

### Requirement: Roll back to a checkpoint

Choosing a checkpoint SHALL give every cell the value or the notes of that
checkpoint, without a question. The game SHALL go on: the clock SHALL keep
running from its current time, and the selection and all checkpoints, also
newer ones, SHALL stay. Choosing the checkpoint that equals the board
SHALL change nothing.

#### Scenario: Take back a failed guess

- **GIVEN** a checkpoint at 4:02 and several values and notes changed since
- **WHEN** the player chooses "4:02" at 9:30
- **THEN** every cell is as it was at 4:02, and the clock goes on from 9:30

#### Scenario: Newer checkpoints stay

- **GIVEN** checkpoints at 4:02, 9:15 and 12:40
- **WHEN** the player chooses "4:02" and then "12:40"
- **THEN** the board is as it was at 12:40, and all three are listed

#### Scenario: The marked checkpoint

- **GIVEN** the board equals a checkpoint, and a move that can be redone
- **WHEN** the player chooses that checkpoint
- **THEN** nothing changes, and the move can still be redone

### Requirement: A rollback is one undo step

A rollback that changes the board SHALL be exactly one undo step, whatever
the number of cells it changes. Undo SHALL bring back the board from before
the rollback, and Redo SHALL roll back again.

#### Scenario: Undo a wrong click

- **GIVEN** a rollback that changed ten cells
- **WHEN** the player undoes once
- **THEN** all ten cells are as they were before the rollback

#### Scenario: Undo further back

- **GIVEN** three moves and then a rollback
- **WHEN** the player undoes four times
- **THEN** the board is as it was before the three moves

### Requirement: A rollback does not change the result rules

A rollback SHALL NOT make a result "assisted", and SHALL NOT take back an
"assisted" caused by a Check that found a mistake or by a load. A rollback,
its undo and its redo SHALL remove the Check marks of the cells they change
and keep the other marks. They SHALL NOT solve the puzzle.

#### Scenario: A clean solve after a rollback

- **GIVEN** a puzzle never solved on this device, a game not started by a
  load, a rollback and no Check
- **WHEN** the player solves the puzzle
- **THEN** the label is "clean"

#### Scenario: A rollback does not clear a Check

- **GIVEN** a puzzle never solved on this device, a checkpoint, and after
  it a Check that found a mistake
- **WHEN** the player rolls back and then solves the puzzle
- **THEN** the label is "assisted"

#### Scenario: Two boards that complete each other

- **GIVEN** a checkpoint that lacks only cell A, and a current board where
  A is correct and another cell is wrong
- **WHEN** the player rolls back, undoes and redoes
- **THEN** the puzzle is not solved and the game goes on

### Requirement: Checkpoints are unavailable outside play

While the game is paused, neither making a checkpoint nor rolling back
SHALL be possible. On a solved puzzle the Checkpoint action and the list
SHALL NOT be shown.

#### Scenario: Paused game

- **GIVEN** a game with a checkpoint
- **WHEN** the player pauses it
- **THEN** the Checkpoint action and the checkpoints are unavailable until
  the game resumes

#### Scenario: Solved puzzle

- **GIVEN** a game with a checkpoint
- **WHEN** the player solves the puzzle
- **THEN** the Checkpoint action and the list are not shown

### Requirement: Checkpoints belong to one game

Checkpoints SHALL be kept with the auto-saved game and SHALL come back with
it after a reload. Every new game (another puzzle, Play again, a loaded
board) SHALL start with none. A named save and a board string SHALL NOT
contain checkpoints.

#### Scenario: Reload

- **GIVEN** a game with two checkpoints
- **WHEN** the player reloads the page
- **THEN** both are listed with the same labels and can be rolled back to

#### Scenario: Play again

- **GIVEN** a solved game that had checkpoints
- **WHEN** the player chooses Play again
- **THEN** the checkpoint list is empty

#### Scenario: A game saved before checkpoints existed

- **GIVEN** an auto-saved game without checkpoint data
- **WHEN** the page loads
- **THEN** the game is restored with an empty checkpoint list

#### Scenario: One damaged checkpoint

- **GIVEN** an auto-saved game in which one of two checkpoints is damaged
- **WHEN** the page loads
- **THEN** the game is restored with the other checkpoint only

### Requirement: Checkpoints across tabs

When the same game is open in two tabs, a checkpoint made in one SHALL show
in the other and SHALL NOT be lost by a later save of the other tab. When
only the checkpoints differ, the other tab SHALL keep its undo history,
Check marks and open dialogs.

#### Scenario: A checkpoint made in another tab

- **GIVEN** the same game in two tabs, with a move to undo in the first
- **WHEN** the player makes a checkpoint in the second tab
- **THEN** the first tab lists it and can still undo its move

#### Scenario: No checkpoint is lost

- **GIVEN** a checkpoint just made in the second tab
- **WHEN** the player enters a digit in the first tab and reloads it
- **THEN** the checkpoint is still listed
