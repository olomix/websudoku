# board-saves Specification

## Purpose

Lets the player keep the state of the board: save it under a name on this
device, copy it as a text string to keep in a file or send to another
person, and load a saved board or any board string back into the game.

## Requirements

### Requirement: Board string

A board string SHALL hold the puzzle number and, for each of the 81 cells,
either its value or its set of notes. It SHALL hold nothing else: no
notes-mode, theme, conflicts or pause state, no time, no Check result and
no undo history. It SHALL be one line of text that stays the same when it
is copied, sent in a message or put in a URL, and it SHALL start with a
format version.

#### Scenario: The same board after a round trip

- **GIVEN** a board with given cells, entered values and notes
- **WHEN** the player copies it as text and loads that text
- **THEN** every cell has the same value or the same notes as before

#### Scenario: Settings are not part of the string

- **GIVEN** a board saved while "Notes: on", the dark theme and "Show
  conflicts" off were selected
- **WHEN** the player changes these settings and loads the board
- **THEN** the settings stay as the player set them

### Requirement: Rejected board strings

A board string that does not decode, has an unknown version, fails its
check, names a puzzle that is not in the catalog, or has a given cell that
differs from that puzzle SHALL be refused. Then the game SHALL say why in
one short message and SHALL keep the current board, time and undo history.

#### Scenario: A changed character

- **GIVEN** a valid board string with one character changed
- **WHEN** the player loads it
- **THEN** the game says the text is not a valid board and the current
  board stays

#### Scenario: Unknown puzzle

- **GIVEN** a board string for puzzle number 499999, which is not in the
  catalog
- **WHEN** the player loads it
- **THEN** the game says the puzzle was not found and the current board
  stays

### Requirement: Save a board under a name

The Save dialog SHALL have a name field. Its Save action SHALL store the
current board string on this device under the trimmed name, and SHALL be
unavailable while the name is empty. When a save with that name exists,
the game SHALL ask before it replaces it. When the device cannot store it,
the game SHALL say so and keep the dialog open. Saving SHALL work while the
game is playing, paused or solved, SHALL not change the game, and SHALL be
unavailable while no game is shown.

#### Scenario: Save with a new name

- **GIVEN** a board with some entered values
- **WHEN** the player saves it as "before guess"
- **THEN** "before guess" is in the list of saved boards, and the board,
  the time and the undo history are unchanged

#### Scenario: Save with a name that exists

- **GIVEN** a saved board named "lunch"
- **WHEN** the player saves another board as "lunch"
- **THEN** the game asks before it replaces "lunch", and keeps the old
  save if the player declines

#### Scenario: The device cannot store the save

- **GIVEN** a browser whose local storage is full or blocked
- **WHEN** the player saves a board as "lunch"
- **THEN** the game says the board could not be saved on this device,
  the dialog stays open with the name, and "lunch" is not listed

#### Scenario: Empty name

- **GIVEN** the Save dialog with an empty or blank name
- **THEN** Save is unavailable and Copy as text is available

### Requirement: Copy a board as text

The Save dialog SHALL have a Copy as text action that puts the current
board string on the clipboard without a name and without storing it. When
the clipboard cannot be written, the game SHALL show the string for the
player to copy by hand.

#### Scenario: Copy to the clipboard

- **WHEN** the player uses Copy as text
- **THEN** the clipboard holds the board string of the current board

#### Scenario: Clipboard blocked

- **GIVEN** a browser that refuses clipboard writes
- **WHEN** the player uses Copy as text
- **THEN** the game shows the board string selected for copying by hand

### Requirement: List of saved boards

The Load dialog SHALL list the boards saved on this device, newest first,
each with its name, level, puzzle number and save date, and with actions
to load it and to delete it. The list SHALL survive a reload and SHALL be
the same in every tab of this browser.

#### Scenario: Newest first

- **GIVEN** saves "a" and then "b"
- **WHEN** the player opens the Load dialog
- **THEN** "b" is listed before "a", each with its level and puzzle number

#### Scenario: Delete a save

