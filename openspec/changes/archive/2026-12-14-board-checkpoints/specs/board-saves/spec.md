# Spec Delta

## MODIFIED Requirements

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