- **GIVEN** a saved board named "old"
- **WHEN** the player deletes it in the Load dialog
- **THEN** "old" is no longer listed, also after a reload

### Requirement: Load a board from text

The Load dialog SHALL have a text field and a Load action for it, and a
Paste from clipboard action that puts the clipboard text into the field.
When the browser does not allow reading the clipboard, the game SHALL say
so and the player SHALL still be able to paste into the field by hand.

#### Scenario: Paste and load

- **GIVEN** a board string on the clipboard and a browser that allows
  reading it
- **WHEN** the player uses Paste from clipboard and then Load
- **THEN** the board from the string is shown

#### Scenario: Clipboard read refused

- **GIVEN** a browser that refuses to read the clipboard
- **WHEN** the player uses Paste from clipboard
- **THEN** the game asks the player to paste into the field, and a string
  pasted there by hand loads

### Requirement: A load starts a new game

Loading a board, from the list or from text, SHALL start a new game of the
board's puzzle with exactly its cells, the timer at 0:00, the game marked
as loaded (its label follows game-completion "Result label"), no undo
history, and no cell marked by an earlier Check. It SHALL open that puzzle when another one is shown, and the new
game SHALL replace the auto-saved game like a puzzle the player opened.
When the board was already full and correct, the puzzle SHALL be solved
at once.

#### Scenario: Load a board of the same puzzle

- **GIVEN** puzzle 100001 at 5:00 and a save of it with three entered
  values
- **WHEN** the player loads that save
- **THEN** the board has exactly the saved cells, the timer shows 0:00,
  and Undo has nothing to undo

#### Scenario: Load a board of another puzzle

- **GIVEN** puzzle 100001 on screen and a board string for puzzle 300042
- **WHEN** the player loads the string
- **THEN** puzzle 300042 is shown with the saved cells, and the address
  names puzzle 300042

#### Scenario: A loaded game stays loaded after a reload

- **GIVEN** a game started by a load of a puzzle never solved on this
  device
- **WHEN** the player reloads the page and then solves the puzzle with no
  Check
- **THEN** the loaded cells were shown after the reload and the label is
  "assisted"

#### Scenario: A full correct board

- **GIVEN** a board string of a full, correct board of a puzzle never
  solved on this device
- **WHEN** the player loads it
- **THEN** the puzzle is solved at once with the label "assisted", the
  solved panel replaces the keypad, the timer stays at 0:00, and the
  board stays solved after a reload

### Requirement: Confirm before a load replaces progress

When the game on screen is unsolved and its board or one of its checkpoints
has a value or a note entered by the player, or, while no board is shown or the shown board is out of date
because another tab saved a newer game, an unsolved auto-saved game exists,
the game SHALL ask before a load replaces it. When the player declines, the
current game SHALL stay unchanged.

#### Scenario: Board with progress

- **GIVEN** a board with an entered value
- **WHEN** the player loads a saved board and declines the question
- **THEN** the current board, time and undo history are unchanged

#### Scenario: Progress only in a checkpoint

- **GIVEN** a checkpoint with entered values, and a board that was rolled
  back to only its given cells
- **WHEN** the player loads a saved board and declines the question
- **THEN** the board and all checkpoints are unchanged

#### Scenario: Board without progress

- **GIVEN** a board with only its given cells, and no checkpoint with a
  value or a note entered by the player
- **WHEN** the player loads a saved board
- **THEN** the board is loaded without a question

#### Scenario: Solved board

- **GIVEN** a solved board on screen
- **WHEN** the player loads a saved board
- **THEN** the board is loaded without a question

#### Scenario: No board shown yet

- **GIVEN** the start-up failed, so no board is shown, and the auto-save
  holds an unsolved game
- **WHEN** the player loads a board string
- **THEN** the game asks before the load replaces the auto-saved game

#### Scenario: Out-of-date tab

- **GIVEN** a tab that shows only givens and could not load a newer,
  unsolved game saved by another tab
- **WHEN** the player loads a board string in this tab
- **THEN** the game asks before the load replaces the other tab's game
